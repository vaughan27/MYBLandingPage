"""Public, read-only endpoints for the landing page. No login needed."""
from fastapi import APIRouter

from ..database import get_conn

router = APIRouter(prefix="/api/content")


@router.get("/quick-links")
def quick_links():
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select id, title, href, icon, sort_order
            from quick_links
            where enabled
            order by sort_order, id
            """
        )
        return cur.fetchall()


@router.get("/doc-tiles")
def doc_tiles():
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select id, title, href, icon, sort_order
            from doc_tiles
            where enabled and href is not null
            order by sort_order, id
            """
        )
        return cur.fetchall()


@router.get("/news")
def news():
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select id, title, summary, url, published_at
            from news_items
            where enabled
            order by published_at desc
            limit 20
            """
        )
        return cur.fetchall()


@router.get("/whats-new")
def whats_new():
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select id, title, body, url, published_at
            from whats_new
            where active
            order by published_at desc
            limit 5
            """
        )
        return cur.fetchall()
