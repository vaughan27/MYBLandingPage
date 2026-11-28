from fastapi import APIRouter, Query

from ..database import get_conn

router = APIRouter(prefix="/api")


def _like_pattern(q: str) -> str:
    """Escape LIKE wildcards so 100% or a_b are searched literally."""
    escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


@router.get("/search")
def search(q: str = Query(default="", max_length=100)):
    q = q.strip()
    if len(q) < 2:
        return []

    pattern = _like_pattern(q)
    # Searches the managed content directly, so results can never drift from
    # what's on the page.
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select 'q' || id::text as id, title as name, href, 'system' as category
            from quick_links
            where enabled and (title ilike %(p)s or coalesce(keywords, '') ilike %(p)s)
            union all
            select 'd' || id::text, title, href, 'manual'
            from doc_tiles
            where enabled and href is not null and (title ilike %(p)s or coalesce(keywords, '') ilike %(p)s)
            order by name
            limit 20
            """,
            {"p": pattern},
        )
        return cur.fetchall()
