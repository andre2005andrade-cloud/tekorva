"""Admin authentication: bcrypt + JWT (httpOnly cookie, Bearer fallback) + brute-force lockout."""
import os
from datetime import datetime, timezone, timedelta

import bcrypt
import jwt
from bson import ObjectId
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field

JWT_ALGORITHM = "HS256"
ACCESS_MINUTES = 8 * 60
MAX_ATTEMPTS = 5
LOCKOUT_MINUTES = 15


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "type": "access",
               "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_MINUTES)}
    return jwt.encode(payload, os.environ["JWT_SECRET"], algorithm=JWT_ALGORITHM)


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class ChangePasswordInput(BaseModel):
    current_password: str
    new_password: str = Field(min_length=10, max_length=128)


def build_auth(db):
    router = APIRouter(prefix="/api/auth")

    async def get_current_admin(request: Request) -> dict:
        token = request.cookies.get("access_token")
        if not token:
            header = request.headers.get("Authorization", "")
            if header.startswith("Bearer "):
                token = header[7:]
        if not token:
            raise HTTPException(status_code=401, detail="Not authenticated")
        try:
            payload = jwt.decode(token, os.environ["JWT_SECRET"], algorithms=[JWT_ALGORITHM])
        except jwt.ExpiredSignatureError:
            raise HTTPException(status_code=401, detail="Token expired")
        except jwt.InvalidTokenError:
            raise HTTPException(status_code=401, detail="Invalid token")
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])}, {"password_hash": 0})
        if not user or user.get("role") != "admin":
            raise HTTPException(status_code=401, detail="User not found")
        return {"id": str(user["_id"]), "email": user["email"], "name": user.get("name", ""), "role": user["role"]}

    @router.post("/login")
    async def login(payload: LoginInput, request: Request, response: Response):
        email = payload.email.lower()
        ip = client_ip(request)
        identifier = f"{ip}:{email}"
        now = datetime.now(timezone.utc)
        attempt = await db.login_attempts.find_one({"identifier": identifier})
        if attempt and attempt.get("locked_until") and datetime.fromisoformat(attempt["locked_until"]) > now:
            raise HTTPException(status_code=429, detail="Demasiadas tentativas. Tente novamente dentro de 15 minutos.")

        user = await db.users.find_one({"email": email})
        if not user or not verify_password(payload.password, user["password_hash"]):
            count = (attempt or {}).get("count", 0) + 1
            update = {"identifier": identifier, "count": count}
            if count >= MAX_ATTEMPTS:
                update = {"identifier": identifier, "count": 0,
                          "locked_until": (now + timedelta(minutes=LOCKOUT_MINUTES)).isoformat()}
            await db.login_attempts.update_one({"identifier": identifier}, {"$set": update}, upsert=True)
            raise HTTPException(status_code=401, detail="Email ou palavra-passe incorretos.")

        await db.login_attempts.delete_one({"identifier": identifier})
        token = create_access_token(str(user["_id"]), email)
        response.set_cookie("access_token", token, httponly=True, secure=True, samesite="none",
                            max_age=ACCESS_MINUTES * 60, path="/")
        return {"id": str(user["_id"]), "email": email, "name": user.get("name", ""), "role": user["role"]}

    @router.post("/logout")
    async def logout(response: Response):
        response.delete_cookie("access_token", path="/")
        return {"status": "ok"}

    @router.get("/me")
    async def me(request: Request):
        return await get_current_admin(request)

    @router.post("/change-password")
    async def change_password(payload: ChangePasswordInput, request: Request):
        admin = await get_current_admin(request)
        user = await db.users.find_one({"_id": ObjectId(admin["id"])})
        if not verify_password(payload.current_password, user["password_hash"]):
            raise HTTPException(status_code=400, detail="A palavra-passe atual está incorreta.")
        new = payload.new_password
        if not (any(c.isalpha() for c in new) and any(c.isdigit() for c in new)):
            raise HTTPException(status_code=400, detail="A nova palavra-passe deve ter letras e números.")
        if new == payload.current_password:
            raise HTTPException(status_code=400, detail="A nova palavra-passe deve ser diferente da atual.")
        await db.users.update_one({"_id": user["_id"]}, {"$set": {
            "password_hash": hash_password(new),
            "password_changed_at": datetime.now(timezone.utc).isoformat(),
        }})
        return {"status": "ok"}

    async def seed_admin():
        email = os.environ["ADMIN_EMAIL"].lower()
        if await db.users.find_one({"email": email}) is None:
            await db.users.insert_one({"email": email, "password_hash": hash_password(os.environ["ADMIN_PASSWORD"]),
                                       "name": "Admin", "role": "admin",
                                       "created_at": datetime.now(timezone.utc).isoformat()})

    return router, get_current_admin, seed_admin
