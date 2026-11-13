import hashlib
import secrets
import time
import uuid

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

from . import db

router = APIRouter(prefix="/auth", tags=["auth"])

PBKDF2_ITERATIONS = 200_000


class Credentials(BaseModel):
    username: str
    password: str


def _hash_password(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), PBKDF2_ITERATIONS).hex()


def _create_session(user_id):
    token = secrets.token_hex(32)
    db.get_connection().execute(
        "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)", (token, user_id, time.time())
    )
    db.get_connection().commit()
    return token


def require_user(authorization: str = Header(None)):
    """Dependency other routes use to require a logged-in user. Returns {id, username}."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Missing or invalid Authorization header.")
    token = authorization.split(" ", 1)[1].strip()
    row = db.get_connection().execute(
        "SELECT users.id, users.username FROM sessions JOIN users ON users.id = sessions.user_id "
        "WHERE sessions.token = ?",
        (token,),
    ).fetchone()
    if not row:
        raise HTTPException(401, "Session expired or invalid. Please log in again.")
    return {"id": row["id"], "username": row["username"]}


@router.post("/signup", status_code=201)
def signup(credentials: Credentials):
    username = credentials.username.strip()
    if not username or not credentials.password:
        raise HTTPException(400, "Please enter a username and password.")
    if len(credentials.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters.")

    conn = db.get_connection()
    if conn.execute("SELECT 1 FROM users WHERE username = ?", (username,)).fetchone():
        raise HTTPException(409, "Username already taken.")

    user_id = uuid.uuid4().hex
    salt = secrets.token_hex(16)
    conn.execute(
        "INSERT INTO users (id, username, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)",
        (user_id, username, _hash_password(credentials.password, salt), salt, time.time()),
    )
    conn.commit()
    return {"token": _create_session(user_id), "user_id": user_id, "username": username}


@router.post("/login")
def login(credentials: Credentials):
    conn = db.get_connection()
    row = conn.execute(
        "SELECT id, username, password_hash, salt FROM users WHERE username = ?", (credentials.username.strip(),)
    ).fetchone()
    if not row or _hash_password(credentials.password, row["salt"]) != row["password_hash"]:
        raise HTTPException(401, "Invalid username or password.")
    return {"token": _create_session(row["id"]), "user_id": row["id"], "username": row["username"]}


@router.post("/logout", status_code=204)
def logout(authorization: str = Header(None)):
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        db.get_connection().execute("DELETE FROM sessions WHERE token = ?", (token,))
        db.get_connection().commit()


@router.get("/me")
def me(user=Depends(require_user)):
    return {"user_id": user["id"], "username": user["username"]}
