"""
Caretaker Blueprint  —  /api/caretaker
Handles registration, profile, job postings, applications, assignments, and task delegation.
"""
import logging
from datetime import datetime
from flask import Blueprint, request, jsonify
from bson import ObjectId
from bson.errors import InvalidId

from app.middleware.auth import require_auth, require_csrf
from app.db import db_manager
from app.security import SecurityManager

logger = logging.getLogger(__name__)

bp = Blueprint("caretaker", __name__)

def _to_object_id(doc_id: str):
    try:
        return ObjectId(doc_id)
    except (InvalidId, TypeError):
        return None

# ── POST /api/register/caretaker (Guest Sign-up) ──────────────────────

@bp.route("/api/register/caretaker", methods=["POST"])
def register_caretaker():
    try:
        data = request.get_json()
        if not data:
            return jsonify({"success": False, "message": "Invalid JSON body"}), 400
            
        required = ["name", "email", "password", "phone", "address"]
        for field in required:
            if not data.get(field):
                return jsonify({"success": False, "message": f"{field} is required"}), 400

        db = db_manager.db
        
        # Check duplicate email
        email = data["email"].strip().lower()
        if db.users.find_one({"email": email}):
            return jsonify({"success": False, "message": "Email already registered"}), 409

        # Hash password and save user
        hashed = SecurityManager.hash_password(data["password"])
        user_doc = {
            "name": data["name"].strip(),
            "email": email,
            "password": hashed,
            "role": "caretaker",
            "phone": data["phone"].strip(),
            "address": data["address"].strip(),
            "created_at": datetime.now(),
            "updated_at": datetime.now()
        }
        user_result = db.users.insert_one(user_doc)
        user_id = str(user_result.inserted_id)

        # Save caretaker professional profile metadata
        caretaker_doc = {
            "user_id": user_id,
            "experience_years": int(data.get("experience_years") or 0),
            "specialization": data.get("specialization", "").strip(),
            "certifications": data.get("certifications", "").strip(),
            "hourly_rate": float(data.get("hourly_rate") or 0.0),
            "availability": data.get("availability", "flexible").strip(),
            "skills": [s.strip() for s in data.get("specialization", "").split(",") if s.strip()],
            "created_at": datetime.now()
        }
        db.caretakers.insert_one(caretaker_doc)

        return jsonify({"success": True, "message": "Caretaker registered successfully!"}), 201
    except Exception as e:
        logger.exception("register_caretaker failed")
        return jsonify({"success": False, "message": "Registration failed. Please try again."}), 500

# ── GET/PUT /api/caretaker/profile ────────────────────────────────────

@bp.route("/api/caretaker/profile", methods=["GET"])
@require_auth("caretaker")
def get_caretaker_profile():
    try:
        db = db_manager.db
        user_oid = _to_object_id(request.current_user["id"])
        user = db.users.find_one({"_id": user_oid})
        if not user:
            return jsonify({"success": False, "error": "Caretaker not found"}), 404
            
        profile = db.caretakers.find_one({"user_id": request.current_user["id"]}) or {}
        
        return jsonify({
            "success": True,
            "data": {
                "id": str(user["_id"]),
                "name": user["name"],
                "email": user["email"],
                "phone": user.get("phone", ""),
                "address": user.get("address", ""),
                "experience_years": profile.get("experience_years", 0),
                "specialization": profile.get("specialization", ""),
                "certifications": profile.get("certifications", ""),
                "hourly_rate": profile.get("hourly_rate", 0.0),
                "availability": profile.get("availability", "flexible")
            }
        })
    except Exception as e:
        logger.exception("get_caretaker_profile failed")
        return jsonify({"success": False, "error": "Failed to load profile"}), 500

@bp.route("/api/caretaker/profile", methods=["PUT"])
@require_auth("caretaker")
@require_csrf()
def update_caretaker_profile():
    try:
        data = request.get_json()
        if not data:
            return jsonify({"success": False, "error": "No data provided"}), 400
            
        db = db_manager.db
        user_oid = _to_object_id(request.current_user["id"])
        
        # Update user fields
        user_update = {}
        if "name" in data: user_update["name"] = data["name"].strip()
        if "phone" in data: user_update["phone"] = data["phone"].strip()
        if "address" in data: user_update["address"] = data["address"].strip()
        if user_update:
            user_update["updated_at"] = datetime.now()
            db.users.update_one({"_id": user_oid}, {"$set": user_update})

        # Update professional fields
        profile_update = {}
        if "experience_years" in data: profile_update["experience_years"] = int(data["experience_years"] or 0)
        if "specialization" in data:
            profile_update["specialization"] = data["specialization"].strip()
            profile_update["skills"] = [s.strip() for s in data["specialization"].split(",") if s.strip()]
        if "certifications" in data: profile_update["certifications"] = data["certifications"].strip()
        if "hourly_rate" in data: profile_update["hourly_rate"] = float(data["hourly_rate"] or 0.0)
        if "availability" in data: profile_update["availability"] = data["availability"].strip()
        
        if profile_update:
            db.caretakers.update_one({"user_id": request.current_user["id"]}, {"$set": profile_update}, upsert=True)
            
        return jsonify({"success": True, "message": "Profile updated successfully!"})
    except Exception as e:
        logger.exception("update_caretaker_profile failed")
        return jsonify({"success": False, "error": "Failed to update profile"}), 500

# ── Job Postings & Applications Routing ───────────────────────────────

@bp.route("/api/owner/jobs", methods=["POST"])
@require_auth("owner")
@require_csrf()
def create_job_posting():
    try:
        data = request.get_json()
        if not data or not data.get("nursery_id") or not data.get("title") or not data.get("description"):
            return jsonify({"success": False, "error": "Nursery, Title, and Description are required"}), 400
            
        db = db_manager.db
        
        # Verify ownership
        nursery_oid = _to_object_id(data["nursery_id"])
        nursery = db.nurseries.find_one({"_id": nursery_oid, "owner_id": request.current_user["id"]})
        if not nursery:
            return jsonify({"success": False, "error": "Nursery not found or unauthorized"}), 403
            
        job_doc = {
            "nursery_id": data["nursery_id"],
            "nursery_name": nursery["name"],
            "owner_id": request.current_user["id"],
            "title": data["title"].strip(),
            "description": data["description"].strip(),
            "requirements": data.get("requirements", "").strip(),
            "hourly_rate": float(data.get("hourly_rate") or 0.0),
            "status": "open",
            "created_at": datetime.now()
        }
        db.job_postings.insert_one(job_doc)
        return jsonify({"success": True, "message": "Job requirement posted successfully!"})
    except Exception as e:
        logger.exception("create_job_posting failed")
        return jsonify({"success": False, "error": "Failed to create job posting"}), 500

@bp.route("/api/owner/jobs", methods=["GET"])
@require_auth("owner")
def get_owner_jobs():
    try:
        db = db_manager.db
        jobs = list(db.job_postings.find({"owner_id": request.current_user["id"]}).sort("created_at", -1))
        formatted = []
        for j in jobs:
            formatted.append({
                "id": str(j["_id"]),
                "nursery_id": j.get("nursery_id"),
                "nursery_name": j.get("nursery_name"),
                "title": j["title"],
                "description": j["description"],
                "requirements": j.get("requirements", ""),
                "hourly_rate": j.get("hourly_rate", 0.0),
                "status": j["status"],
                "created_at": j["created_at"].isoformat() if isinstance(j.get("created_at"), datetime) else str(j.get("created_at"))
            })
        return jsonify({"success": True, "data": formatted})
    except Exception as e:
        logger.exception("get_owner_jobs failed")
        return jsonify({"success": False, "error": "Failed to load jobs list"}), 500

@bp.route("/api/caretaker/jobs", methods=["GET"])
@require_auth("caretaker")
def get_caretaker_jobs():
    try:
        db = db_manager.db
        # Get open jobs
        jobs = list(db.job_postings.find({"status": "open"}).sort("created_at", -1))
        formatted = []
        for j in jobs:
            formatted.append({
                "id": str(j["_id"]),
                "nursery_id": j.get("nursery_id"),
                "nursery_name": j.get("nursery_name"),
                "title": j["title"],
                "description": j["description"],
                "requirements": j.get("requirements", ""),
                "hourly_rate": j.get("hourly_rate", 0.0),
                "created_at": j["created_at"].isoformat() if isinstance(j.get("created_at"), datetime) else str(j.get("created_at"))
            })
        return jsonify({"success": True, "data": formatted})
    except Exception as e:
        logger.exception("get_caretaker_jobs failed")
        return jsonify({"success": False, "error": "Failed to load jobs"}), 500

@bp.route("/api/caretaker/jobs/<job_id>/apply", methods=["POST"])
@require_auth("caretaker")
@require_csrf()
def apply_for_job(job_id: str):
    try:
        data = request.get_json() or {}
        db = db_manager.db
        
        job_oid = _to_object_id(job_id)
        job = db.job_postings.find_one({"_id": job_oid})
        if not job:
            return jsonify({"success": False, "error": "Job posting not found"}), 404
            
        # Check duplicate application
        existing = db.job_applications.find_one({
            "job_id": job_id,
            "caretaker_id": request.current_user["id"]
        })
        if existing:
            return jsonify({"success": False, "error": "You have already applied for this job"}), 409
            
        app_doc = {
            "job_id": job_id,
            "job_title": job["title"],
            "nursery_id": job["nursery_id"],
            "nursery_name": job["nursery_name"],
            "caretaker_id": request.current_user["id"],
            "caretaker_name": request.current_user["name"],
            "caretaker_email": request.current_user["email"],
            "status": "pending",
            "cover_letter": data.get("cover_letter", "").strip(),
            "created_at": datetime.now()
        }
        db.job_applications.insert_one(app_doc)
        return jsonify({"success": True, "message": "Application submitted successfully!"})
    except Exception as e:
        logger.exception("apply_for_job failed")
        return jsonify({"success": False, "error": "Failed to submit application"}), 500

@bp.route("/api/caretaker/applications", methods=["GET"])
@require_auth("caretaker")
def get_caretaker_applications():
    try:
        db = db_manager.db
        apps = list(db.job_applications.find({"caretaker_id": request.current_user["id"]}).sort("created_at", -1))
        formatted = []
        for a in apps:
            formatted.append({
                "id": str(a["_id"]),
                "job_id": a.get("job_id"),
                "job_title": a.get("job_title", "Caretaker Role"),
                "nursery_name": a.get("nursery_name", "Nursery"),
                "status": a["status"],
                "cover_letter": a.get("cover_letter", ""),
                "created_at": a["created_at"].isoformat() if isinstance(a.get("created_at"), datetime) else str(a.get("created_at"))
            })
        return jsonify({"success": True, "data": formatted})
    except Exception as e:
        logger.exception("get_caretaker_applications failed")
        return jsonify({"success": False, "error": "Failed to load applications"}), 500

@bp.route("/api/owner/jobs/<job_id>/applications", methods=["GET"])
@require_auth("owner")
def get_job_applications(job_id: str):
    try:
        db = db_manager.db
        apps = list(db.job_applications.find({"job_id": job_id}).sort("created_at", -1))
        formatted = []
        for a in apps:
            # Query professional metadata
            caretaker_profile = db.caretakers.find_one({"user_id": a["caretaker_id"]}) or {}
            
            formatted.append({
                "id": str(a["_id"]),
                "caretaker_id": a["caretaker_id"],
                "caretaker_name": a["caretaker_name"],
                "caretaker_email": a["caretaker_email"],
                "status": a["status"],
                "cover_letter": a.get("cover_letter", ""),
                "experience_years": caretaker_profile.get("experience_years", 0),
                "specialization": caretaker_profile.get("specialization", "N/A"),
                "certifications": caretaker_profile.get("certifications", "N/A"),
                "hourly_rate": caretaker_profile.get("hourly_rate", 0.0),
                "availability": caretaker_profile.get("availability", "flexible"),
                "created_at": a["created_at"].isoformat() if isinstance(a.get("created_at"), datetime) else str(a.get("created_at"))
            })
        return jsonify({"success": True, "data": formatted})
    except Exception as e:
        logger.exception("get_job_applications failed")
        return jsonify({"success": False, "error": "Failed to load job applications"}), 500

@bp.route("/api/owner/applications/<app_id>/status", methods=["PUT"])
@require_auth("owner")
@require_csrf()
def update_application_status(app_id: str):
    try:
        data = request.get_json()
        if not data or not data.get("status"):
            return jsonify({"success": False, "error": "Status is required"}), 400
            
        status = data["status"].strip().lower()
        if status not in ["accepted", "rejected"]:
            return jsonify({"success": False, "error": "Invalid status value"}), 400
            
        db = db_manager.db
        app_oid = _to_object_id(app_id)
        application = db.job_applications.find_one({"_id": app_oid})
        if not application:
            return jsonify({"success": False, "error": "Application not found"}), 404
            
        # Verify ownership of job posting
        job = db.job_postings.find_one({"_id": _to_object_id(application["job_id"]), "owner_id": request.current_user["id"]})
        if not job:
            return jsonify({"success": False, "error": "Unauthorized"}), 403
            
        # Update application status
        db.job_applications.update_one({"_id": app_oid}, {"$set": {"status": status}})
        
        if status == "accepted":
            # Set job status to filled
            db.job_postings.update_one({"_id": _to_object_id(application["job_id"])}, {"$set": {"status": "filled"}})
            # Reject other pending applications for this job
            db.job_applications.update_many(
                {"job_id": application["job_id"], "_id": {"$ne": app_oid}, "status": "pending"},
                {"$set": {"status": "rejected"}}
            )
            # Create a nursery caretaker assignment
            assignment_doc = {
                "nursery_id": application["nursery_id"],
                "nursery_name": application["nursery_name"],
                "caretaker_id": application["caretaker_id"],
                "owner_id": request.current_user["id"],
                "status": "active",
                "assigned_at": datetime.now()
            }
            db.assignments.insert_one(assignment_doc)

            # Auto create welcome notification for Caretaker
            db.notifications.insert_one({
                "user_id": application["caretaker_id"],
                "title": "Application Accepted!",
                "message": f"Congratulations! Your application for {job['title']} at {job['nursery_name']} was accepted.",
                "read": False,
                "created_at": datetime.now()
            })
            
        return jsonify({"success": True, "message": f"Application successfully {status}!"})
    except Exception as e:
        logger.exception("update_application_status failed")
        return jsonify({"success": False, "error": "Failed to update application status"}), 500

# ── Caretaker Assignments & Plant Views ───────────────────────────────

@bp.route("/api/caretaker/assignments", methods=["GET"])
@require_auth("caretaker")
def get_assignments():
    try:
        db = db_manager.db
        # Pull actual active assignments for this caretaker
        assigned = list(db.assignments.find({"caretaker_id": request.current_user["id"], "status": "active"}))
        assignments = []
        
        for a in assigned:
            owner_name = "Unknown Owner"
            owner = db.users.find_one({"_id": _to_object_id(a["owner_id"])})
            if owner:
                owner_name = owner.get("name", owner_name)
                
            nursery = db.nurseries.find_one({"_id": _to_object_id(a["nursery_id"])})
            location = nursery.get("location") or nursery.get("city") or "Location not set" if nursery else "N/A"
            
            assignments.append({
                "nursery_id": a["nursery_id"],
                "nursery_name": a["nursery_name"],
                "owner_name": owner_name,
                "location": location,
                "status": "active"
            })
            
        return jsonify({"success": True, "data": {"assignments": assignments}})
    except Exception as e:
        logger.exception("get_assignments failed")
        return jsonify({"success": False, "error": "Failed to retrieve assignments"}), 500

@bp.route("/api/caretaker/nurseries/<nursery_id>/plants", methods=["GET"])
@require_auth("caretaker")
def get_nursery_plants(nursery_id: str):
    try:
        db = db_manager.db
        plants = list(db.plants.find({"nursery_id": nursery_id}))
        formatted_plants = []
        
        for p in plants:
            formatted_plants.append({
                "id": str(p["_id"]),
                "_id": str(p["_id"]),
                "name": p["name"],
                "scientific_name": p.get("scientific_name", "N/A"),
                "location_in_nursery": p.get("location_in_nursery", "N/A"),
                "care_instructions": p.get("care_instructions", "N/A"),
                "health_status": p.get("health_status", "healthy")
            })
            
        return jsonify({"success": True, "data": {"plants": formatted_plants}})
    except Exception as e:
        logger.exception("get_nursery_plants failed")
        return jsonify({"success": False, "error": "Failed to retrieve plants"}), 500

# ── Task Delegation & Progress Updates ────────────────────────────────

@bp.route("/api/owner/tasks", methods=["POST"])
@require_auth("owner")
@require_csrf()
def create_assigned_task():
    try:
        data = request.get_json()
        if not data or not data.get("nursery_id") or not data.get("caretaker_id") or not data.get("title") or not data.get("description"):
            return jsonify({"success": False, "error": "Nursery, Caretaker, Title, and Description are required"}), 400
            
        db = db_manager.db
        
        # Verify assignment exists
        assignment = db.assignments.find_one({
            "nursery_id": data["nursery_id"],
            "caretaker_id": data["caretaker_id"],
            "status": "active"
        })
        if not assignment:
            return jsonify({"success": False, "error": "Caretaker is not assigned to this nursery"}), 400
            
        due_date = None
        if data.get("due_date"):
            try:
                due_date = datetime.fromisoformat(data["due_date"].replace("Z", ""))
            except ValueError:
                pass

        task_doc = {
            "nursery_id": data["nursery_id"],
            "nursery_name": assignment["nursery_name"],
            "caretaker_id": data["caretaker_id"],
            "owner_id": request.current_user["id"],
            "title": data["title"].strip(),
            "description": data["description"].strip(),
            "due_date": due_date,
            "status": "pending",
            "media_url": "",
            "created_at": datetime.now()
        }
        db.assigned_tasks.insert_one(task_doc)
        return jsonify({"success": True, "message": "Task delegated successfully!"})
    except Exception as e:
        logger.exception("create_assigned_task failed")
        return jsonify({"success": False, "error": "Failed to delegate task"}), 500

@bp.route("/api/owner/tasks", methods=["GET"])
@require_auth("owner")
def get_owner_tasks():
    try:
        db = db_manager.db
        tasks = list(db.assigned_tasks.find({"owner_id": request.current_user["id"]}).sort("created_at", -1))
        formatted = []
        for t in tasks:
            caretaker = db.users.find_one({"_id": _to_object_id(t["caretaker_id"])})
            formatted.append({
                "id": str(t["_id"]),
                "title": t["title"],
                "description": t["description"],
                "nursery_name": t.get("nursery_name", "Nursery"),
                "caretaker_name": caretaker.get("name", "Unknown Caretaker") if caretaker else "Unknown",
                "status": t["status"],
                "due_date": t["due_date"].isoformat() if isinstance(t.get("due_date"), datetime) else str(t.get("due_date", "")),
                "media_url": t.get("media_url", ""),
                "created_at": t["created_at"].isoformat() if isinstance(t.get("created_at"), datetime) else str(t.get("created_at"))
            })
        return jsonify({"success": True, "data": formatted})
    except Exception as e:
        logger.exception("get_owner_tasks failed")
        return jsonify({"success": False, "error": "Failed to load delegated tasks"}), 500

@bp.route("/api/caretaker/tasks", methods=["GET"])
@require_auth("caretaker")
def get_caretaker_tasks():
    try:
        db = db_manager.db
        tasks = list(db.assigned_tasks.find({"caretaker_id": request.current_user["id"]}).sort("created_at", -1))
        formatted = []
        for t in tasks:
            formatted.append({
                "id": str(t["_id"]),
                "title": t["title"],
                "description": t["description"],
                "nursery_name": t.get("nursery_name", "Nursery"),
                "status": t["status"],
                "due_date": t["due_date"].isoformat() if isinstance(t.get("due_date"), datetime) else str(t.get("due_date", "")),
                "media_url": t.get("media_url", ""),
                "created_at": t["created_at"].isoformat() if isinstance(t.get("created_at"), datetime) else str(t.get("created_at"))
            })
        return jsonify({"success": True, "data": formatted})
    except Exception as e:
        logger.exception("get_caretaker_tasks failed")
        return jsonify({"success": False, "error": "Failed to load tasks"}), 500

@bp.route("/api/caretaker/tasks/<task_id>/status", methods=["PUT"])
@require_auth("caretaker")
@require_csrf()
def update_task_status(task_id: str):
    try:
        data = request.get_json()
        if not data or not data.get("status"):
            return jsonify({"success": False, "error": "Status is required"}), 400
            
        status = data["status"].strip().lower()
        if status not in ["pending", "in-progress", "completed"]:
            return jsonify({"success": False, "error": "Invalid task status"}), 400
            
        db = db_manager.db
        task_oid = _to_object_id(task_id)
        
        # Verify ownership
        task = db.assigned_tasks.find_one({"_id": task_oid, "caretaker_id": request.current_user["id"]})
        if not task:
            return jsonify({"success": False, "error": "Task not found or unauthorized"}), 404
            
        update_doc = {"status": status}
        if data.get("media_url"):
            update_doc["media_url"] = data["media_url"].strip()
            
        db.assigned_tasks.update_one({"_id": task_oid}, {"$set": update_doc})
        return jsonify({"success": True, "message": "Task status updated successfully!"})
    except Exception as e:
        logger.exception("update_task_status failed")
        return jsonify({"success": False, "error": "Failed to update task status"}), 500

# ── Caretaker Plant Media & Updates Upload ───────────────────────────

@bp.route("/api/caretaker/plants/media", methods=["POST"])
@require_auth("caretaker")
@require_csrf()
def upload_plant_media():
    try:
        data = request.get_json()
        if not data or not data.get("plant_id") or not data.get("media_url"):
            return jsonify({"success": False, "error": "plant_id and media_url are required"}), 400
            
        db = db_manager.db
        db.plant_media.insert_one({
            "plant_id": data["plant_id"],
            "media_type": data.get("media_type", "photo"),
            "media_url": data["media_url"],
            "caption": data.get("caption", ""),
            "caretaker_id": request.current_user["id"],
            "created_at": datetime.now()
        })
        return jsonify({"success": True, "message": "Media uploaded successfully"})
    except Exception as e:
        logger.exception("upload_plant_media failed")
        return jsonify({"success": False, "error": "Failed to upload media"}), 500

@bp.route("/api/caretaker/plants/<plant_id>/media", methods=["GET"])
@require_auth("caretaker")
def get_plant_media(plant_id: str):
    try:
        db = db_manager.db
        media = list(db.plant_media.find({"plant_id": plant_id}).sort("created_at", -1))
        formatted = []
        for m in media:
            formatted.append({
                "media_type": m.get("media_type", "photo"),
                "media_url": m["media_url"],
                "caption": m.get("caption", ""),
                "created_at": m["created_at"].isoformat() if isinstance(m.get("created_at"), datetime) else str(m.get("created_at"))
            })
        return jsonify({"success": True, "data": formatted})
    except Exception as e:
        logger.exception("get_plant_media failed")
        return jsonify({"success": False, "error": "Failed to retrieve plant media"}), 500

@bp.route("/api/caretaker/updates", methods=["POST"])
@require_auth("caretaker")
@require_csrf()
def post_update():
    try:
        data = request.get_json()
        if not data or not data.get("nursery_id") or not data.get("title") or not data.get("description"):
            return jsonify({"success": False, "error": "nursery_id, title, and description are required"}), 400
            
        db = db_manager.db
        nursery_oid = _to_object_id(data["nursery_id"])
        nursery_name = "Unknown Nursery"
        if nursery_oid:
            nursery = db.nurseries.find_one({"_id": nursery_oid})
            if nursery:
                nursery_name = nursery.get("name", nursery_name)
                
        db.caretaker_updates.insert_one({
            "nursery_id": data["nursery_id"],
            "nursery_name": nursery_name,
            "title": data["title"],
            "description": data["description"],
            "media_type": data.get("media_type", "photo"),
            "caretaker_id": request.current_user["id"],
            "created_at": datetime.now()
        })
        return jsonify({"success": True, "message": "Update posted successfully"})
    except Exception as e:
        logger.exception("post_update failed")
        return jsonify({"success": False, "error": "Failed to post update"}), 500

@bp.route("/api/caretaker/updates", methods=["GET"])
@require_auth("caretaker")
def get_updates():
    try:
        db = db_manager.db
        updates = list(db.caretaker_updates.find({"caretaker_id": request.current_user["id"]}).sort("created_at", -1))
        formatted_updates = []
        for u in updates:
            formatted_updates.append({
                "_id": str(u["_id"]),
                "nursery_id": u.get("nursery_id"),
                "nursery_name": u.get("nursery_name", "Unknown Nursery"),
                "title": u["title"],
                "description": u["description"],
                "media_type": u.get("media_type", "photo"),
                "created_at": u["created_at"].isoformat() if isinstance(u.get("created_at"), datetime) else str(u.get("created_at"))
            })
        return jsonify({"success": True, "data": {"updates": formatted_updates}})
    except Exception as e:
        logger.exception("get_updates failed")
        return jsonify({"success": False, "error": "Failed to retrieve updates"}), 500

@bp.route("/api/caretakers", methods=["GET"])
@require_auth("owner")
def get_caretakers_list():
    try:
        db = db_manager.db
        
        # Get caretakers assigned to this owner's nurseries
        assignments = list(db.assignments.find({"owner_id": request.current_user["id"], "status": "active"}))
        formatted = []
        seen = set()
        
        for a in assignments:
            cid = a["caretaker_id"]
            if cid in seen:
                continue
            seen.add(cid)
            
            c = db.users.find_one({"_id": _to_object_id(cid)})
            if c:
                profile = db.caretakers.find_one({"user_id": cid}) or {}
                formatted.append({
                    "id": str(c["_id"]),
                    "name": c["name"],
                    "email": c["email"],
                    "phone": c.get("phone", "N/A"),
                    "nursery_name": a.get("nursery_name"),
                    "specialization": profile.get("specialization", "General"),
                    "experience_years": profile.get("experience_years", 0)
                })
        return jsonify({"success": True, "data": formatted})
    except Exception as e:
        logger.exception("get_caretakers_list failed")
        return jsonify({"success": False, "error": "Failed to retrieve caretakers list"}), 500

@bp.route("/api/owner/updates", methods=["GET"])
@require_auth("owner")
def get_owner_updates():
    try:
        db = db_manager.db
        nurseries = list(db.nurseries.find({"owner_id": request.current_user["id"]}))
        nursery_ids = [str(n["_id"]) for n in nurseries]
        
        updates = list(db.caretaker_updates.find({"nursery_id": {"$in": nursery_ids}}).sort("created_at", -1))
        formatted = []
        for u in updates:
            formatted.append({
                "_id": str(u["_id"]),
                "nursery_id": u.get("nursery_id"),
                "nursery_name": u.get("nursery_name", "Unknown Nursery"),
                "title": u["title"],
                "description": u["description"],
                "media_type": u.get("media_type", "photo"),
                "created_at": u["created_at"].isoformat() if isinstance(u.get("created_at"), datetime) else str(u.get("created_at"))
            })
        return jsonify({"success": True, "data": formatted})
    except Exception as e:
        logger.exception("get_owner_updates failed")
        return jsonify({"success": False, "error": "Failed to retrieve caretaker updates"}), 500
