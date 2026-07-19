# FloraNest Care

**Virtual Plant Care Taker**

A Flask + MongoDB web application for managing plant nurseries, plants, orders, and customer interactions. Features real-time notifications via WebSockets, Stripe payment integration, and comprehensive security measures.

## Features

- **User Management**: Admin, Owner, and Customer roles with authentication
- **Nursery Management**: Owners can create and manage their plant nurseries
- **Plant Catalog**: Browse and search plants with detailed information
- **Order System**: Customers can place orders for plants from nurseries
- **Real-time Notifications**: WebSocket-based live updates for orders and activities
- **Payment Processing**: Stripe integration for secure payments
- **Security**: Rate limiting, CSRF protection, secure password hashing, input sanitization
- **Responsive Design**: Mobile-friendly interface

## Technology Stack

- **Backend**: Flask (Python 3.11+)
- **Database**: MongoDB with PyMongo
- **Real-time**: Flask-SocketIO
- **Payments**: Stripe API
- **Security**: bcrypt, Flask-Limiter, CORS
- **Deployment**: Docker, Docker Compose, Nginx, Gunicorn

## Project Structure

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

## Entry Points

### Development: `app.py`

Use this for local development. It's a simple entry point that:
- Loads environment variables from `.env`
- Creates the Flask application
- Starts the development server with hot reload

```bash
python app.py
```

The server will be available at `http://127.0.0.1:5000`

### Production: `gunicorn`

Use this for production deployments. It runs the application using a production WSGI server with gevent for WebSocket support.

```bash
gunicorn app:app -k gevent -w 4 -b 0.0.0.0:5000
```

**Note:** The demo data setup script (`scripts/setup_demo_data.py`) is not in version control (see `.gitignore`). To use it, copy it from a trusted source or create your own.

## Installation

### Prerequisites

- Python 3.11 or higher
- MongoDB (local or remote)
- Stripe account (for payments, optional)

### Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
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

5. **Start MongoDB**
   ```bash
   # If using local MongoDB
   mongod
   ```

6. **Run the application**
   ```bash
   # Development
   python app.py

   # Production
   gunicorn app:app -k gevent -w 4 -b 0.0.0.0:5000
   ```

## Deployment

### Docker (Recommended)

The project includes Docker configuration for easy deployment:

```bash
# Build and start the stack
python deploy.py docker

# Stop the stack
python deploy.py docker --down
```

This will start:
- Flask application (port 5000)
- Nginx reverse proxy (port 80)
- MongoDB (if using Docker Compose)

### Platform-Specific Deployment

The `deploy.py` script provides instructions for various platforms:

```bash
# Render
python deploy.py render

# Railway
python deploy.py railway

# VPS
python deploy.py vps
```

### Manual Deployment

1. Set environment variables on your hosting platform
2. Install dependencies: `pip install -r requirements.txt`
3. Run with production WSGI server:
   ```bash
   gunicorn -w 4 -b 0.0.0.0:5000 app:app
   ```

## API Endpoints

### Authentication
- `POST /api/login` - User login
- `POST /api/logout` - User logout
- `POST /api/register` - User registration
- `GET /api/csrf-token` - Get CSRF token

### Nurseries
- `GET /api/nurseries` - List all nurseries
- `POST /api/nurseries` - Create nursery (owner only)
- `GET /api/nurseries/<id>` - Get nursery details
- `PUT /api/nurseries/<id>` - Update nursery (owner only)

### Plants
- `GET /api/plants` - List all plants
- `POST /api/plants` - Create plant (owner only)
- `GET /api/plants/<id>` - Get plant details
- `PUT /api/plants/<id>` - Update plant (owner only)
- `DELETE /api/plants/<id>` - Delete plant (owner only)

### Orders
- `GET /api/orders` - List user's orders
- `POST /api/orders` - Create order (customer only)
- `PUT /api/orders/<id>/status` - Update order status
- `GET /api/orders/statistics` - Get order statistics

### Payments
- `POST /api/payments/create` - Create payment intent
- `POST /api/payments/webhook` - Stripe webhook endpoint

### Health
- `GET /health` - Health check endpoint

## Security Features

- **Password Hashing**: bcrypt with salt
- **CSRF Protection**: Token-based CSRF validation
- **Rate Limiting**: IP-based rate limiting on sensitive endpoints
- **Input Sanitization**: XSS and NoSQL injection prevention
- **Session Management**: Secure cookie configuration
- **Security Headers**: HSTS, CSP, X-Frame-Options, etc.
- **Role-Based Access Control**: Admin, Owner, Customer roles

## Testing Strategy

The project utilizes `pytest` and `pytest-flask` for comprehensive unit and integration testing.

### Running Tests
To execute the test suite locally:
```bash
python -m pytest test_api_endpoints.py -v
```

### Coverage
The testing strategy focuses on:
1. **Authentication & Authorization**: Ensuring roles are properly enforced.
2. **Input Validation**: Verifying that invalid data structures are rejected with HTTP 400.
3. **Repository Operations**: Mocking the database to ensure `limit`/`skip` pagination parameters are safely injected.
4. **End-to-End E2E (Future)**: We plan to integrate Cypress/Playwright for full visual regression testing of the `AppCore` JS functionality.

## Troubleshooting

### Import Errors

If you encounter import errors related to `src/` modules, update your imports to use the `app/` package instead. The `src/` directory contains backward-compatibility shims that will be removed in a future version.

### Database Connection Issues

Ensure MongoDB is running and your `MONGODB_URI` is correct in `.env`.

### Payment Issues

Stripe integration requires valid API keys. Test mode keys can be obtained from the Stripe Dashboard.

## Contributing

1. Follow the existing code structure
2. Use the provided validators for input validation
3. Add appropriate error handling with custom exceptions
4. Document your code
5. Test your changes

## License

[Your License Here]

## Support

For issues and questions, please open an issue on the repository.
