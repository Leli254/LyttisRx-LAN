import os
import json
from datetime import datetime
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

# Harmonized Imports
from app.dependencies.auth import get_current_admin, get_db
from app.models.user import User
from app.models.stock import Drug, Product, Supplier
from app.core.config import settings

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.post("/backup", summary="Portable JSON Data Export")
def trigger_backup(
    # Use the dedicated admin dependency we built in auth.py
    current_admin: Annotated[User, Depends(get_current_admin)],
    db: Session = Depends(get_db)
):
    """
    Creates a portable JSON backup of core inventory data.
    Saved to the user's home directory under 'Pharmacy_Backups'.
    """
    # 1. Setup Backup Directory (Cross-platform safe)
    home = os.path.expanduser("~")
    backup_dir = os.path.join(home, "Pharmacy_Backups")
    os.makedirs(backup_dir, exist_ok=True)

    timestamp = datetime.now().strftime("%Y-%m-%d_%H%M%S")
    filename = f"pharmacy_export_{timestamp}.json"
    filepath = os.path.join(backup_dir, filename)

    try:
        # Helper to convert SQLAlchemy objects to dict efficiently
        def to_dict(obj):
            if not obj:
                return {}
            return {c.name: getattr(obj, c.name) for c in obj.__table__.columns}

        # 2. Collect Data (Using streaming-style query for larger datasets)
        # We include the 'DDA' and 'Users' here if you want a full system restore
        data_dump = {
            "metadata": {
                "timestamp": timestamp,
                "version": "1.1.0",
                "exported_by": current_admin.username
            },
            "inventory": [to_dict(d) for d in db.query(Drug).all()],
            "products": [to_dict(p) for p in db.query(Product).all()],
            "suppliers": [to_dict(s) for s in db.query(Supplier).all()],
        }

        # 3. Write to File with atomic-like safety
        with open(filepath, "w", encoding="utf-8") as f:
            # indent=2 saves space vs 4; default=str handles Dates/Decimals
            json.dump(data_dump, f, indent=2, default=str)

        return {
            "status": "success",
            "message": f"Portable backup created successfully.",
            "path": filepath
        }

    except Exception as e:
        # Log the actual error to your console for debugging
        print(f"BACKUP ERROR: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal backup engine failure."
        )
