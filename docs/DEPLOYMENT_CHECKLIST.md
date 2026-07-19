# Production Deployment Checklist
## FloraNest Care System

Use this checklist to deploy the FloraNest Care application to production. It covers environment provisioning, database setup, process management, and TLS protection.

---

## 1. Environment & Secret Management

- [ ] **Lockdown `.env` Secrets:** Create a production `.env` file (copied from `.env.template`) and lock down all parameters:
  - [ ] Set `FLASK_ENV=production`
  - [ ] Set `FLASK_DEBUG=False`
  - [ ] Set `SECRET_KEY` to a cryptographically secure 64-character hex string (`openssl rand -hex 32`).
- [ ] **Protect Stripe Keys:** Ensure live API tokens are stored securely (do not commit them to Git):
  - [ ] `STRIPE_PUBLISHABLE_KEY`
  - [ ] `STRIPE_SECRET_KEY`
  - [ ] `STRIPE_WEBHOOK_SECRET` (obtained by configuring a webhook endpoint pointing to `https://yourdomain.com/api/payments/webhook`).

---

## 2. Production Database (MongoDB)

- [ ] **Provision MongoDB Atlas Cluster:** Use a managed replica set (e.g. MongoDB Atlas) for production:
  - [ ] Configure `MONGODB_URI` with a secure connection string (`mongodb+srv://...`).
  - [ ] Enforce TLS connection encryption (`tls=true`).
- [ ] **Access Control / IP Whitelisting:** Restrict database access:
  - [ ] Whitelist only the IP addresses of your web app servers / container nodes in MongoDB Atlas.
- [ ] **Verify Database Indexes:** Verify that indexing successfully executed on first startup:
  - [ ] Index on `payment_intent_id` (unique).
  - [ ] Indexes on `email` (unique), `owner_id`, `nursery_id`, `category`, and `price`.

---

## 3. Web Server & Concurrency Setup

- [ ] **Configure Gunicorn + gevent:** Production WSGI servers must run on top of highly concurrent coroutines to support long-polling WebSockets:
  - [ ] Set `--worker-class gevent`
  - [ ] Set `--worker-connections 1000`
  - [ ] Set Gunicorn worker count to `2 * CPU cores + 1` (automatically handled by the web platform or via the `WEB_CONCURRENCY` env variable).
- [ ] **Reverse Proxy (Nginx):** Never expose Gunicorn directly to the internet. Bind it behind Nginx:
  - [ ] Set up `nginx.conf` (included in root) to act as a reverse proxy.
  - [ ] Configure Nginx to proxy Socket.IO connections securely (upgrade headers `Upgrade $http_upgrade` and `Connection "Upgrade"`).

---

## 4. HTTPS & Domain Security

- [ ] **Acquire SSL/TLS Certificate:** Enforce complete HTTPS transit (use Let's Encrypt / Certbot):
  - [ ] Configure Nginx to redirect all port 80 (HTTP) traffic to port 443 (HTTPS) automatically.
- [ ] **Content Security Policy (CSP):** Adjust allowed origins in `app.config["SECURITY_ALLOWED_ORIGINS"]` to match only your production domain name, preventing cross-site scripts or unauthorized frames from loading assets.

---

## 5. Docker Containers (Platform-as-a-Service)

- [ ] **Build Production Image:** Execute the multi-stage Docker build to keep the runtime container small (~200MB):
  ```bash
  docker build --target runtime -t plant-care-taker:latest .
  ```
- [ ] **Compose Verification:** Verify container services locally before push:
  ```bash
  docker-compose up -d --build
  ```
- [ ] **Validate Healthcheck Probe:** Check docker container health status:
  ```bash
  docker inspect --format='{{json .State.Health}}' $(docker-compose ps -q web)
  ```
