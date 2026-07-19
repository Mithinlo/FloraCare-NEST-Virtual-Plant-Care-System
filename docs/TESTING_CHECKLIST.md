# Production Quality Assurance & Testing Checklist
## FloraNest Care System

Use this testing checklist to run through all Q&A verification cycles before shipping updates to production.

---

## 1. Automated Integration Testing

- [ ] **Run Core API Endpoint Tests:** Verify that all HTTP responses, pages, and REST endpoints compile and connect:
  ```bash
  $env:PYTHONIOENCODING="utf-8"; python test_api_endpoints.py
  ```
  - [ ] Health check returns HTTP 200 with `"status": "healthy"`.
  - [ ] Frontend page routing loads Home, Login, and Register page HTML flawlessly.
  - [ ] CSRF issuance successfully hands out synchronizer tokens.
  - [ ] Database data fetches successfully return nurseries and plants array structures.

- [ ] **Run PyTest Suite (Unit Testing):** Verify the entire Python service layer and exception handling:
  ```bash
  pytest --cov=app tests/
  ```

---

## 2. Security & Session Vulnerability Verification

- [ ] **Brute-Force Rate Limiting Check:**
  - [ ] Hit `/api/login` consecutively 11 times from the same IP.
  - [ ] Verify that request 11 fails immediately with HTTP 429 (Too Many Requests).
- [ ] **NoSQL Injection Guard Verification:**
  - [ ] Issue a crafted POST request to `/api/register` with `{"email": {"$gt": ""}}`.
  - [ ] Verify that the validator successfully strips MongoDB operators (`$`) and rejects the payload with a `400 Bad Request` or validation exception.
- [ ] **Unauthorized Route Intrusion Check:**
  - [ ] Attempt to access `/owner/dashboard` or `/caretaker/dashboard` without logging in.
  - [ ] Verify the application blocks the intrusion and redirects you to the `/login` page.
- [ ] **Role Protection Verification:**
  - [ ] Log in as a `customer` account.
  - [ ] Attempt to post a new plant using a manual POST to `/api/plants`.
  - [ ] Verify the route blocks access with an HTTP 403 Forbidden ("Insufficient permissions").

---

## 3. End-to-End User Journey Verification

### 3.1 Nursery Owner Dashboard Cycle
- [ ] Log in as `owner@greenthumb.com` / `OwnerSecure123!`.
- [ ] Click "Add Nursery" and complete the form. Verify the nursery card appears instantly in the grid.
- [ ] Click "Add Plant" for your new nursery. Verify the seedling appears in the plant management list.
- [ ] Click "Edit" on a plant card, change its price/stock, and save. Verify the update persists.
- [ ] Go to the "Caretakers" tab. Verify that the list of available caretakers loads.
- [ ] Go to the "Caretaker Updates" tab. Verify that daily care logs posted by caretakers are displayed.

### 3.2 Customer Shopping Cycle
- [ ] Log in as `customer@test.com` / `CustomerSecure123!`.
- [ ] Search for a plant using the search bar. Verify results filter instantly on keypress.
- [ ] Click "View Details" on a plant. Verify a rich specifications modal overlays the screen.
- [ ] Click "Order Now" on a plant card. Verify a successful order notification pops up.
- [ ] Go to the "My Orders" tab. Verify the order appears with a `PENDING` status.
- [ ] Click "Cancel" on a pending order. Verify the order status updates to `CANCELLED` and stock is restored.

### 3.3 Caretaker Plant Care Cycle
- [ ] Log in as `caretaker@test.com` / `CaretakerSecure123!`. (Note: Register a caretaker user if not created).
- [ ] Go to the "Assignments" tab. Verify that the assigned nurseries are loaded.
- [ ] Go to the "Plant Care" tab, select a nursery. Verify that all plants in the nursery load.
- [ ] Click "Upload Media" on a plant. Input a photo URL and caption. Verify success notification.
- [ ] Go to the "Post Updates" tab. Select a nursery, input an update title and description, and submit. Verify that the update appears in the "Previous Updates" section.
