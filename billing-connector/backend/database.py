import os
import sys
from typing import Any, Dict, List, Optional
import httpx
from fastapi import HTTPException
from supabase import Client, create_client

NO_INTERNET_MSG = "No internet connection. Please connect to the internet and try again."


def is_network_exception(exc: Exception) -> bool:
    if isinstance(exc, (httpx.ConnectError, httpx.ConnectTimeout, httpx.ReadTimeout, httpx.PoolTimeout, httpx.NetworkError)):
        return True
    msg = str(exc).lower()
    return any(
        token in msg
        for token in (
            "getaddrinfo",
            "name resolution",
            "connection refused",
            "network is unreachable",
            "timed out",
            "connecterror",
            "failed to establish a new connection",
        )
    )


class _ProxyResponse:
    def __init__(self, data: Any):
        self.data = data


class _ProxyQueryBuilder:
    def __init__(self, proxy_url: str, proxy_token: str, table: str):
        self._proxy_url = proxy_url
        self._proxy_token = proxy_token
        self._table = table
        self._action: Optional[str] = None
        self._columns: str = "*"
        self._data: Any = None
        self._on_conflict: Optional[str] = None
        self._filters: List[Dict[str, Any]] = []
        self._order: Optional[Dict[str, Any]] = None
        self._limit: Optional[int] = None
        self._single: bool = False

    def select(self, columns: str = "*"):
        self._action = "select"
        self._columns = columns
        return self

    def insert(self, data: Any):
        self._action = "insert"
        self._data = data
        return self

    def update(self, data: Any):
        self._action = "update"
        self._data = data
        return self

    def upsert(self, data: Any, on_conflict: Optional[str] = None):
        self._action = "upsert"
        self._data = data
        self._on_conflict = on_conflict
        return self

    def delete(self):
        self._action = "delete"
        return self

    def eq(self, column: str, value: Any):
        self._filters.append({"type": "eq", "column": column, "value": value})
        return self

    def gt(self, column: str, value: Any):
        self._filters.append({"type": "gt", "column": column, "value": value})
        return self

    def gte(self, column: str, value: Any):
        self._filters.append({"type": "gte", "column": column, "value": value})
        return self

    def lte(self, column: str, value: Any):
        self._filters.append({"type": "lte", "column": column, "value": value})
        return self

    def ilike(self, column: str, pattern: str):
        self._filters.append({"type": "ilike", "column": column, "value": pattern})
        return self

    def in_(self, column: str, values: List[Any]):
        self._filters.append({"type": "in", "column": column, "values": values})
        return self

    def or_(self, expr: str):
        self._filters.append({"type": "or", "expr": expr})
        return self

    def order(self, column: str, desc: bool = False):
        self._order = {"column": column, "ascending": not desc}
        return self

    def limit(self, count: int):
        self._limit = count
        return self

    def single(self):
        self._single = True
        return self

    def execute(self) -> _ProxyResponse:
        payload = {
            "kind": "table",
            "table": self._table,
            "action": self._action,
            "columns": self._columns,
            "data": self._data,
            "onConflict": self._on_conflict,
            "filters": self._filters,
            "order": self._order,
            "limit": self._limit,
            "single": self._single,
        }
        try:
            res = httpx.post(
                self._proxy_url,
                json=payload,
                headers={"Authorization": f"Bearer {self._proxy_token}"},
                timeout=25.0,
            )
        except (httpx.ConnectError, httpx.TimeoutException, httpx.NetworkError):
            raise HTTPException(status_code=503, detail=NO_INTERNET_MSG)
        if res.status_code >= 400:
            detail = res.json().get("error") if "application/json" in res.headers.get("content-type", "") else res.text
            if res.status_code == 401:
                raise HTTPException(status_code=401, detail="Server authorization failed (401). Check your Desktop API Token in Settings.")
            raise HTTPException(status_code=res.status_code, detail=f"Server proxy error ({res.status_code}): {detail}")
        return _ProxyResponse(res.json().get("data"))


class _ProxyRpcCall:
    def __init__(self, proxy_url: str, proxy_token: str, rpc_name: str, params: Dict[str, Any]):
        self._proxy_url = proxy_url
        self._proxy_token = proxy_token
        self._rpc_name = rpc_name
        self._params = params

    def execute(self) -> _ProxyResponse:
        try:
            res = httpx.post(
                self._proxy_url,
                json={"kind": "rpc", "rpcName": self._rpc_name, "rpcParams": self._params},
                headers={"Authorization": f"Bearer {self._proxy_token}"},
                timeout=25.0,
            )
        except (httpx.ConnectError, httpx.TimeoutException, httpx.NetworkError):
            raise HTTPException(status_code=503, detail=NO_INTERNET_MSG)
        if res.status_code >= 400:
            detail = res.json().get("error") if "application/json" in res.headers.get("content-type", "") else res.text
            if res.status_code == 401:
                raise HTTPException(status_code=401, detail="Server authorization failed (401). Check your Desktop API Token in Settings.")
            raise HTTPException(status_code=res.status_code, detail=f"Server proxy RPC error ({res.status_code}): {detail}")
        return _ProxyResponse(res.json().get("data"))


class ProxySupabaseClient:
    """Calls the authenticated Vercel server-side proxy so no service_role key lives on client PCs."""

    def __init__(self, proxy_url: str, proxy_token: str):
        self.proxy_url = proxy_url
        self.proxy_token = proxy_token

    def table(self, name: str) -> _ProxyQueryBuilder:
        return _ProxyQueryBuilder(self.proxy_url, self.proxy_token, name)

    def rpc(self, name: str, params: Optional[Dict[str, Any]] = None) -> _ProxyRpcCall:
        return _ProxyRpcCall(self.proxy_url, self.proxy_token, name, params or {})


_active_client: Any = None
_active_mode: str = "unconfigured"


def _init_client_from_env() -> None:
    global _active_client, _active_mode

    # Never load a bundled .env inside frozen builds.
    # In local source development only, allow optional non-bundled env lookup if present.
    if not getattr(sys, "frozen", False):
        try:
            from dotenv import load_dotenv
            load_dotenv()
        except Exception:
            pass

    proxy_url = (os.getenv("LILVIAA_PROXY_URL") or "").strip()
    proxy_token = (os.getenv("LILVIAA_PROXY_TOKEN") or "").strip()
    if proxy_url and proxy_token:
        _active_client = ProxySupabaseClient(proxy_url, proxy_token)
        _active_mode = "proxy"
        return

    supabase_url = (os.getenv("SUPABASE_URL") or "").strip()
    # Class (c) service_role key is NEVER bundled; allow public anon/RLS or explicit dev runtime env only.
    supabase_key = (
        os.getenv("SUPABASE_ANON_KEY")
        or ("" if getattr(sys, "frozen", False) else (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SERVICE_KEY") or ""))
    ).strip()
    if supabase_url and supabase_key:
        _active_client = create_client(supabase_url, supabase_key)
        _active_mode = "direct_supabase"
        return

    _active_client = None
    _active_mode = "unconfigured"


def reload_client(
    proxy_url: Optional[str] = None,
    proxy_token: Optional[str] = None,
    supabase_url: Optional[str] = None,
    supabase_anon_key: Optional[str] = None,
) -> str:
    if proxy_url is not None:
        os.environ["LILVIAA_PROXY_URL"] = proxy_url.strip()
    if proxy_token is not None:
        os.environ["LILVIAA_PROXY_TOKEN"] = proxy_token.strip()
    if supabase_url is not None:
        os.environ["SUPABASE_URL"] = supabase_url.strip()
    if supabase_anon_key is not None:
        os.environ["SUPABASE_ANON_KEY"] = supabase_anon_key.strip()
    _init_client_from_env()
    return _active_mode


def get_connection_mode() -> str:
    return _active_mode


class _LazyDatabaseClient:
    def _require_client(self) -> Any:
        if _active_client is None:
            raise HTTPException(
                status_code=503,
                detail="Server connection not configured. Open Settings -> Server Connection to enter your Vercel Proxy URL & API Token.",
            )
        return _active_client

    def table(self, name: str):
        return self._require_client().table(name)

    def rpc(self, name: str, params: Optional[Dict[str, Any]] = None):
        return self._require_client().rpc(name, params)


_init_client_from_env()
supabase = _LazyDatabaseClient()
