# FloraNest Care API Reference

## Standard Response Format

All endpoints follow a unified response schema (`APIResponse`):

### Success (200 / 201)
```json
{
  "success": true,
  "message": "Human readable success message",
  "data": { ... }
}
```

### Error (400 / 401 / 403 / 404 / 500)
```json
{
  "success": false,
  "error": "Human readable error message"
}
```

## Security & Authentication

- **Session Cookies**: Authentication is maintained via HTTPOnly `session` cookies.
- **CSRF Token**: All state-changing endpoints (POST, PUT, DELETE, PATCH) require an `X-CSRF-Token` header. Obtain the token by calling `GET /api/csrf-token`.

---

## 1. Authentication Endpoints

### 1.1 Login
- **Endpoint**: `POST /api/login`
- **Body**: `{ "email": "user@example.com", "password": "..." }`
- **Response**: `{ "success": true, "data": { "user": { ... }, "csrf_token": "..." } }`

### 1.2 Register
- **Endpoint**: `POST /api/register`
- **Body**: `{ "role": "customer", "name": "John", "email": "...", "password": "..." }`
- **Roles allowed**: `customer`, `owner`, `caretaker`.

### 1.3 Logout
- **Endpoint**: `POST /api/logout`
- **Response**: Destroys session.

---

## 2. Nurseries API

### 2.1 Get All Nurseries
- **Endpoint**: `GET /api/nurseries`
- **Query Params**: `limit` (default: 0), `skip` (default: 0)

### 2.2 Get Single Nursery
- **Endpoint**: `GET /api/nurseries/<id>`

### 2.3 Create Nursery
- **Endpoint**: `POST /api/nurseries`
- **Auth**: `owner` role required
- **Body**: `{ "name": "...", "location": "...", "phone": "...", "specialties": ["..."] }`

---

## 3. Plants API

### 3.1 Get All Plants
- **Endpoint**: `GET /api/plants`
- **Query Params**: `nursery_id` (optional), `limit`, `skip`

### 3.2 Search Plants
- **Endpoint**: `GET /api/plants/search`
- **Query Params**: `q` (string), `category` (string), `max_price` (float)

### 3.3 Create Plant
- **Endpoint**: `POST /api/plants`
- **Auth**: `owner` role required
- **Body**: `{ "name": "...", "price": 10.0, "stock": 5, "nursery_id": "...", "category": "..." }`

### 3.4 Update / Delete Plant
- **Endpoints**: `PUT /api/plants/<id>` or `DELETE /api/plants/<id>`
- **Auth**: `owner` role required

---

## 4. Orders API

### 4.1 Get Orders
- **Endpoint**: `GET /api/orders`
- **Returns**: A list of orders associated with the current user (customer's orders or owner's incoming orders).

### 4.2 Create Order
- **Endpoint**: `POST /api/orders`
- **Auth**: `customer` role required
- **Body**: `{ "plant_id": "...", "nursery_id": "...", "quantity": 1 }`

### 4.3 Update Order Status
- **Endpoint**: `PUT /api/orders/<id>/status`
- **Auth**: `owner` role required
- **Body**: `{ "status": "accepted" }`
- **Allowed States**: `pending`, `accepted`, `rejected`, `processing`, `completed`, `cancelled`.
