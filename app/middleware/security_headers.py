"""
Security headers middleware.
Registered as an after_request hook in the app factory.

Headers added:
  - X-Content-Type-Options          (V5 partial — MIME sniffing)
  - X-Frame-Options                 (clickjacking)
  - X-XSS-Protection                (legacy XSS filter)
  - Referrer-Policy                 (referrer leakage)
  - Strict-Transport-Security       (HSTS — production only)
  - Content-Security-Policy         (V5 FIX — XSS / injection)
  - Permissions-Policy              (V6 FIX — browser feature access)
  - X-Permitted-Cross-Domain-Policies (V16 FIX — Flash/PDF cross-domain)
  - Cache-Control                   (prevent sensitive data caching)
"""
from flask import Flask, Response


# ── CSP policy ────────────────────────────────────────────────────────────────
# Tightened for this app:
#   - Scripts only from self + CDNs used (Font Awesome, Socket.IO CDN)
#   - Styles from self + Font Awesome CDN
#   - No inline scripts (use nonces in templates if needed)
#   - No eval()
_CSP = (
    "default-src 'self'; "
    "script-src 'self' https://cdnjs.cloudflare.com https://cdn.socket.io; "
    "style-src 'self' https://cdnjs.cloudflare.com https://fonts.googleapis.com 'unsafe-inline'; "
    "font-src 'self' https://cdnjs.cloudflare.com https://fonts.gstatic.com; "
    "img-src 'self' data: blob: https://images.unsplash.com https://res.cloudinary.com; "
    "connect-src 'self' ws: wss:; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "form-action 'self';"
)

_PERMISSIONS = (
    "camera=(), "
    "microphone=(), "
    "geolocation=(self), "
    "payment=(self)"
)


def add_security_headers(app: Flask) -> None:
    """Attach security headers to every response."""

    @app.after_request
    def _headers(response: Response) -> Response:
        from app.config import config

        # ── Always-on headers ─────────────────────────────────────────
        response.headers["X-Content-Type-Options"]           = "nosniff"
        response.headers["X-Frame-Options"]                  = "DENY"
        response.headers["X-XSS-Protection"]                 = "1; mode=block"
        response.headers["Referrer-Policy"]                  = "strict-origin-when-cross-origin"
        response.headers["X-Permitted-Cross-Domain-Policies"] = "none"   # V16 FIX
        response.headers["Content-Security-Policy"]          = _CSP       # V5 FIX
        response.headers["Permissions-Policy"]               = _PERMISSIONS  # V6 FIX

        # Prevent caching of API responses that may contain sensitive data
        if response.content_type and "application/json" in response.content_type:
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
            response.headers["Pragma"]        = "no-cache"

        # ── Production-only headers ───────────────────────────────────
        if config.is_production:
            response.headers["Strict-Transport-Security"] = (
                "max-age=31536000; includeSubDomains; preload"
            )

        return response
