"""
HTML page routes.
Serves Jinja2 templates. Dashboard routes are protected by require_auth.
"""
from flask import Blueprint, redirect, render_template, session

from app.middleware.auth import require_auth

bp = Blueprint("pages", __name__)


# ── Public pages ──────────────────────────────────────────────────────

@bp.route("/")
def index():
    return render_template("index.html")


@bp.route("/login")
def login_page():
    if "user_id" in session:
        return _dashboard_redirect()
    return render_template("login.html")


@bp.route("/register")
def register_page():
    if "user_id" in session:
        return _dashboard_redirect()
    return render_template("register.html")


@bp.route("/plants")
def plants_page():
    return render_template("plants.html")


@bp.route("/nurseries")
def nurseries_page():
    return render_template("nurseries.html")


@bp.route("/nurseries/<nursery_id>")
def nursery_detail_page(nursery_id: str):
    return render_template("nursery_detail.html", nursery_id=nursery_id)


@bp.route("/plants/<plant_id>")
def plant_detail_page(plant_id: str):
    return render_template("plant_detail.html", plant_id=plant_id)


@bp.route("/payment")
@require_auth("customer")
def payment_page():
    return render_template("payment.html")


# ── Dashboard pages (auth-gated) ──────────────────────────────────────

@bp.route("/dashboard")
@require_auth()
def dashboard():
    return _dashboard_redirect()


@bp.route("/customer/dashboard")
@require_auth("customer")
def customer_dashboard():
    return render_template("customer_dashboard.html")


@bp.route("/owner/dashboard")
@require_auth("owner")
def owner_dashboard():
    return render_template("owner_dashboard.html")


@bp.route("/admin/dashboard")
@require_auth("admin")
def admin_dashboard():
    return render_template("admin_dashboard.html")


@bp.route("/caretaker/dashboard")
@require_auth("caretaker")
def caretaker_dashboard():
    return render_template("caretaker_dashboard.html")


# ── Helper ────────────────────────────────────────────────────────────

def _dashboard_redirect():
    role = session.get("role", "")
    destinations = {
        "admin":     "/admin/dashboard",
        "owner":     "/owner/dashboard",
        "customer":  "/customer/dashboard",
        "caretaker": "/caretaker/dashboard",
    }
    return redirect(destinations.get(role, "/"))
