# System Architecture — FloraNest Care (Virtual Plant Care Taker)

This document outlines the high-level architecture of the FloraNest Care application. The system is designed to be scalable, secure, and maintainable, heavily utilizing the **Clean Architecture** pattern and dependency injection.

## 1. High-Level Overview

The system consists of three main tiers:
1. **Frontend (Client)**: A vanilla JavaScript single-page-like application (SPA) running in the browser, driven by `core.js`.
2. **Backend (API)**: A Python Flask application serving RESTful APIs and WebSockets.
3. **Data Layer**: MongoDB for flexible, schema-less document storage, and optionally Redis for distributed rate-limiting.

## 2. Backend Design: Clean Architecture

The backend strictly separates concerns into distinct layers. Dependencies flow inwards: UI/Routes depend on Services, and Services depend on Repositories.

### Directory Structure
- `app/routes/`: (Controllers) Handles HTTP requests, enforces authentication/CSRF, validates input shapes, and delegates business logic to services.
- `app/services/`: (Use Cases) Contains core business logic (e.g., deducting stock when an order is placed).
- `app/repositories/`: (Data Access) Abstracts MongoDB queries. A `BaseRepository` provides standardized CRUD operations and pagination (`limit`, `skip`).
- `app/models/`: Data definitions (if any) and type hints.
- `app/middleware/`: Request lifecycle hooks (Authentication, Error Handling, Request Logging, Security Headers).

### Request Lifecycle
1. **Middleware**: Validates session cookie, checks CSRF headers, applies rate limits.
2. **Route**: `RequestValidator` parses the payload.
3. **Service**: Validates business rules (e.g., checking plant stock).
4. **Repository**: Executes atomic MongoDB operations.
5. **Response**: Formats output using the standardized `APIResponse` class.

## 3. Frontend State Management

The frontend avoids heavy frameworks in favor of a lightweight, highly-optimized vanilla JS core.

- **`AppCore` Singleton**: Manages global state, caching, HTTP interceptors (for CSRF injection), and UI modals.
- **State Caching**: The `HTTPClient` caches GET requests in memory with a TTL to reduce server load.
- **Security**: All text rendered to the DOM is sanitized using `UIManager.text()` to prevent Cross-Site Scripting (XSS).

## 4. Security Architecture

- **Authentication**: Stateful sessions using secure, HTTPOnly cookies with strict server-side expiry (`SESSION_COOKIE_MAX_AGE`).
- **CSRF Protection**: Token-based. The token is generated on login, stored in the session, and must be provided in the `X-CSRF-Token` header for all state-changing requests.
- **Passwords**: Hashed securely using `bcrypt` with a per-user salt.
- **NoSQL Injection**: Prevented globally by the `InputValidator.sanitize()` function, which recurses through all incoming JSON and strips MongoDB operator keys (e.g., `$gt`).
- **File Uploads**: `safe_join` prevents path traversal, and strict MIME/extension regexes prevent malicious script execution.

## 5. Deployment Architecture

The application is containerized using Docker.
- **Web Container**: Runs Nginx, handling SSL termination, gzip compression, static file serving, and upstream proxying.
- **App Container**: Runs the Flask application using `gunicorn` with `gevent` workers. This allows the application to handle thousands of concurrent WebSocket connections efficiently.
- **Database Container**: MongoDB (can be externalized to MongoDB Atlas in production).
