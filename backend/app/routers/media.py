import os
import secrets
from io import BytesIO

from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile

from app.models.user import User
from app.routers.auth import get_current_user
from app.services.file_kind import kind_of
from app.services.storage import storage

router = APIRouter(prefix="/media", tags=["Media"])

MAX_FILE_MB, MAX_VIDEO_MB = 10, 100  # the same limits as listing photos and videos


@router.post("/upload")
async def upload_media(
    file: UploadFile = File(...),
    folder: Optional[str] = Query(None),
    folder_form: Optional[str] = Form(None, alias="folder"),
    current_user: User = Depends(get_current_user),
):
    """
    Generic media upload for authenticated users.
    Returns the public URL of the uploaded file.
    Target folders: 'disputes', 'properties', 'incidents'
    """
    target_folder = folder or folder_form or "general"
    allowed_folders = {"disputes", "properties", "avatars", "incidents", "general"}
    if target_folder not in allowed_folders:
        target_folder = "general"

    file_ext = os.path.splitext(file.filename)[1].lower()
    allowed_extensions = {".jpg", ".jpeg", ".png", ".webp", ".pdf", ".mov", ".mp4"}

    if file_ext not in allowed_extensions:
        raise HTTPException(status_code=400, detail="Invalid file type")

    if (file.size or 0) > (MAX_VIDEO_MB if file_ext in {".mov", ".mp4"} else MAX_FILE_MB) * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large")

    # Read content
    content = await file.read()
    kind = kind_of(content)
    if kind is None or kind.extension not in allowed_extensions:
        raise HTTPException(status_code=400, detail="Invalid file type")
    file_obj = BytesIO(content)

    # Generate cleaner filename
    safe_filename = f"{secrets.token_hex(8)}{kind.extension}"

    # Upload
    result = await storage.upload_file(
        file_data=file_obj,
        filename=safe_filename,
        content_type=kind.mime,
        folder=target_folder,
    )

    return {"url": result["url"], "key": result["key"]}
