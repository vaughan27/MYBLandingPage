from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import CORS_ORIGINS
from . import uploads
from .database import get_conn, init_db
from .routers import admin_content, admin_users, auth, content, files, search
from .seed import ensure_bootstrap_admin


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    ensure_bootstrap_admin()
    uploads.ensure_dir()
    with get_conn() as conn, conn.cursor() as cur:
        uploads.purge_orphans(cur)  # uploads abandoned by a cancelled form
    yield


app = FastAPI(title="MYB Intranet API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,  # the staff session cookie must be sent cross-origin
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)

app.include_router(content.router)
app.include_router(search.router)
app.include_router(auth.router)
for router in admin_content.routers:
    app.include_router(router)
app.include_router(admin_users.router)
app.include_router(files.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
