import re
import secrets

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse

from .. import uploads
from ..config import MAX_UPLOAD_MB
from ..deps import current_user

router = APIRouter(prefix="/api", tags=["files"])

MAX_BYTES = MAX_UPLOAD_MB * 1024 * 1024


def _slug(filename: str) -> str:
    stem = re.sub(r"\.pdf$", "", filename.strip(), flags=re.I)
    slug = re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-")[:60].strip("-")
    return slug or "document"


@router.post("/admin/uploads", status_code=201)
async def upload_pdf(
    request: Request,
    filename: str = Query(min_length=1, max_length=200),
    _user: dict = Depends(current_user),
):
    """Body is the raw PDF (Content-Type: application/pdf); no multipart needed."""
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files can be uploaded.")

    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > MAX_BYTES:
        raise HTTPException(413, f"That file is too large. The limit is {MAX_UPLOAD_MB} MB.")

    chunks, size = [], 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_BYTES:
            raise HTTPException(413, f"That file is too large. The limit is {MAX_UPLOAD_MB} MB.")
        chunks.append(chunk)
    data = b"".join(chunks)

    if not data.startswith(b"%PDF-"):
        raise HTTPException(400, "That file isn't a valid PDF.")

    name = f"{secrets.token_hex(6)}-{_slug(filename)}.pdf"
    uploads.ensure_dir()
    uploads.path_for(name).write_bytes(data)
    return {"url": uploads.URL_PREFIX + name, "name": name, "size": size}


@router.get("/files/{name}")
def get_file(name: str):
    """Public: manuals are visible to everyone who can see the site."""
    if not uploads.NAME_RE.fullmatch(name):
        raise HTTPException(404, "File not found.")
    path = uploads.path_for(name)
    if not path.is_file():
        raise HTTPException(404, "File not found.")
    download_name = name.split("-", 1)[1]
    return FileResponse(
        path,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="{download_name}"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=3600",
        },
    )
