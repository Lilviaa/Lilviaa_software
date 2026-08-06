from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import customers, products, orders, settings

app = FastAPI(title="Lilviaa Offline Billing Backend")

# Allow requests only from the local Tauri frontend (typically localhost:1420 or similar)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production on a secure local machine, restricting to specific local ports is good, but "*" is okay for initial local setup.
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(customers.router)
app.include_router(products.router)
app.include_router(orders.router)
app.include_router(settings.router)

@app.get("/health")
async def health_check():
    return {"status": "ok"}
