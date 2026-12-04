# 🌱 FloraNest Care

[![Build Status](https://img.shields.io/github/actions/workflow/status/Mithinlo/FloraCare-NEST-Virtual-Plant-Care-System/ci.yml?branch=main&label=build&logo=github-actions)](https://github.com/Mithinlo/FloraCare-NEST-Virtual-Plant-Care-System/actions)
[![License](https://img.shields.io/github/license/Mithinlo/FloraCare-NEST-Virtual-Plant-Care-System?label=License&color=brightgreen)](LICENSE)
[![Version](https://img.shields.io/github/v/release/Mithinlo/FloraCare-NEST-Virtual-Plant-Care-System?label=Version)](https://github.com/Mithinlo/FloraCare-NEST-Virtual-Plant-Care-System/releases)
[![Contributors](https://img.shields.io/github/contributors/Mithinlo/FloraCare-NEST-Virtual-Plant-Care-System?label=Contributors&color=orange)](https://github.com/Mithinlo/FloraCare-NEST-Virtual-Plant-Care-System/contributors)

## 🌟 Virtual Plant Care Taker

A modern Flask + MongoDB web application for managing plant nurseries, plants, orders, and customer interactions. Features real-time notifications via WebSockets, Stripe payment integration, and comprehensive security measures.

![Application Screenshot](https://i.imgur.com/placeholder.png)

> *Note: Replace this placeholder with an actual screenshot of your application*

## 🔥 Key Features

- **Smart User Management**: Role-based authentication (Admin, Owner, Customer) with secure JWT tokens
- **Dynamic Nursery Management**: Create, update, and organize plant nurseries with custom domains
- **Intelligent Plant Catalog**: Advanced search with filters, tags, and detailed plant information
- **Real-time Order System**: Track orders with live notifications via WebSockets
- **Secure Payment Processing**: Stripe integration with webhook validation and receipt generation
- **Enterprise-Grade Security**: Rate limiting, CSRF protection, secure password hashing, and input sanitization
- **Mobile-First Design**: Fully responsive interface for all device sizes

## 🛠️ Technology Stack

![Tech Stack](https://i.imgur.com/techstack.png)

- **Backend**: Flask (Python 3.11+) with RESTful API design
- **Database**: MongoDB with PyMongo and MongoEngine ODM
- **Real-time**: Flask-SocketIO with automatic scaling
- **Payments**: Stripe API with webhook integration
- **Security**: bcrypt, Flask-Limiter, CORS, security headers
- **Deployment**: Docker, Docker Compose, Nginx, Gunicorn with gevent

## 📂 Project Structure

```
.
├── app/                      # Main application package
│   ├── __init__.py          # Application factory
│   ├── config/              # Configuration management
│   ├── db.py                # Database connection manager
│   ├── middleware/          # Security and error handling middleware
│   ├── models/              # Data models
│   ├── repositories/        # Database access layer
│   ├── routes/              # API endpoints
│   ├── services/            # Business logic layer
│   ├── utils/               # Utilities (response, exceptions, file upload)
│   ├── validators/          # Input validation
│   └── security.py          # Password hashing and CSRF tokens
├── docs/                    # Project documentation and reports
├── scripts/                 # Utility scripts (testing, demo data, etc.)
├── tests/                   # Test suite
├── docker/                  # Docker configuration
├── uploads/                 # User-uploaded files
├── app.py                   # Development entry point
├── payment_system.py        # Stripe payment processing
├── websocket_server.py      # WebSocket server
├── deploy.py                # Deployment helper script
├── requirements.txt        # Python dependencies
└── .env.example             # Environment variables template
```

## 🚀 Getting Started

### Prerequisites

- Python 3.11 or higher
- MongoDB (local or remote)
- Stripe account (for payments, optional)

### Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/Mithinlo/FloraCare-NEST-Virtual-Plant-Care-System.git
   cd Project 2
   ```

2. **Create a virtual environment**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

   Required variables:
   - `SECRET_KEY` - Generate with: `python -c "import secrets; print(secrets.token_hex(32))"`
   - `MONGODB_URI` - MongoDB connection string
   - `DATABASE_NAME` - Database name (default: `plant_care_db`)

   Optional variables:
   - `STRIPE_PUBLISHABLE_KEY` - Stripe publishable key
   - `STRIPE_SECRET_KEY` - Stripe secret key
   - `STRIPE_WEBHOOK_SECRET` - Stripe webhook secret
   - `ALLOWED_ORIGINS` - CORS allowed origins (comma-separated)
   - `HEALTH_TOKEN` - Token for detailed health endpoint in production
   - `RATE_LIMIT_STORAGE_URI` - Redis URL for distributed rate limiting