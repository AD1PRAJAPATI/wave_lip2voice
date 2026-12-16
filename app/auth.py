"""Login with Amazon Cognito.

The app signs people up and in with Cognito directly. Every request then carries the Cognito
access token as `Authorization: Bearer <token>`, and this module checks it against the user pool's
public keys. Passwords never reach this server.
"""

import time

import jwt
from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from . import config, db

router = APIRouter(tags=["auth"])

_jwks_client = None


def _issuer():
    return f"https://cognito-idp.{config.COGNITO_REGION}.amazonaws.com/{config.COGNITO_USER_POOL_ID}"


def _signing_key(token):
    global _jwks_client
    if _jwks_client is None:
        _jwks_client = jwt.PyJWKClient(f"{_issuer()}/.well-known/jwks.json", cache_keys=True)
    return _jwks_client.get_signing_key_from_jwt(token).key


def verify_token(token):
    """Returns the token's claims if it is a valid, unexpired Cognito access token for this app."""
    if not config.COGNITO_USER_POOL_ID or not config.COGNITO_APP_CLIENT_ID:
        raise HTTPException(500, "Login is not configured on the server (COGNITO_USER_POOL_ID / COGNITO_APP_CLIENT_ID).")
    try:
        claims = jwt.decode(
            token,
            _signing_key(token),
            algorithms=["RS256"],
            issuer=_issuer(),
            options={"require": ["exp", "iss", "sub"], "verify_aud": False},
        )
    except jwt.PyJWTError:
        raise HTTPException(401, "Session expired or invalid. Please log in again.")
    # Access tokens carry the app client in "client_id" rather than "aud".
    if claims.get("token_use") != "access" or claims.get("client_id") != config.COGNITO_APP_CLIENT_ID:
        raise HTTPException(401, "Session expired or invalid. Please log in again.")
    return claims


def _ensure_user(user_id, username):
    """Adds the Cognito user to the users table the first time they call the API."""
    with db.get_engine().begin() as conn:
        exists = conn.execute(select(db.users.c.user_id).where(db.users.c.user_id == user_id)).first()
        if exists:
            return
        try:
            conn.execute(db.users.insert().values(user_id=user_id, username=username))
        except IntegrityError:
            pass  # another request added them at the same moment


_known_users = {}


def require_user(authorization: str = Header(None)):
    """Dependency other routes use to require a logged-in user. Returns {id, username}."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Missing or invalid Authorization header.")
    claims = verify_token(authorization.split(" ", 1)[1].strip())
    user_id = claims["sub"]
    username = claims.get("username", user_id)
    # Skip the database check for users already seen in the last hour.
    if _known_users.get(user_id, 0) < time.time() - 3600:
        _ensure_user(user_id, username)
        _known_users[user_id] = time.time()
    return {"id": user_id, "username": username}


@router.get("/me")
def me(user=Depends(require_user)):
    return {"user_id": user["id"], "username": user["username"]}
