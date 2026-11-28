"""Managed content: managers and admins can list/add/edit/reorder; only admins delete.

All four resources share one router factory, so behaviour is identical for each.
(No `from __future__ import annotations` here: FastAPI reads the model classes
straight from the annotations.)
"""
from fastapi import APIRouter, Depends, HTTPException
from psycopg import sql
from pydantic import BaseModel, ConfigDict, Field, field_validator

from .. import uploads
from ..database import get_conn
from ..deps import current_user, require_admin

# ---------- validation ----------


def _clean_url(value, *, required):
    value = (value or "").strip()
    if not value:
        if required:
            raise ValueError("A link is required.")
        return None
    if len(value) > 2000:
        raise ValueError("That link is too long.")
    is_web = value.lower().startswith(("http://", "https://"))
    is_path = value.startswith("/") and not value.startswith("//")
    if not (is_web or is_path):
        raise ValueError("Links must start with http://, https:// or /")
    return value


def _blank_to_none(value):
    return value or None


class _Model(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class _LinkIn(_Model):
    title: str = Field(min_length=1, max_length=120)
    href: str
    icon: str = Field(default="link", pattern=r"^[a-z0-9-]{1,40}$")
    keywords: str | None = Field(default=None, max_length=300)
    enabled: bool = True

    @field_validator("href")
    @classmethod
    def check_href(cls, value):
        return _clean_url(value, required=True)

    @field_validator("keywords")
    @classmethod
    def check_keywords(cls, value):
        return _blank_to_none(value)


class QuickLinkIn(_LinkIn):
    icon: str = Field(default="link", pattern=r"^[a-z0-9-]{1,40}$")


class DocTileIn(_LinkIn):
    icon: str = Field(default="doc", pattern=r"^[a-z0-9-]{1,40}$")
    href: str | None = None  # optional: hidden from the site until a PDF/link is set

    @field_validator("href")
    @classmethod
    def check_href(cls, value):
        return _clean_url(value, required=False)


class NewsIn(_Model):
    title: str = Field(min_length=1, max_length=200)
    summary: str | None = Field(default=None, max_length=500)
    url: str | None = None
    enabled: bool = True
    republish: bool = False  # edit only: set published_at to now

    @field_validator("url")
    @classmethod
    def check_url(cls, value):
        return _clean_url(value, required=False)

    @field_validator("summary")
    @classmethod
    def check_summary(cls, value):
        return _blank_to_none(value)


class WhatsNewIn(_Model):
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=2000)
    url: str | None = None
    active: bool = True
    republish: bool = False  # edit only: set published_at to now

    @field_validator("url")
    @classmethod
    def check_url(cls, value):
        return _clean_url(value, required=False)


class ReorderIn(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=500)


# ---------- router factory ----------


def _editable(body, columns):
    data = body.model_dump()
    return {col: data[col] for col in columns}


def build_router(path, table, model, *, columns, order_by, sortable, link_column):
    router = APIRouter(prefix=f"/api/admin/{path}", tags=[f"admin: {path}"])
    tbl = sql.Identifier(table)

    @router.get("")
    def list_items(_user: dict = Depends(current_user)):
        with get_conn() as conn, conn.cursor() as cur:
            cur.execute(sql.SQL("select * from {} order by {}").format(tbl, sql.SQL(order_by)))
            return cur.fetchall()

    @router.post("", status_code=201)
    def create_item(body: model, _user: dict = Depends(current_user)):
        data = _editable(body, columns)
        names = [sql.Identifier(c) for c in data]
        values = [sql.Placeholder() for _ in data]
        if sortable:  # new items go to the end of the list
            names.append(sql.Identifier("sort_order"))
            values.append(
                sql.SQL("(select coalesce(max(sort_order), 0) + 1 from {})").format(tbl)
            )
        query = sql.SQL("insert into {} ({}) values ({}) returning *").format(
            tbl, sql.SQL(", ").join(names), sql.SQL(", ").join(values)
        )
        with get_conn() as conn, conn.cursor() as cur:
            cur.execute(query, list(data.values()))
            return cur.fetchone()

    @router.put("/{item_id}")
    def update_item(item_id: int, body: model, _user: dict = Depends(current_user)):
        data = _editable(body, columns)
        assignments = [
            sql.SQL("{} = {}").format(sql.Identifier(c), sql.Placeholder()) for c in data
        ]
        if getattr(body, "republish", False):
            assignments.append(sql.SQL("published_at = now()"))
        query = sql.SQL("update {} set {} where id = {} returning *").format(
            tbl, sql.SQL(", ").join(assignments), sql.Placeholder()
        )
        with get_conn() as conn, conn.cursor() as cur:
            cur.execute(
                sql.SQL("select {} as link from {} where id = %s").format(
                    sql.Identifier(link_column), tbl
                ),
                (item_id,),
            )
            before = cur.fetchone()
            cur.execute(query, [*data.values(), item_id])
            row = cur.fetchone()
            if row and before and before["link"] != row[link_column]:
                uploads.delete_if_orphan(cur, before["link"])  # replaced PDF
        if row is None:
            raise HTTPException(404, "Item not found.")
        return row

    @router.delete("/{item_id}", status_code=204)
    def delete_item(item_id: int, _admin: dict = Depends(require_admin)):
        with get_conn() as conn, conn.cursor() as cur:
            cur.execute(
                sql.SQL("delete from {} where id = %s returning {} as link").format(
                    tbl, sql.Identifier(link_column)
                ),
                (item_id,),
            )
            row = cur.fetchone()
            if row is None:
                raise HTTPException(404, "Item not found.")
            uploads.delete_if_orphan(cur, row["link"])

    if sortable:

        @router.post("/reorder", status_code=204)
        def reorder(body: ReorderIn, _user: dict = Depends(current_user)):
            query = sql.SQL("update {} set sort_order = %s where id = %s").format(tbl)
            with get_conn() as conn, conn.cursor() as cur:
                for position, item_id in enumerate(body.ids, start=1):
                    cur.execute(query, (position, item_id))

    return router


routers = [
    build_router("quick-links", "quick_links", QuickLinkIn,
                 columns=["title", "href", "icon", "keywords", "enabled"],
                 order_by="sort_order, id", sortable=True, link_column="href"),
    build_router("doc-tiles", "doc_tiles", DocTileIn,
                 columns=["title", "href", "icon", "keywords", "enabled"],
                 order_by="sort_order, id", sortable=True, link_column="href"),
    build_router("whats-new", "whats_new", WhatsNewIn,
                 columns=["title", "body", "url", "active"],
                 order_by="published_at desc, id desc", sortable=False, link_column="url"),
    build_router("news", "news_items", NewsIn,
                 columns=["title", "summary", "url", "enabled"],
                 order_by="published_at desc, id desc", sortable=False, link_column="url"),
]
