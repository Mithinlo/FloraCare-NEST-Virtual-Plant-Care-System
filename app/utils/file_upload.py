"""
Secure file upload helper.
Validates, sanitises the filename, and saves to the uploads/ folder.
"""
import os
from datetime import datetime

from werkzeug.utils import secure_filename

from app.validators import RequestValidator


import cloudinary.uploader

def handle_upload(file, upload_dir: str = "uploads") -> tuple:
    """
    Validate and save an uploaded file.
    Returns (filename_or_url, None) on success or (None, error_message) on failure.
    """
    ok, err = RequestValidator.file_upload(file)
    if not ok:
        return None, err

    # If Cloudinary is configured, use it
    if not os.getenv("CLOUDINARY_URL"):
        return None, "Cloudinary is not configured. Local uploads are disabled."

    try:
        # Extract folder name from upload_dir (e.g. "uploads/screenshots" -> "screenshots")
        cloud_folder = "plant_care_app"
        if "uploads" in upload_dir:
            sub = upload_dir.replace("uploads", "").strip(os.sep).strip("/")
            if sub:
                cloud_folder = f"plant_care_app/{sub}"
        
        upload_result = cloudinary.uploader.upload(file, folder=cloud_folder)
        return upload_result["secure_url"], None
    except Exception as e:
        return None, f"Cloudinary upload failed: {str(e)}"
