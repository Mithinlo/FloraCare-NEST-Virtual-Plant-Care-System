"""
Routes package.
Each module registers a Flask Blueprint.
The app factory imports register_blueprints() from here.
"""
from flask import Flask

from .auth      import bp as auth_bp
from .nurseries import bp as nurseries_bp
from .plants    import bp as plants_bp
from .orders    import bp as orders_bp
from .users     import bp as users_bp
from .pages     import bp as pages_bp
from .uploads   import bp as uploads_bp
from .health    import bp as health_bp
from .caretaker import bp as caretaker_bp
from .wallet    import bp as wallet_bp
from .admin_api import bp as admin_api_bp


def register_blueprints(app: Flask) -> None:
    """Register every blueprint with the Flask app."""
    app.register_blueprint(health_bp)          # /health
    app.register_blueprint(pages_bp)           # HTML pages  (no prefix)
    app.register_blueprint(auth_bp)            # /api/login, /api/auth/…
    app.register_blueprint(nurseries_bp)       # /api/nurseries/…
    app.register_blueprint(plants_bp)          # /api/plants/…
    app.register_blueprint(orders_bp)          # /api/orders/…
    app.register_blueprint(users_bp)           # /api/user/…
    app.register_blueprint(uploads_bp)         # /api/upload  + /uploads/<file>
    app.register_blueprint(caretaker_bp)       # /api/caretaker/…
    app.register_blueprint(wallet_bp)          # /api/wallet/…
    app.register_blueprint(admin_api_bp)       # /api/admin/…
