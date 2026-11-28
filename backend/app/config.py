import json
import os
from pathlib import Path

from dotenv import load_dotenv

# Load backend/.env regardless of the current working directory.
BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


def _env_bool(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def _parse_origins(raw: str) -> list[str]:
    """Accepts 'a,b' or a JSON list like '["a","b"]'."""
    raw = raw.strip()
    if raw.startswith("["):
        try:
            return [str(o).strip() for o in json.loads(raw) if str(o).strip()]
        except ValueError:
            pass
    return [o.strip().strip("\"'") for o in raw.split(",") if o.strip().strip("\"'")]


# Database
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:postgres@localhost:5432/landingPage",
)

# CORS
CORS_ORIGINS = _parse_origins(os.getenv("CORS_ORIGINS", "http://localhost:5174"))

# Uploaded PDFs (served from /api/files/<name>)
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BACKEND_DIR / "uploads"))).resolve()
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "25"))

# Auth
SESSION_COOKIE = "myb_session"
SESSION_HOURS = int(os.getenv("SESSION_HOURS", "12"))
COOKIE_SECURE = _env_bool("COOKIE_SECURE")
BOOTSTRAP_ADMIN_USERNAME = os.getenv("BOOTSTRAP_ADMIN_USERNAME", "admin").strip()
BOOTSTRAP_ADMIN_PASSWORD = os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "")
