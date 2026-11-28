from contextlib import contextmanager
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from .config import DATABASE_URL

SCHEMA_FILE = Path(__file__).with_name("schema.sql")


@contextmanager
def get_conn():
    conn = psycopg.connect(DATABASE_URL, row_factory=dict_row)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create any missing tables/columns. Safe to call on every start."""
    with get_conn() as conn:
        # Serialise concurrent starts (e.g. uvicorn --reload spawning workers).
        conn.execute("select pg_advisory_xact_lock(727401)")
        conn.execute(SCHEMA_FILE.read_text(encoding="utf-8"))
