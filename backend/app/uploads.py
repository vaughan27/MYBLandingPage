"""Storage for uploaded PDFs.

Files live in UPLOAD_DIR under generated names (<12 hex>-<slug>.pdf) and are
served from /api/files/<name>. A file is deleted when no row links to it any
more, so replacing or deleting a manual doesn't leave orphans behind.
"""
import re
import time

from .config import UPLOAD_DIR

URL_PREFIX = "/api/files/"
NAME_RE = re.compile(r"^[a-f0-9]{12}-[a-z0-9-]{1,60}\.pdf$")

_REFERENCED_SQL = """
select 1 from quick_links where href = %(h)s
union all select 1 from doc_tiles where href = %(h)s
union all select 1 from whats_new where url = %(h)s
union all select 1 from news_items where url = %(h)s
limit 1
"""


def ensure_dir() -> None:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def path_for(name: str):
    return UPLOAD_DIR / name


def stored_name(link: str | None) -> str | None:
    """The file name if `link` points at one of our uploads, else None."""
    if link and link.startswith(URL_PREFIX):
        name = link[len(URL_PREFIX):]
        if NAME_RE.fullmatch(name):
            return name
    return None


def delete_if_orphan(cur, link: str | None) -> None:
    name = stored_name(link)
    if not name:
        return
    cur.execute(_REFERENCED_SQL, {"h": link})
    if cur.fetchone() is None:
        path_for(name).unlink(missing_ok=True)


def purge_orphans(cur, min_age_hours: int = 24) -> int:
    """Remove uploads nothing links to (e.g. uploaded, then the form was cancelled)."""
    removed = 0
    cutoff = time.time() - min_age_hours * 3600
    if not UPLOAD_DIR.is_dir():
        return 0
    for path in UPLOAD_DIR.iterdir():
        if NAME_RE.fullmatch(path.name) and path.stat().st_mtime < cutoff:
            before = path.exists()
            delete_if_orphan(cur, URL_PREFIX + path.name)
            removed += before and not path.exists()
    return removed
