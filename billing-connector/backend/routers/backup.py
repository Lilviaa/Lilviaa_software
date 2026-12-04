import os
import datetime
import shutil
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
import pandas as pd
from fastapi import APIRouter, HTTPException
from typing import Optional
from database import supabase
from local_db import get_default_backup_dir

router = APIRouter(prefix="/backup", tags=["Backup"])

TABLES_TO_BACKUP = [
    "orders",
    "order_items",
    "users",
    "user_profiles",
    "products",
    "product_variants",
    "product_images",
    "payment_transactions",
    "offline_customers",
    "offline_orders",
    "offline_order_items",
    "online_orders",
    "online_order_items",
    "categories",
    "cart_items",
    "cms_sections",
    "maintenance_mode",
    "website_settings",
    "company_settings",
    "pages"
]

DEFAULT_BACKUP_DIR = str(get_default_backup_dir())

@router.get("/default-dir")
async def get_backup_default_dir():
    return {"default_dir": DEFAULT_BACKUP_DIR}

def manage_backup_folders(backup_dir: str):
    today_str = datetime.datetime.now().strftime("%Y-%m-%d")
    yesterday_str = (datetime.datetime.now() - datetime.timedelta(days=1)).strftime("%Y-%m-%d")

    if not os.path.exists(backup_dir):
        os.makedirs(backup_dir, exist_ok=True)
        return

    for item in os.listdir(backup_dir):
        item_path = os.path.join(backup_dir, item)
        if not os.path.isdir(item_path):
            continue

        # Rename old active folders to _backup
        match_active = re.match(r"^(\d{4}-\d{2}-\d{2})$", item)
        if match_active:
            date_part = match_active.group(1)
            if date_part != today_str:
                new_name = f"{date_part}_backup"
                new_path = os.path.join(backup_dir, new_name)
                if os.path.exists(new_path):
                    shutil.rmtree(new_path)
                try:
                    os.rename(item_path, new_path)
                except Exception as e:
                    print(f"Error renaming {item_path}: {e}")
                item = new_name
                item_path = new_path

        # Delete old _backup folders except yesterday's
        match_backup = re.match(r"^(\d{4}-\d{2}-\d{2})_backup$", item)
        if match_backup:
            date_part = match_backup.group(1)
            if date_part != yesterday_str and date_part != today_str:
                try:
                    shutil.rmtree(item_path)
                except Exception as e:
                    print(f"Error deleting {item_path}: {e}")

@router.post("/trigger")
async def trigger_backup(target_dir: Optional[str] = None):
    try:
        backup_dir = target_dir if target_dir else DEFAULT_BACKUP_DIR
        manage_backup_folders(backup_dir)
        
        current_date = datetime.datetime.now().strftime("%Y-%m-%d")
        run_folder = os.path.join(backup_dir, current_date)
        
        os.makedirs(run_folder, exist_ok=True)
        
        success_tables = []
        error_tables = []

        def _backup_one(table: str):
            res = supabase.table(table).select("*").execute()
            data = res.data
            df = pd.DataFrame(data) if data else pd.DataFrame()
            csv_path = os.path.join(run_folder, f"{table}.csv")
            df.to_csv(csv_path, index=False)
            return table

        with ThreadPoolExecutor(max_workers=6) as pool:
            futures = {pool.submit(_backup_one, table): table for table in TABLES_TO_BACKUP}
            for fut in as_completed(futures):
                table = futures[fut]
                try:
                    success_tables.append(fut.result())
                except Exception as e:
                    print(f"Error backing up {table}: {e}")
                    error_tables.append(table)

        return {
            "status": "success" if not error_tables else "partial_success",
            "message": f"Backup completed at {run_folder}",
            "directory": run_folder,
            "success": success_tables,
            "errors": error_tables
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
