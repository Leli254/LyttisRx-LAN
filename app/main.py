import os
import sys
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from app.database.db import engine, Base
from app.routers import (
    auth_router,
    sales_router,
    stock_router,
    alerts_router,
    audit_router,
    admin_router,
)

# -------------------------
# Robust Path Resolver
# -------------------------


def get_static_path():
    """
    Locates the frontend/dist folder. 
    Handles development (running from /app) and PyInstaller (.exe) modes.
    """
    if getattr(sys, 'frozen', False):
        # Path for bundled executable
        return os.path.join(sys._MEIPASS, "frontend", "dist")

    # Path for local development:
    # 1. Get the directory of this file (e.g., .../Pharmacy-Tracker-Desktop/app)
    current_dir = os.path.dirname(os.path.abspath(__file__))
    # 2. Go up one level to the project root (.../Pharmacy-Tracker-Desktop)
    root_dir = os.path.abspath(os.path.join(current_dir, ".."))
    # 3. Target the frontend build folder
    return os.path.join(root_dir, "frontend", "dist")

# -------------------------
# Lifespan (Startup / Shutdown)
# -------------------------


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Create tables in pharmacy_local.db
    Base.metadata.create_all(bind=engine)
    yield

# -------------------------
# Initialize FastAPI
# -------------------------
app = FastAPI(
    title="Pharmacy Inventory Tracker",
    version="1.0.0",
    lifespan=lifespan,
)

# -------------------------
# Middleware
# -------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"]
)

# -------------------------
# Include API Routers
# -------------------------
app.include_router(auth_router.router, prefix="/api/auth", tags=["Auth"])
app.include_router(stock_router.router, prefix="/api/stock", tags=["Stock"])
app.include_router(alerts_router.router, prefix="/api/alerts", tags=["Alerts"])
app.include_router(audit_router.router, prefix="/api/audit", tags=["Audit"])
app.include_router(sales_router.router,
                   prefix="/api/analytics", tags=["Analytics"])
app.include_router(admin_router.router, prefix="/api/admin", tags=["Admin"])


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


# -------------------------
# Serve React Frontend
# -------------------------
static_path = get_static_path()

# Logging to terminal to verify correct path resolution
print(f"[*] UI SERVER: Serving assets from: {static_path}")

if os.path.exists(static_path):
    # Mount the 'assets' folder for the compiled JS/CSS
    app.mount(
        "/assets", StaticFiles(directory=os.path.join(static_path, "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_react_app(full_path: str):
        # Prevent intercepting API requests
        if full_path.startswith("api"):
            return None

        # Serve physical files if they exist (favicons, etc.)
        file_path = os.path.join(static_path, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)

        # Fallback to index.html for React Router routes (SPA mode)
        return FileResponse(os.path.join(static_path, "index.html"))
else:
    @app.get("/")
    def fallback():
        return {
            "error": "Frontend assets not found",
            "detected_path": static_path,
            "fix": "Run 'npm run build' inside the frontend directory."
        }
