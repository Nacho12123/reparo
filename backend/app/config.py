from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuración leída desde variables de entorno (o un archivo .env)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Reparo API"
    database_url: str = "sqlite:///./reparo.db"
    secret_key: str = "cambia-esta-clave-en-produccion-usa-una-larga-y-aleatoria"
    access_token_minutes: int = 60 * 8
    cors_origins: str = "http://localhost:5173"
    upload_dir: str = "uploads"
    max_upload_mb: int = 5
    seed_demo_data: bool = True

    # Clasificación con IA (opcional). Cualquier API compatible con OpenAI
    # Chat Completions sirve: OpenAI, DeepSeek, Groq, etc.
    ai_api_key: str | None = None
    ai_base_url: str = "https://api.deepseek.com"
    ai_model: str = "deepseek-chat"
    ai_timeout_seconds: float = 10.0

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
