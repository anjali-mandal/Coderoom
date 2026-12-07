from uuid import UUID

from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert

from app.db.models import Project, ProjectMember, User
from app.db.postgres import get_db, new_id


async def create_project(project_name: str, user_id: str) -> dict:
    async with get_db() as session:
        async with session.begin():
            row = Project(
                id=new_id(),
                owner_id=UUID(user_id),
                name=project_name.strip(),
                code="",
                review="",
            )
            session.add(row)
            await session.flush()
            session.add(ProjectMember(project_id=row.id, user_id=UUID(user_id)))
    return {"_id": str(row.id), "name": row.name, "code": row.code, "review": row.review}


async def get_all_projects(user_id: str) -> list[dict]:
    async with get_db() as session:
        rows = (
            await session.scalars(
                select(Project)
                .join(ProjectMember, ProjectMember.project_id == Project.id)
                .where(ProjectMember.user_id == UUID(user_id))
                .order_by(Project.created_at.desc())
            )
        ).all()
    return [
        {"_id": str(row.id), "name": row.name, "code": row.code, "review": row.review}
        for row in rows
    ]


async def add_project_member(project_id: str, owner_id: str, member_email: str) -> dict:
    try:
        project_uuid = UUID(project_id)
        owner_uuid = UUID(owner_id)
    except ValueError as exc:
        raise ValueError("Invalid project or user id") from exc

    email = member_email.strip().lower()
    if not email:
        raise ValueError("Member email is required")

    async with get_db() as session:
        async with session.begin():
            project = await session.scalar(
                select(Project.id).where(
                    Project.id == project_uuid,
                    Project.owner_id == owner_uuid,
                )
            )
            if not project:
                raise ValueError("Only the project owner can add members")

            member = await session.scalar(select(User).where(User.email == email))
            if not member:
                raise ValueError("No account found for this email")
            if member.id == owner_uuid:
                raise ValueError("You already own this project")

            add_member = (
                insert(ProjectMember)
                .values(project_id=project_uuid, user_id=member.id)
                .on_conflict_do_nothing(
                    index_elements=["project_id", "user_id"]
                )
            )
            await session.execute(add_member)
            result = {"id": str(member.id), "name": member.name, "email": member.email}
    return result


async def delete_project(project_id: str, owner_id: str) -> None:
    try:
        project_uuid = UUID(project_id)
        owner_uuid = UUID(owner_id)
    except ValueError as exc:
        raise ValueError("Invalid project or user id") from exc

    async with get_db() as session:
        async with session.begin():
            deleted = await session.scalar(
                delete(Project)
                .where(Project.id == project_uuid, Project.owner_id == owner_uuid)
                .returning(Project.id)
            )
    if not deleted:
        raise ValueError("Only the project owner can delete this project")


async def update_project_code(project_id: str, code: str) -> None:
    async with get_db() as session:
        async with session.begin():
            await session.execute(
                update(Project).where(Project.id == UUID(project_id)).values(code=code)
            )
