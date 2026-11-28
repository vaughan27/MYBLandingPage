from fastapi import Depends, HTTPException, Request

from .config import SESSION_COOKIE
from .database import get_conn
from .security import hash_token


def session_user(request: Request) -> dict:
    """The signed-in user, even if they still must change their password."""
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(401, "Not signed in.")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select u.id, u.username, u.role, u.active, u.must_change_password
            from sessions s
            join users u on u.id = s.user_id
            where s.token_hash = %s and s.expires_at > now()
            """,
            (hash_token(token),),
        )
        user = cur.fetchone()
    if not user or not user["active"]:
        raise HTTPException(401, "Not signed in.")
    return user


def current_user(user: dict = Depends(session_user)) -> dict:
    """Any signed-in manager or admin (blocks until a forced password change is done)."""
    if user["must_change_password"]:
        raise HTTPException(403, "password_change_required")
    return user


def require_admin(user: dict = Depends(current_user)) -> dict:
    if user["role"] != "admin":
        raise HTTPException(403, "Administrator access required.")
    return user
