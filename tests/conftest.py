import pytest
from app import create_app

# Mocking the mongo client for tests
import mongomock

@pytest.fixture(autouse=True)
def mock_db(monkeypatch, request):
    if "e2e" in str(request.node.path):
        yield None
        return
    """
    Mock MongoDB database.
    Replaces the global PyMongo db object with a mongomock client for unit tests.
    """
    mock_client = mongomock.MongoClient()
    mock_db = mock_client.plant_care_test_db
    
    # We patch the db object globally
    monkeypatch.setattr('app.db.db_manager.db', mock_db)
    monkeypatch.setattr('app.db.db_manager._ready', True)
    monkeypatch.setattr('app.db.db_manager.connect', lambda: True)
    monkeypatch.setattr('app.db.db_manager.init_collections', lambda: True)
    
    # Patch get_collection directly to bypass any _ready checks or logic that might fail
    def mock_get_collection(name):
        return mock_db[name]
    
    monkeypatch.setattr('app.db.db_manager.get_collection', mock_get_collection)
    
    # Provide the mock_db to the test functions if they need it
    yield mock_db
    
    # Clear DB after test
    mock_client.drop_database('plant_care_test_db')

@pytest.fixture
def app_fixture():
    app = create_app()
    app.config.update({
        "TESTING": True,
        "WTF_CSRF_ENABLED": False,  # Disable CSRF for unit tests
        "SECRET_KEY": "test_secret",
        "MONGODB_URI": "mongodb://localhost:27017/",
        "DB_NAME": "plant_care_test_db"
    })
    yield app

@pytest.fixture
def client(app_fixture):
    return app_fixture.test_client()

@pytest.fixture
def runner(app_fixture):
    return app_fixture.test_cli_runner()

# E2E Server fixture for playwright
import threading
from werkzeug.serving import make_server

class ServerThread(threading.Thread):
    def __init__(self, app):
        threading.Thread.__init__(self)
        self.server = make_server('127.0.0.1', 5001, app)
        self.ctx = app.app_context()
        self.ctx.push()

    def run(self):
        self.server.serve_forever()

    def shutdown(self):
        self.server.shutdown()

@pytest.fixture(scope="session")
def e2e_app():
    # Similar to app_fixture but persistent for E2E tests session
    app = create_app()
    app.config.update({
        "TESTING": True,
        "WTF_CSRF_ENABLED": False,  # Disable CSRF for easier E2E testing
        "SECRET_KEY": "e2e_secret",
        "MONGODB_URI": "mongodb://localhost:27017/",
        "DB_NAME": "plant_care_e2e_test_db"
    })
    return app

@pytest.fixture(scope="session")
def test_server(e2e_app):
    """
    Spins up a live test server on port 5001 for Playwright E2E tests.
    It uses a real local MongoDB (plant_care_e2e_test_db).
    Only used when E2E tests are explicitly collected — NOT autouse,
    so unit test runs in CI are unaffected.
    """
    from app.security import SecurityManager
    try:
        with e2e_app.app_context():
            from app.db import db_manager
            # Seed test users
            users_col = db_manager.get_collection('users')
            users_col.delete_many({})
            test_users = [
                {"email": "admin@example.com", "password": SecurityManager.hash_password("admin123"), "role": "admin", "name": "Admin"},
                {"email": "testcustomer@example.com", "password": SecurityManager.hash_password("password"), "role": "customer", "name": "Customer"},
                {"email": "testcaretaker@example.com", "password": SecurityManager.hash_password("password"), "role": "caretaker", "name": "Caretaker"},
                {"email": "testowner@example.com", "password": SecurityManager.hash_password("password"), "role": "owner", "name": "Owner"}
            ]
            users_col.insert_many(test_users)
    except Exception:
        # Real MongoDB unavailable (e.g. CI environment); E2E tests will be skipped.
        yield
        return

    server = ServerThread(e2e_app)
    server.start()

    import time
    time.sleep(1)  # wait for server to start

    yield

    server.shutdown()
    server.join()
