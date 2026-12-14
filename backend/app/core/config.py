import os
from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_database_url() -> str:
    if os.getenv("VERCEL") == "1":
        return "sqlite:////tmp/voltmind.db"
    return "sqlite:///./voltmind.db"


class Settings(BaseSettings):
    APP_NAME: str = "VoltMind AI"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    DATABASE_URL: str = _default_database_url()
    SECRET_KEY: str = "dev-only-change-this-in-production-voltmind-jwt-secret-key-2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    CORS_ORIGINS: str = (
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,"
        "https://voltmind-ai-atharvas-projects-7d9fd7cc.vercel.app,"
        "https://frontend-three-eta-91.vercel.app,"
        "https://frontend-atharvas-projects-7d9fd7cc.vercel.app"
    )

    OPENROUTESERVICE_API_KEY: str = ""
    ROUTING_PROVIDER: str = "fallback"

    REC_WEIGHT_AVAILABILITY: float = 0.25
    REC_WEIGHT_DISTANCE: float = 0.25
    REC_WEIGHT_PRICE: float = 0.15
    REC_WEIGHT_SPEED: float = 0.20
    REC_WEIGHT_COMPATIBILITY: float = 0.15

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
