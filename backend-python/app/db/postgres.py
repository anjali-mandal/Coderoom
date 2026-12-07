from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.dialects.postgresql import insert

from app.core.config import settings
from app.db.models import Base, Project, ProjectMember


_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


async def connect_to_postgres() -> AsyncEngine:
    global _engine, _session_factory
    if _engine is None:
        database_url = make_url(settings.DATABASE_URL)
        if database_url.drivername in ("postgres", "postgresql"):
            database_url = database_url.set(drivername="postgresql+asyncpg")

        _engine = create_async_engine(
            database_url,
            pool_size=10,
            max_overflow=0,
            pool_timeout=15,
            connect_args={"command_timeout": 15},
        )
        _session_factory = async_sessionmaker(_engine, expire_on_commit=False)

        async with _engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
            backfill_members = (
                insert(ProjectMember)
                .from_select(
                    ["project_id", "user_id"],
                    select(Project.id, Project.owner_id),
                )
                .on_conflict_do_nothing(
                    index_elements=["project_id", "user_id"]
                )
            )
            await connection.execute(backfill_members)
    return _engine


def get_db() -> AsyncSession:
    if _session_factory is None:
        raise RuntimeError("PostgreSQL is not connected")
    return _session_factory()


async def close_postgres() -> None:
    global _engine, _session_factory
    if _engine is not None:
        await _engine.dispose()
        _engine = None
        _session_factory = None


def new_id() -> UUID:
    return uuid4()
