# Lilviaa Billing Server-Side Proxy (Vercel)

This minimal serverless function keeps `SUPABASE_SERVICE_ROLE_KEY` exclusively on the server, never on client billing PCs.

## Deploy Steps
1. Install Vercel CLI (`npm i -g vercel`) and run `vercel` inside `server-proxy/`.
2. Set these Environment Variables in Vercel Project Settings:
   - `SUPABASE_URL` = your Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = newly rotated Supabase `service_role` key
   - `DESKTOP_API_TOKEN` = strong random 32-byte hex token (e.g. `openssl rand -hex 32`)
3. Deploy to production: `vercel --prod`.
4. In the Lilviaa Billing desktop app (**Settings -> Server Connection**), enter:
   - **Proxy URL:** `https://<your-deployment>.vercel.app/api/proxy`
   - **API Token:** the `DESKTOP_API_TOKEN` value (saved in Windows Credential Manager).
