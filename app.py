#!/usr/bin/env python3
"""
Entry point — FloraNest Care (Development Only)
All application logic lives in the app/ package.
This file creates the app instance and starts the development server.
Production deployments should use gunicorn with `app:create_app()`.
"""
import logging

from dotenv import load_dotenv

load_dotenv()

from app import create_app, get_socketio
from app.config import config

logger = logging.getLogger(__name__)

# ── Create the WSGI application ───────────────────────────────────────
# Gunicorn / uWSGI import this module and use the `app` variable.
app = create_app()


# ── Development server ────────────────────────────────────────────────
if __name__ == "__main__":
    port  = config.port
    debug = config.debug

    logger.info("Starting FloraNest Care on port %d", port)
    logger.info("Environment : %s", config.flask_env)
    logger.info("Debug mode  : %s", debug)

    socketio = get_socketio()
    if socketio:
        socketio.run(app, host="0.0.0.0", port=port, debug=debug, allow_unsafe_werkzeug=True)
    else:
        app.run(host="0.0.0.0", port=port, debug=debug)
