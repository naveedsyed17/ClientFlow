import os
import tempfile
import pytest

# Configure isolated test DB before importing app modules
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()

os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["SEED_DEMO_DATA"] = "false"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-clientflow-32bytes"

from fastapi.testclient import TestClient  # noqa: E402
from app.database.base import Base  # noqa: E402
from app.database.session import engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def setup_test_database():
    Base.metadata.create_all(bind=engine)
    yield
    engine.dispose()
    if os.path.exists(_tmp_db.name):
        os.unlink(_tmp_db.name)


@pytest.fixture()
def client():
    with TestClient(app) as tc:
        yield tc
