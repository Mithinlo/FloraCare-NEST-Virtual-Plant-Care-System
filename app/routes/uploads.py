"""
Uploads Blueprint
POST /api/upload   — authenticated file upload
GET  /uploads/<f>  — serve uploaded files

V11 FIX: Path traversal prevention.
  - Route changed from <path:filename> to <string:filename> so slashes
    in the filename are rejected by Flask's routing layer.
  - safe_join() used inside send_from_directory as a second layer of defence.
  - Filename is validated against a strict allowlist pattern before serving.
"""
import logging
import os
import re

from flask import Blueprint, abort, request, send_from_directory
from werkzeug.security import safe_join

from app.middleware.auth import require_auth, require_csrf
from app.utils.file_upload import handle_upload
from app.utils.response import APIResponse

logger = logging.getLogger(__name__)

bp = Blueprint("uploads", __name__)

import os
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")

# Only serve files whose names match this pattern (alphanumeric, dash, underscore, dot)
_SAFE_FILENAME_RE = re.compile(r'^[a-zA-Z0-9_\-]+\.[a-zA-Z0-9]{1,10}$')


@bp.route("/api/upload", methods=["POST"])
@require_auth()
@require_csrf()
def upload_file():
    if "file" not in request.files:
        return APIResponse.error("No file provided", 400)

    url, err = handle_upload(request.files["file"], UPLOAD_DIR)
    if err:
        return APIResponse.error(err, 400)

    return APIResponse.success("File uploaded", {
        "url": url,
    })

@bp.route("/uploads/<string:filename>", methods=["GET"])
def serve_file(filename: str):
    if not _SAFE_FILENAME_RE.match(filename):
        abort(404)
    return send_from_directory(UPLOAD_DIR, filename)

@bp.route("/uploads/<string:folder>/<string:filename>", methods=["GET"])
def serve_folder_file(folder: str, filename: str):
    if folder not in _ALLOWED_FOLDERS:
        abort(404)
    if not _SAFE_FILENAME_RE.match(filename):
        abort(404)
    sub_dir = os.path.join(UPLOAD_DIR, folder)
    return send_from_directory(sub_dir, filename)

# ── POST /api/upload/image  (sub-folder aware) ────────────────────────

_ALLOWED_FOLDERS = {"nurseries", "plants", "logos", "covers", "gallery", "images", "screenshots"}

@bp.route("/api/upload/image", methods=["POST"])
@require_auth()
@require_csrf()
def upload_image():
    """
    Upload an image to a named sub-folder under uploads/.
    Form fields:
      file   — the image file
      folder — one of: nurseries | plants | logos | covers | gallery | images
    Returns { url: "/uploads/<folder>/<filename>" }
    """
    if "file" not in request.files:
        return APIResponse.error("No file provided", 400)

    raw_folder = request.form.get("folder", "images")
    if raw_folder not in _ALLOWED_FOLDERS:
        raw_folder = "images"

    sub_dir = os.path.join(UPLOAD_DIR, raw_folder)
    os.makedirs(sub_dir, exist_ok=True)

    url, err = handle_upload(request.files["file"], sub_dir)
    if err:
        return APIResponse.error(err, 400)

    return APIResponse.success("Image uploaded", {"url": url}, 201)




