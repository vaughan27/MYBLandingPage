"""Account management. Admin only."""
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from psycopg import errors
from pydantic import BaseModel, ConfigDict, Field

from ..database import get_conn
from ..deps import require_admin
from ..security import generate_password, hash_password

router = APIRouter(prefix="/api/admin/users", tags=["admin: users"])

Role = Literal["admin", "manager"]
Password = Annotated[str, Field(min_length=8, max_length=200)]
USER_COLUMNS = "id, username, role, active, must_change_password, created_at"


class UserCreateIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    username: str = Field(min_length=3, max_length=40, pattern=r"^[A-Za-z0-9._-]+$")
    role: Role = "manager"
    password: Password | None = None  # blank = generate one


class UserUpdateIn(BaseModel):
    role: Role | None = None
    active: bool | None = None


class ResetPasswordIn(BaseModel):
    password: Password | None = None  # blank = generate one


@router.get("")
def list_users(_admin: dict = Depends(require_admin)):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(f"select {USER_COLUMNS} from users order by lower(username)")
        return cur.fetchall()


@router.post("", status_code=201)
def create_user(body: UserCreateIn, _admin: dict = Depends(require_admin)):
    password = body.password or generate_password()
    try:
        with get_conn() as conn, conn.cursor() as cur:
            cur.execute(
                f"""
                insert into users (username, password_hash, role, must_change_password)
                values (%s, %s, %s, true)
                returning {USER_COLUMNS}
                """,
                (body.username, hash_password(password), body.role),
            )
            user = cur.fetchone()
    except errors.UniqueViolation:
        raise HTTPException(409, "That username is already taken.")
    return {"user": user, "temporary_password": password}


@router.patch("/{user_id}")
def update_user(user_id: int, body: UserUpdateIn, admin: dict = Depends(require_admin)):
    if user_id == admin["id"] and (
        body.active is False or (body.role is not None and body.role != admin["role"])
    ):
        raise HTTPException(400, "You can't change your own role or deactivate yourself.")

    with get_conn() as conn, conn.cursor() as cur:
        if body.role is not None:
            cur.execute("update users set role = %s where id = %s", (body.role, user_id))
        if body.active is not None:
            cur.execute("update users set active = %s where id = %s", (body.active, user_id))
            if body.active is False:
                cur.execute("delete from sessions where user_id = %s", (user_id,))
        cur.execute(f"select {USER_COLUMNS} from users where id = %s", (user_id,))
        user = cur.fetchone()
    if user is None:
        raise HTTPException(404, "User not found.")
    return user


@router.post("/{user_id}/reset-password")
def reset_password(
    user_id: int,
    body: ResetPasswordIn,
    admin: dict = Depends(require_admin),
):
    if user_id == admin["id"]:
        raise HTTPException(400, "Use Account > Change password for your own password.")
    password = body.password or generate_password()
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "update users set password_hash = %s, must_change_password = true where id = %s",
            (hash_password(password), user_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(404, "User not found.")
        cur.execute("delete from sessions where user_id = %s", (user_id,))
    return {"temporary_password": password}


@router.delete("/{user_id}", status_code=204)
def delete_user(user_id: int, admin: dict = Depends(require_admin)):
    if user_id == admin["id"]:
        raise HTTPException(400, "You can't delete your own account.")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("delete from users where id = %s", (user_id,))
        if cur.rowcount == 0:
            raise HTTPException(404, "User not found.")
