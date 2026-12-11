"""Local SQLAlchemy/SQLite connection. Production Lambda use is deliberately rejected."""
import os
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import declarative_base, sessionmaker

# Configurable database path via environment variables
DEFAULT_DB_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DB_PATH = os.getenv("DATABASE_PATH", os.path.join(DEFAULT_DB_DIR, "cloudtwin.db"))

# Ensure target database directory exists
db_dir = os.path.dirname(os.path.abspath(DB_PATH))
if db_dir and not os.path.exists(db_dir):
    os.makedirs(db_dir, exist_ok=True)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DB_PATH}")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """Dependency for obtaining a database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db(target_engine=engine):
    """Initialize local tables and safely add owner isolation to existing SQLite data."""
    Base.metadata.create_all(bind=target_engine)
    if target_engine.dialect.name != "sqlite":
        return
    inspector = inspect(target_engine)
    with target_engine.begin() as connection:
        for table_name in Base.metadata.tables:
            if table_name not in inspector.get_table_names():
                continue
            columns = {column["name"] for column in inspector.get_columns(table_name)}
            if "owner_sub" not in columns:
                connection.exec_driver_sql(f'ALTER TABLE "{table_name}" ADD COLUMN owner_sub VARCHAR(128)')
            index_name = f"ix_{table_name}_owner_sub"
            connection.exec_driver_sql(
                f'CREATE INDEX IF NOT EXISTS "{index_name}" ON "{table_name}" (owner_sub)'
            )
