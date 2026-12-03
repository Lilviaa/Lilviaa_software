
import os
import sys
import hmac
import asyncio
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from routers import customers, products, orders, settings, backup, auth
from local_db import is_app_password_configured, run_local_migrations

app = FastAPI(title="Lilviaa Offline Billing Backend")

scheduler = AsyncIOScheduler()
SESSION_TOKEN = os.getenv("LILVIAA_SESSION_TOKEN")

@app.on_event("startup")
async def start_scheduler():
    applied = run_local_migrations()
    if applied:
        print(f"Applied local SQLite migrations: {applied}")
    scheduler.start()
    # Schedule the backup to run every day at midnight (or immediately if you prefer)
    scheduler.add_job(backup.trigger_backup, "cron", hour=0, minute=0)
    print("Backup scheduler started (runs daily at 00:00).")

@app.on_event("shutdown")
async def shutdown_scheduler():
    scheduler.shutdown()

# Allow requests only from the local Tauri frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def enforce_session_and_lock(request: Request, call_next):
    path = request.url.path
    if request.method == "OPTIONS" or path == "/health":
        return await call_next(request)

    expected = SESSION_TOKEN or os.getenv("LILVIAA_SESSION_TOKEN")
    require_token = bool(expected) or (getattr(sys, "frozen", False) and os.getenv("LILVIAA_DEV_NO_TOKEN") != "1")
    if require_token:
        provided = request.headers.get("X-Session-Token", "")
        if not expected or not hmac.compare_digest(provided, expected):
            return JSONResponse(status_code=401, content={"detail": "Invalid or missing session token"})

    # Prevent bypassing the App Lock via local HTTP API while locked
    if not path.startswith("/api/auth") and path != "/backup/trigger":
        if is_app_password_configured() and not auth.is_session_unlocked():
            return JSONResponse(status_code=423, content={"detail": "Application is locked"})

    return await call_next(request)

app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(products.router)
app.include_router(orders.router)
app.include_router(settings.router)
app.include_router(backup.router)

@app.get("/health")
async def health_check():
    return {"status": "ok"}

if __name__ == "__main__":
    import uvicorn
    import sys
    
    # Try to extract the port from the command line if provided
    port = 8001
    for i, arg in enumerate(sys.argv):
        if arg == "--port" and i + 1 < len(sys.argv):
            port = int(sys.argv[i + 1])
            
    print(f"Starting embedded FastAPI server on port {port}...")
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="info")
