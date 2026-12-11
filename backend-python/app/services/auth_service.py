from uuid import UUID

from sqlalchemy import select

from app.core.security import create_access_token, decode_token, hash_password, verify_password
from app.db.models import User
from app.db.postgres import get_db, new_id


async def register_user(name: str, email: str, password: str) -> dict:
    normalized_email = email.strip().lower()
    async with get_db() as session:
        async with session.begin():
            existing = await session.scalar(
                select(User.id).where(User.email == normalized_email)
            )
            if existing:
                raise ValueError("Email already registered")
            user_doc = User(
                id=new_id(),
                name=name.strip(),
                email=normalized_email,
                password=hash_password(password),
            )
            session.add(user_doc)
            await session.flush()

    user = {"id": str(user_doc.id), "name": user_doc.name, "email": user_doc.email}
    token = create_access_token({"userId": user["id"], "email": user["email"]})

    return {
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"]
        }
    }


async def login_user(email: str, password: str) -> dict:
    async with get_db() as session:
        user_doc = await session.scalar(
            select(User).where(User.email == email.strip().lower())
        )
    if not user_doc or not verify_password(password, user_doc.password):
        raise ValueError("Invalid email or password")

    user = {"id": str(user_doc.id), "name": user_doc.name, "email": user_doc.email}
    token = create_access_token({"userId": user["id"], "email": user["email"]})

    return {
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"]
        }
    }


def verify_token(token: str) -> dict:
    try:
        return decode_token(token)
    except Exception as exc:
        raise ValueError("Invalid or expired token") from exc


async def get_user_by_id(user_id: str) -> dict | None:
    async with get_db() as session:
        row = await session.get(User, UUID(user_id))
    if not row:
        return None
    return {"id": str(row.id), "name": row.name, "email": row.email}


async def update_user(user_id: str, name: str, email: str) -> dict:
    normalized_name = name.strip()
    normalized_email = email.strip().lower()
    if not normalized_name:
        raise ValueError("Name cannot be blank")

    user_uuid = UUID(user_id)
    async with get_db() as session:
        async with session.begin():
            user = await session.get(User, user_uuid)
            if not user:
                raise ValueError("User account no longer exists")

            existing_user_id = await session.scalar(
                select(User.id).where(
                    User.email == normalized_email,
                    User.id != user_uuid,
                )
            )
            if existing_user_id:
                raise ValueError("Email already registered")

            user.name = normalized_name
            user.email = normalized_email
            await session.flush()

    return {"id": str(user.id), "name": user.name, "email": user.email}


