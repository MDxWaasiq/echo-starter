
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    deepgram_api_key: str = ""
    adaption_api_key: str = ""
    adaption_model: str = "qwen3.5-397b"

    # Cloud PostgreSQL is mandatory.
    database_url: str = ""

    # Supabase Storage
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "echo-documents"

    max_upload_mb: int = 25
    app_name: str = "ECHO API"


settings = Settings()
