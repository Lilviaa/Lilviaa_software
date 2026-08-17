
import os
import sys
from supabase import create_client, Client
from dotenv import load_dotenv

if getattr(sys, 'frozen', False):
    application_path = sys._MEIPASS
    env_path = os.path.join(application_path, '.env')
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SERVICE_KEY")

if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
    raise ValueError("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.")

# We use the service_role key to bypass RLS since this is a trusted local backend
supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
