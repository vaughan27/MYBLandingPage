from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from ..config import COOKIE_SECURE, SESSION_COOKIE, SESSION_HOURS
from ..database import get_conn
from ..deps import session_user
from ..security import (
    DUMMY_HASH,
    hash_password,
    hash_token,
    login_throttle,
    new_token,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

NewPassword = Annotated[str, Field(min_length=8, max_length=200)]


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)


class ChangePasswordIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=200)
    new_password: NewPassword


def public_user(user: dict) -> dict:
    return {
        "id": user["id"],
        "username": user["username"],
        "role": user["role"],
        "must_change_password": user["must_change_password"],
    }


def start_session(cur, response: Response, user_id: int) -> None:
    token, token_hash = new_token()
    expires = datetime.now(timezone.utc) + timedelta(hours=SESSION_HOURS)
    cur.execute("delete from sessions where expires_at < now()")
    cur.execute(
        "insert into sessions (token_hash, user_id, expires_at) values (%s, %s, %s)",
        (token_hash, user_id, expires),
    )
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=SESSION_HOURS * 3600,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        path="/",
    )


@router.post("/login")
def login(body: LoginIn, request: Request, response: Response):
    username = body.username.strip()
    client = request.client.host if request.client else ""
    key = f"{username.lower()}|{client}"
    login_throttle.check(key)

    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            select id, username, password_hash, role, active, must_change_password
            from users where lower(username) = lower(%s)
            """,
            (username,),
        )
        user = cur.fetchone()
        password_ok = verify_password(
            body.password, user["password_hash"] if user else DUMMY_HASH
        )
        if not (user and password_ok and user["active"]):
            login_throttle.fail(key)
            raise HTTPException(401, "Invalid username or password.")

        login_throttle.clear(key)
        start_session(cur, response, user["id"])
    return public_user(user)


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        with get_conn() as conn, conn.cursor() as cur:
            cur.execute("delete from sessions where token_hash = %s", (hash_token(token),))
    response.delete_cookie(SESSION_COOKIE, path="/")


@router.get("/me")
def me(user: dict = Depends(session_user)):
    return public_user(user)


@router.post("/change-password")
def change_password(
    body: ChangePasswordIn,
    response: Response,
    user: dict = Depends(session_user),
):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("select password_hash from users where id = %s", (user["id"],))
        row = cur.fetchone()
        if not verify_password(body.current_password, row["password_hash"]):
            raise HTTPException(400, "Your current password is incorrect.")
        if body.new_password == body.current_password:
            raise HTTPException(400, "Choose a password different from your current one.")

        cur.execute(
            "update users set password_hash = %s, must_change_password = false where id = %s",
            (hash_password(body.new_password), user["id"]),
        )
        # Sign out every other device, then keep this one signed in.
        cur.execute("delete from sessions where user_id = %s", (user["id"],))
        start_session(cur, response, user["id"])
    return public_user({**user, "must_change_password": False})
