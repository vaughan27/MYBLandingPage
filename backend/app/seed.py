"""Database setup.

    uv run python -m app.seed             create tables + first admin (idempotent)
    uv run python -m app.seed --defaults  also import company systems, manual titles
                                          (no PDFs) and the What's New entry, only
                                          into tables that are empty

The API runs the first step automatically on startup, so this command is only
needed for the one-time --defaults import (or to set up before first start).
"""
import argparse

from . import defaults
from .config import BOOTSTRAP_ADMIN_PASSWORD, BOOTSTRAP_ADMIN_USERNAME
from .database import get_conn, init_db
from .security import hash_password


def ensure_bootstrap_admin() -> None:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("select count(*) as n from users")
        if cur.fetchone()["n"]:
            return
        if len(BOOTSTRAP_ADMIN_PASSWORD) < 8:
            print(
                "[seed] No users exist. Set BOOTSTRAP_ADMIN_PASSWORD (8+ characters) "
                "in backend/.env and restart to create the first admin."
            )
            return
        cur.execute(
            """
            insert into users (username, password_hash, role)
            values (%s, %s, 'admin')
            on conflict do nothing
            """,
            (BOOTSTRAP_ADMIN_USERNAME, hash_password(BOOTSTRAP_ADMIN_PASSWORD)),
        )
        print(f"[seed] Created admin account '{BOOTSTRAP_ADMIN_USERNAME}'.")


def _is_empty(cur, table: str) -> bool:
    cur.execute(f"select 1 from {table} limit 1")  # table names are constants below
    return cur.fetchone() is None


def load_defaults() -> None:
    with get_conn() as conn, conn.cursor() as cur:
        if _is_empty(cur, "quick_links"):
            for i, (title, href, icon, keywords) in enumerate(defaults.QUICK_LINKS, 1):
                cur.execute(
                    "insert into quick_links (title, href, icon, keywords, sort_order) "
                    "values (%s, %s, %s, %s, %s)",
                    (title, href, icon, keywords, i),
                )
            print(f"[seed] Imported {len(defaults.QUICK_LINKS)} company systems.")
        else:
            print("[seed] quick_links already has rows - skipped.")

        if _is_empty(cur, "doc_tiles"):
            for i, (title, icon, keywords) in enumerate(defaults.DOC_TILES, 1):
                cur.execute(
                    "insert into doc_tiles (title, href, icon, keywords, sort_order) "
                    "values (%s, null, %s, %s, %s)",
                    (title, icon, keywords, i),
                )
            print(f"[seed] Imported {len(defaults.DOC_TILES)} manual titles (no PDFs yet).")
        else:
            print("[seed] doc_tiles already has rows - skipped.")

        if _is_empty(cur, "whats_new"):
            for title, body in defaults.WHATS_NEW:
                cur.execute(
                    "insert into whats_new (title, body) values (%s, %s)", (title, body)
                )
            print("[seed] Imported the What's New entry.")
        else:
            print("[seed] whats_new already has rows - skipped.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Set up the MYB intranet database.")
    parser.add_argument(
        "--defaults",
        action="store_true",
        help="import company systems, manual titles (without PDFs) and the What's New entry into empty tables",
    )
    args = parser.parse_args()

    init_db()
    print("[seed] Tables are up to date.")
    ensure_bootstrap_admin()
    if args.defaults:
        load_defaults()


if __name__ == "__main__":
    main()
