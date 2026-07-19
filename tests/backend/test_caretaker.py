import pytest
from bson import ObjectId

def test_register_caretaker_success(client, mock_db):
    res = client.post('/api/register/caretaker', json={
        "name": "Caretaker User",
        "email": "caretaker@example.com",
        "password": "SecurePass123!",
        "phone": "+1-555-1234",
        "address": "456 Care Lane",
        "experience_years": 3,
        "specialization": "Succulents",
        "certifications": "Certified Horticulturist",
        "hourly_rate": 25.0,
        "availability": "flexible"
    })
    assert res.status_code == 201
    assert res.json["success"] is True
    assert "registered successfully" in res.json["message"]

def test_register_caretaker_duplicate(client, mock_db):
    # Register first
    client.post('/api/register/caretaker', json={
        "name": "Caretaker 1",
        "email": "caretaker@example.com",
        "password": "password",
        "phone": "+1-555-1234",
        "address": "456 Care Lane"
    })
    
    # Register duplicate email
    res = client.post('/api/register/caretaker', json={
        "name": "Caretaker 2",
        "email": "caretaker@example.com",
        "password": "password",
        "phone": "+1-555-4321",
        "address": "123 Care St"
    })
    assert res.status_code == 409
    assert res.json["success"] is False

def test_register_caretaker_missing_fields(client):
    res = client.post('/api/register/caretaker', json={
        "email": "caretaker@example.com",
        "phone": "+1-555-1234"
    })
    assert res.status_code == 400
    assert res.json["success"] is False

def test_caretaker_profile_lifecycle(client, mock_db):
    # Register
    client.post('/api/register/caretaker', json={
        "name": "Jane Caretaker",
        "email": "jane@example.com",
        "password": "Password123!",
        "phone": "+1-555-2222",
        "address": "789 Green Rd"
    })
    
    # Login
    login_res = client.post('/api/login', json={
        "email": "jane@example.com",
        "password": "Password123!"
    })
    assert login_res.status_code == 200
    
    # Get profile
    profile_res = client.get('/api/caretaker/profile')
    assert profile_res.status_code == 200
    assert profile_res.json["success"] is True
    assert profile_res.json["data"]["name"] == "Jane Caretaker"
    assert profile_res.json["data"]["email"] == "jane@example.com"
    
    # Update profile
    update_res = client.put('/api/caretaker/profile', json={
        "name": "Jane Edited",
        "phone": "+1-555-3333",
        "address": "888 Evergreen Dr",
        "experience_years": 5,
        "specialization": "Ferns, Bonsai",
        "hourly_rate": 30.0,
        "availability": "full-time"
    })
    assert update_res.status_code == 200
    assert update_res.json["success"] is True
    
    # Verify updated profile
    profile_res = client.get('/api/caretaker/profile')
    assert profile_res.json["data"]["name"] == "Jane Edited"
    assert profile_res.json["data"]["phone"] == "+1-555-3333"
    assert profile_res.json["data"]["experience_years"] == 5
    assert profile_res.json["data"]["hourly_rate"] == 30.0
    assert profile_res.json["data"]["availability"] == "full-time"

def test_caretaker_job_applications_and_workflow(client, mock_db):
    # 1. Register and log in Owner
    client.post('/api/register', json={
        "name": "Owner User",
        "email": "owner@example.com",
        "password": "Password123!",
        "role": "owner"
    })
    client.post('/api/login', json={
        "email": "owner@example.com",
        "password": "Password123!"
    })
    
    # 2. Create Nursery
    nursery_res = client.post('/api/nurseries', json={
        "name": "Central Nursery",
        "description": "A central nursery for testing",
        "location": "Seattle",
        "phone": "+1-206-555-9999"
    })
    assert nursery_res.status_code == 201
    nursery_id = nursery_res.json["data"]["nursery_id"]
    
    # 3. Create Job Posting
    job_res = client.post('/api/owner/jobs', json={
        "nursery_id": nursery_id,
        "title": "Plant Watering Assistant",
        "description": "Water plants daily and monitor soil health.",
        "requirements": "Knowledge of soil types, 2+ years experience.",
        "hourly_rate": 18.50
    })
    assert job_res.status_code == 200
    assert job_res.json["success"] is True
    
    # Get owner jobs list to fetch job_id
    jobs_res = client.get('/api/owner/jobs')
    assert jobs_res.status_code == 200
    job_id = jobs_res.json["data"][0]["id"]
    
    # Logout Owner
    client.post('/api/logout')
    
    # 4. Register and log in Caretaker
    client.post('/api/register/caretaker', json={
        "name": "Bob Care",
        "email": "bob@example.com",
        "password": "Password123!",
        "phone": "+1-555-0909",
        "address": "456 Care Lane"
    })
    client.post('/api/login', json={
        "email": "bob@example.com",
        "password": "Password123!"
    })
    
    # 5. Caretaker views open jobs
    open_jobs_res = client.get('/api/caretaker/jobs')
    assert open_jobs_res.status_code == 200
    assert len(open_jobs_res.json["data"]) > 0
    assert open_jobs_res.json["data"][0]["id"] == job_id
    
    # 6. Caretaker applies for the job
    apply_res = client.post(f'/api/caretaker/jobs/{job_id}/apply', json={
        "cover_letter": "I would love to help water your beautiful plants."
    })
    assert apply_res.status_code == 200
    assert apply_res.json["success"] is True
    
    # 7. Caretaker checks their applications
    my_apps_res = client.get('/api/caretaker/applications')
    assert my_apps_res.status_code == 200
    assert len(my_apps_res.json["data"]) == 1
    assert my_apps_res.json["data"][0]["job_id"] == job_id
    assert my_apps_res.json["data"][0]["status"] == "pending"
    app_id = my_apps_res.json["data"][0]["id"]
    caretaker_id = login_res_id = client.get('/api/caretaker/profile').json["data"]["id"]
    
    # Logout Caretaker
    client.post('/api/logout')
    
    # 8. Login Owner to view and accept the application
    client.post('/api/login', json={
        "email": "owner@example.com",
        "password": "Password123!"
    })
    
    # View applications for the job
    app_list_res = client.get(f'/api/owner/jobs/{job_id}/applications')
    assert app_list_res.status_code == 200
    assert len(app_list_res.json["data"]) == 1
    assert app_list_res.json["data"][0]["id"] == app_id
    assert app_list_res.json["data"][0]["caretaker_name"] == "Bob Care"
    
    # Accept application
    accept_res = client.put(f'/api/owner/applications/{app_id}/status', json={
        "status": "accepted"
    })
    assert accept_res.status_code == 200
    assert accept_res.json["success"] is True
    
    # Logout Owner
    client.post('/api/logout')
    
    # 9. Login Caretaker to verify active assignment
    client.post('/api/login', json={
        "email": "bob@example.com",
        "password": "Password123!"
    })
    
    assignments_res = client.get('/api/caretaker/assignments')
    assert assignments_res.status_code == 200
    assignments_list = assignments_res.json["data"]["assignments"]
    assert len(assignments_list) == 1
    assert assignments_list[0]["nursery_id"] == nursery_id
    assert assignments_list[0]["status"] == "active"

def test_caretaker_tasks_updates_and_media(client, mock_db):
    # Register & Login Owner
    client.post('/api/register', json={
        "name": "Owner User 2",
        "email": "owner2@example.com",
        "password": "Password123!",
        "role": "owner"
    })
    client.post('/api/login', json={
        "email": "owner2@example.com",
        "password": "Password123!"
    })
    
    # Create Nursery & Plant
    nursery_res = client.post('/api/nurseries', json={
        "name": "Owner 2 Nursery",
        "description": "Nursery for task tests",
        "location": "Portland",
        "phone": "+1-503-555-8888"
    })
    nursery_id = nursery_res.json["data"]["nursery_id"]
    
    # Create Plant
    # Create plant via API. Look up schema requirements.
    # Note: plant creation requires name, category, price, stock, images
    plant_res = client.post('/api/plants', json={
        "nursery_id": nursery_id,
        "name": "Weeping Fig",
        "scientific_name": "Ficus benjamina",
        "category": "Indoor Plants",
        "price": 35.0,
        "stock": 10,
        "images": ["https://images.unsplash.com/photo-1545239705-1564e58b9e4a"]
    })
    assert plant_res.status_code == 201
    plant_id = plant_res.json["data"]["plant_id"]
    
    # Register & Login Caretaker
    client.post('/api/register/caretaker', json={
        "name": "Caretaker Sam",
        "email": "sam@example.com",
        "password": "Password123!",
        "phone": "+1-555-9000",
        "address": "123 Green Ave"
    })
    
    # Get Caretaker user ID
    client.post('/api/login', json={
        "email": "sam@example.com",
        "password": "Password123!"
    })
    caretaker_id = client.get('/api/caretaker/profile').json["data"]["id"]
    
    # Logout caretaker
    client.post('/api/logout')
    
    # Login Owner
    client.post('/api/login', json={
        "email": "owner2@example.com",
        "password": "Password123!"
    })
    
    # Create a mock active assignment in mock_db directly to bypass job application flow
    db = mock_db
    db.assignments.insert_one({
        "nursery_id": nursery_id,
        "nursery_name": "Owner 2 Nursery",
        "caretaker_id": caretaker_id,
        "owner_id": str(db.users.find_one({"email": "owner2@example.com"})["_id"]),
        "status": "active"
    })
    
    # 1. Owner creates task for Caretaker
    task_res = client.post('/api/owner/tasks', json={
        "nursery_id": nursery_id,
        "caretaker_id": caretaker_id,
        "title": "Check Weeping Fig health",
        "description": "Inspect leaves for dust and spray mist.",
        "due_date": "2026-06-20T12:00:00"
    })
    assert task_res.status_code == 200
    assert task_res.json["success"] is True
    
    # Get owner tasks
    owner_tasks_res = client.get('/api/owner/tasks')
    assert owner_tasks_res.status_code == 200
    task_id = owner_tasks_res.json["data"][0]["id"]
    
    # Logout Owner
    client.post('/api/logout')
    
    # Login Caretaker
    client.post('/api/login', json={
        "email": "sam@example.com",
        "password": "Password123!"
    })
    
    # 2. Caretaker views assigned tasks
    caretaker_tasks_res = client.get('/api/caretaker/tasks')
    assert caretaker_tasks_res.status_code == 200
    assert len(caretaker_tasks_res.json["data"]) == 1
    assert caretaker_tasks_res.json["data"][0]["id"] == task_id
    assert caretaker_tasks_res.json["data"][0]["status"] == "pending"
    
    # 3. Caretaker starts task
    start_task_res = client.put(f'/api/caretaker/tasks/{task_id}/status', json={
        "status": "in-progress"
    })
    assert start_task_res.status_code == 200
    
    # Verify status is in-progress
    caretaker_tasks_res = client.get('/api/caretaker/tasks')
    assert caretaker_tasks_res.json["data"][0]["status"] == "in-progress"
    
    # 4. Caretaker completes task with proof
    complete_task_res = client.put(f'/api/caretaker/tasks/{task_id}/status', json={
        "status": "completed",
        "media_url": "https://images.unsplash.com/proof.jpg"
    })
    assert complete_task_res.status_code == 200
    
    # Verify status is completed
    caretaker_tasks_res = client.get('/api/caretaker/tasks')
    completed_task = [t for t in caretaker_tasks_res.json["data"] if t["id"] == task_id][0]
    assert completed_task["status"] == "completed"
    assert completed_task["media_url"] == "https://images.unsplash.com/proof.jpg"
    
    # 5. Caretaker views plants in assigned nursery
    plants_res = client.get(f'/api/caretaker/nurseries/{nursery_id}/plants')
    assert plants_res.status_code == 200
    assert len(plants_res.json["data"]["plants"]) == 1
    assert plants_res.json["data"]["plants"][0]["name"] == "Weeping Fig"
    
    # 6. Caretaker uploads plant media progress
    media_res = client.post('/api/caretaker/plants/media', json={
        "plant_id": plant_id,
        "media_type": "photo",
        "media_url": "https://images.unsplash.com/fig_progress.jpg",
        "caption": "Misted fig leaves"
    })
    assert media_res.status_code == 200
    assert media_res.json["success"] is True
    
    # Get plant media
    get_media_res = client.get(f'/api/caretaker/plants/{plant_id}/media')
    assert get_media_res.status_code == 200
    assert len(get_media_res.json["data"]) == 1
    assert get_media_res.json["data"][0]["media_url"] == "https://images.unsplash.com/fig_progress.jpg"
    assert get_media_res.json["data"][0]["caption"] == "Misted fig leaves"
    
    # 7. Caretaker posts daily care update for nursery
    update_res = client.post('/api/caretaker/updates', json={
        "nursery_id": nursery_id,
        "title": "Nursery Care Completed Today",
        "description": "Watered all plants in section A and misted fig.",
        "media_type": "photo"
    })
    assert update_res.status_code == 200
    assert update_res.json["success"] is True
    
    # Caretaker views updates posted
    caretaker_updates_res = client.get('/api/caretaker/updates')
    assert caretaker_updates_res.status_code == 200
    assert len(caretaker_updates_res.json["data"]["updates"]) == 1
    assert caretaker_updates_res.json["data"]["updates"][0]["title"] == "Nursery Care Completed Today"
    
    # Logout Caretaker
    client.post('/api/logout')
    
    # Login Owner to verify updates and caretakers list
    client.post('/api/login', json={
        "email": "owner2@example.com",
        "password": "Password123!"
    })
    
    # Owner gets caretaker updates
    owner_updates_res = client.get('/api/owner/updates')
    assert owner_updates_res.status_code == 200
    assert len(owner_updates_res.json["data"]) == 1
    assert owner_updates_res.json["data"][0]["title"] == "Nursery Care Completed Today"
    
    # Owner gets caretakers list
    owner_caretakers_res = client.get('/api/caretakers')
    assert owner_caretakers_res.status_code == 200
    assert len(owner_caretakers_res.json["data"]) == 1
    assert owner_caretakers_res.json["data"][0]["name"] == "Caretaker Sam"
