
from pathlib import Path

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from .config import settings, ROOT_DIR


database_url = settings.database_url

# Convert Railway PostgreSQL URLs to SQLAlchemy's asyncpg driver.
if database_url.startswith("postgres://"):
    database_url = database_url.replace(
        "postgres://", "postgresql+asyncpg://", 1
    )
elif database_url.startswith("postgresql://"):
    database_url = database_url.replace(
        "postgresql://", "postgresql+asyncpg://", 1
    )

# Preserve the existing local SQLite configuration.
if database_url.startswith("sqlite"):
    (ROOT_DIR / "data").mkdir(parents=True, exist_ok=True)

    if database_url == "sqlite+aiosqlite:///./data/echo.db":
        database_url = (
            f"sqlite+aiosqlite:///{(ROOT_DIR / 'data' / 'echo.db').as_posix()}"
        )

engine = create_async_engine(
    database_url,
    echo=False,
    pool_pre_ping=True,
)

SessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with SessionLocal() as session:
        yield session


async def init_db():
    from . import models  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
