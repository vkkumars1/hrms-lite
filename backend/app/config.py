from pydantic_settings import BaseSettings, SettingsConfigDict


# All settings come from environment variables or a local .env file.
# If DATABASE_URL is missing we use a local SQLite file, so the app
# runs on any laptop with zero setup.
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./hrms.db"
    # Comma separated list of allowed frontend origins for CORS
    cors_origins: str = "*"

    # Some hosts still hand out "postgres://" urls, SQLAlchemy wants "postgresql://"
    @property
    def db_url(self) -> str:
        if self.database_url.startswith("postgres://"):
            return self.database_url.replace("postgres://", "postgresql://", 1)
        return self.database_url


settings = Settings()
