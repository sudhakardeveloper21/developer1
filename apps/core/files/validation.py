"""Upload validation (size, extension, MIME)."""

from __future__ import annotations

import mimetypes
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError

from config.env import env_int

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
DOCUMENT_EXTS = {".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".csv"}
VIDEO_EXTS = {".mp4", ".mov", ".webm"}
BLOCKED_EXTS = {".exe", ".bat", ".cmd", ".sh", ".js", ".html", ".htm", ".php", ".py", ".svg"}


def _limit_image() -> int:
    return env_int("UPLOAD_MAX_IMAGE_BYTES", 10 * 1024 * 1024)


def _limit_document() -> int:
    return env_int("UPLOAD_MAX_DOCUMENT_BYTES", 25 * 1024 * 1024)


def _limit_video() -> int:
    return env_int("UPLOAD_MAX_VIDEO_BYTES", 100 * 1024 * 1024)


def classify_extension(ext: str) -> str:
    ext = ext.lower()
    if ext in IMAGE_EXTS:
        return "image"
    if ext in VIDEO_EXTS:
        return "video"
    if ext in DOCUMENT_EXTS:
        return "document"
    return "other"


def validate_upload(file_obj, *, category: str | None = None) -> tuple[str, str]:
    name = Path(file_obj.name or "upload").name
    if ".." in name or "/" in name or "\\" in name:
        raise ValidationError("Invalid filename.")
    ext = Path(name).suffix.lower()
    if ext in BLOCKED_EXTS:
        raise ValidationError("File type not allowed.")
    kind = category or classify_extension(ext)
    if kind == "image":
        limit = _limit_image()
        if ext not in IMAGE_EXTS:
            raise ValidationError("Unsupported image type.")
    elif kind == "video":
        limit = _limit_video()
        if ext not in VIDEO_EXTS:
            raise ValidationError("Unsupported video type.")
    elif kind == "document":
        limit = _limit_document()
        if ext not in DOCUMENT_EXTS:
            raise ValidationError("Unsupported document type.")
    else:
        raise ValidationError("Unsupported file category.")
    size = file_obj.size
    if size > limit:
        raise ValidationError("File exceeds maximum allowed size.")
    content_type = getattr(file_obj, "content_type", "") or mimetypes.guess_type(name)[0] or ""
    if content_type.startswith("text/html") or "javascript" in content_type:
        raise ValidationError("Unsafe file type.")
    return kind, content_type