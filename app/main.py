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
from app.models import token_blacklist

# -------------------------
# Robust Path Resolver
# -------------------------


def get_resource_path(relative_path: str):
    """
    Handles file paths for both standard Python execution 
    and the temporary folder created by PyInstaller (_MEIPASS).
    """
    if hasattr(sys, '_MEIPASS'):
        # In PyInstaller bundle, look in the internal temp folder
        return os.path.join(sys._MEIPASS, relative_path)

    # In development, look relative to the project root
    # Adjusts to find 'frontend/dist' starting from the 'backend' folder
    base_path = os.path.abspath(os.path.dirname(__file__))
    root_path = os.path.join(base_path, "..")
    return os.path.join(root_path, relative_path)

# -------------------------
# Lifespan (Startup / Shutdown)
# -------------------------


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Ensure SQLite/Postgres tables exist
    # This runs once before the server starts receiving requests
    Base.metadata.create_all(bind=engine)
    yield
    # Shutdown logic (if any) goes here

# -------------------------
# Initialize FastAPI
# -------------------------
app = FastAPI(
    title="Pharmacy Inventory Tracker",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",  # Moved docs to /api to avoid conflict with frontend
    redoc_url="/api/redoc"
)

# -------------------------
# Middleware (CORS)
# -------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"]  # Vital for PDF downloads
)

# -------------------------
# Include API Routers
# -------------------------
# Note: Prefixes here determine the final URL (e.g., /api/stock/bulk-sell)
app.include_router(auth_router.router, prefix="/api/auth", tags=["Auth"])
app.include_router(stock_router.router, prefix="/api/stock", tags=["Stock"])
app.include_router(alerts_router.router, prefix="/api/alerts", tags=["Alerts"])
app.include_router(audit_router.router, prefix="/api/audit", tags=["Audit"])
app.include_router(sales_router.router,
                   prefix="/api/analytics", tags=["Analytics"])
app.include_router(admin_router.router, prefix="/api/admin", tags=["Admin"])


@app.get("/api/health")
def health_check():
    return {"status": "healthy", "version": "1.0.0"}


# -------------------------
# Serve React Frontend (SPA Support)
# -------------------------
static_path = get_resource_path(os.path.join("frontend", "dist"))

if os.path.exists(static_path):
    # 1. Mount the assets folder explicitly for JS/CSS bundles
    assets_dir = os.path.join(static_path, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    # 2. Catch-all for React Router
    @app.get("/{full_path:path}")
    async def serve_react_app(full_path: str):
        # Allow API calls to pass through to routers
        if full_path.startswith("api"):
            return None

        # Check if the requested path is a real file (like favicon.ico)
        file_path = os.path.join(static_path, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)

        # Everything else serves index.html (Client-side routing)
        return FileResponse(os.path.join(static_path, "index.html"))
else:
    # Development Fallback if frontend isn't built yet
    @app.get("/")
    def fallback():
        return {
            "status": "API is running",
            "frontend": "Not detected",
            "path_searched": static_path,
            "help": "Run 'npm run build' in the frontend folder."
        }
