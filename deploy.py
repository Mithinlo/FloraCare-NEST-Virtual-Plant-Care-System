#!/usr/bin/env python3
"""
Deployment helper — FloraNest Care

Usage:
    python deploy.py validate          # check env vars and DB connection
    python deploy.py docker            # build and start Docker stack
    python deploy.py docker --down     # stop Docker stack
    python deploy.py render            # print Render deployment instructions
    python deploy.py railway           # print Railway deployment instructions
    python deploy.py vps               # print VPS deployment instructions
"""
import argparse
import os
import subprocess
import sys
from pathlib import Path

# Load .env automatically so `python deploy.py validate` works locally
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass  # dotenv not installed — env vars must be set externally

ROOT = Path(__file__).parent

# ── Required environment variables ────────────────────────────────────────────
REQUIRED_VARS = ["SECRET_KEY", "MONGODB_URI", "DATABASE_NAME"]
RECOMMENDED_VARS = [
    "ALLOWED_ORIGINS", "STRIPE_SECRET_KEY", "STRIPE_PUBLISHABLE_KEY",
    "HEALTH_TOKEN", "RATE_LIMIT_STORAGE_URI",
]


# ─────────────────────────────────────────────────────────────────────────────
# Validation
# ─────────────────────────────────────────────────────────────────────────────

def validate_env() -> bool:
    """Check required and recommended environment variables."""
    print("Checking environment variables …")
    ok = True

    for var in REQUIRED_VARS:
        val = os.getenv(var)
        if not val:
            print(f"  MISSING (required)  {var}")
            ok = False
        elif var == "SECRET_KEY" and len(val) < 32:
            print(f"  WEAK   (required)   {var}  — must be >= 32 chars")
            ok = False
        else:
            print(f"  OK                  {var}")

    for var in RECOMMENDED_VARS:
        val = os.getenv(var)
        if not val:
            print(f"  MISSING (optional)  {var}")
        else:
            print(f"  OK                  {var}")

    if os.getenv("FLASK_DEBUG", "False").lower() == "true":
        print("  WARNING  FLASK_DEBUG=True — must be False in production")
        ok = False

    return ok


def validate_db() -> bool:
    """Test MongoDB connectivity."""
    print("Testing database connection …")
    try:
        sys.path.insert(0, str(ROOT))
        from app.db import db_manager
        if db_manager.connect():
            print("  OK  MongoDB connected")
            db_manager.close()
            return True
        print("  FAIL  MongoDB connection failed")
        return False
    except Exception as exc:
        print(f"  FAIL  {exc}")
        return False


def validate_python() -> bool:
    """Check Python version."""
    major, minor = sys.version_info[:2]
    if (major, minor) < (3, 11):
        print(f"  FAIL  Python 3.11+ required (found {major}.{minor})")
        return False
    print(f"  OK  Python {major}.{minor}")
    return True


# ─────────────────────────────────────────────────────────────────────────────
# Docker
# ─────────────────────────────────────────────────────────────────────────────

def deploy_docker(down: bool = False) -> bool:
    """Build and start (or stop) the Docker Compose stack."""
    if not _cmd_exists("docker"):
        print("ERROR  docker not found — install Docker Desktop")
        return False

    if down:
        print("Stopping Docker stack …")
        return _run(["docker", "compose", "down", "--remove-orphans"])

    # Check .env exists
    if not (ROOT / ".env").exists():
        print("ERROR  .env file not found")
        print("       cp .env.template .env  then fill in your values")
        return False

    print("Building Docker image …")
    if not _run(["docker", "compose", "build", "--no-cache"]):
        return False

    print("Starting services …")
    if not _run(["docker", "compose", "up", "-d"]):
        return False

    print()
    print("Stack is running:")
    print("  App    →  http://localhost:5000")
    print("  Nginx  →  http://localhost:80")
    print()
    print("Useful commands:")
    print("  docker compose logs -f web     # follow app logs")
    print("  docker compose logs -f nginx   # follow nginx logs")
    print("  python deploy.py docker --down # stop everything")
    return True


# ─────────────────────────────────────────────────────────────────────────────
# Platform instructions
# ─────────────────────────────────────────────────────────────────────────────

def instructions_render():
    print("""
Render Deployment
─────────────────
1. Push your code to GitHub / GitLab.

2. In the Render dashboard:
   New → Blueprint → connect your repo.
   Render will detect render.yaml automatically.

3. Set secret environment variables in the Render dashboard:
     SECRET_KEY          (64-char hex: python -c "import secrets; print(secrets.token_hex(32))")
     MONGODB_URI         (MongoDB Atlas connection string)
     STRIPE_SECRET_KEY
     STRIPE_PUBLISHABLE_KEY
     STRIPE_WEBHOOK_SECRET
     HEALTH_TOKEN        (random token for /health endpoint)

4. Click "Apply" — Render builds and deploys automatically.

5. Verify:
     curl https://your-app.onrender.com/health

Docs: https://render.com/docs/blueprint-spec
""")


def instructions_railway():
    print("""
Railway Deployment
──────────────────
1. Install Railway CLI:
     npm install -g @railway/cli

2. Login and initialise:
     railway login
     railway init

3. Set secret variables:
     railway variables set SECRET_KEY=$(python -c "import secrets; print(secrets.token_hex(32))")
     railway variables set MONGODB_URI="mongodb+srv://..."
     railway variables set STRIPE_SECRET_KEY="sk_live_..."
     railway variables set STRIPE_PUBLISHABLE_KEY="pk_live_..."
     railway variables set STRIPE_WEBHOOK_SECRET="whsec_..."
     railway variables set HEALTH_TOKEN=$(python -c "import secrets; print(secrets.token_hex(16))")
     railway variables set FLASK_ENV=production
     railway variables set FLASK_DEBUG=False
     railway variables set DATABASE_NAME=plant_care_db

4. Deploy:
     railway up

5. Verify:
     railway open
     curl $(railway domain)/health

Docs: https://docs.railway.app
""")


def instructions_vps():
    print("""
VPS Deployment (Ubuntu 22.04)
──────────────────────────────
1. Install Docker and Docker Compose:
     curl -fsSL https://get.docker.com | sh
     sudo usermod -aG docker $USER
     newgrp docker

2. Clone your repository:
     git clone https://github.com/your/repo.git
     cd repo

3. Configure environment:
     cp .env.template .env
     nano .env          # fill in all required values

4. Obtain SSL certificates (Let's Encrypt):
     sudo apt install certbot
     sudo certbot certonly --standalone -d yourdomain.com
     sudo cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem docker/ssl/
     sudo cp /etc/letsencrypt/live/yourdomain.com/privkey.pem   docker/ssl/

5. Update nginx config:
     nano docker/nginx-ssl.conf   # replace YOUR_DOMAIN

6. Start the stack:
     docker compose up -d

7. Verify:
     curl http://localhost/health
     curl https://yourdomain.com/health

8. Set up auto-renewal:
     echo "0 12 * * * certbot renew --quiet && docker compose restart nginx" | crontab -

Useful commands:
     docker compose logs -f          # all logs
     docker compose restart web      # restart app only
     docker compose pull && docker compose up -d  # update to latest image
""")


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _run(cmd: list) -> bool:
    try:
        subprocess.run(cmd, check=True, cwd=ROOT)
        return True
    except subprocess.CalledProcessError as exc:
        print(f"Command failed: {exc}")
        return False


def _cmd_exists(name: str) -> bool:
    import shutil
    return shutil.which(name) is not None


# ─────────────────────────────────────────────────────────────────────────────
# CLI
# ─────────────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(
        description="FloraNest Care — deployment helper",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("validate", help="Validate environment and DB connection")

    docker_p = sub.add_parser("docker", help="Build and start Docker stack")
    docker_p.add_argument("--down", action="store_true", help="Stop the stack")

    sub.add_parser("render",  help="Print Render deployment instructions")
    sub.add_parser("railway", help="Print Railway deployment instructions")
    sub.add_parser("vps",     help="Print VPS deployment instructions")

    args = parser.parse_args()

    if args.command == "validate":
        ok = validate_python() and validate_env() and validate_db()
        sys.exit(0 if ok else 1)

    elif args.command == "docker":
        ok = deploy_docker(down=args.down)
        sys.exit(0 if ok else 1)

    elif args.command == "render":
        instructions_render()

    elif args.command == "railway":
        instructions_railway()

    elif args.command == "vps":
        instructions_vps()


if __name__ == "__main__":
    main()
