"""
Custom exception hierarchy.
Raising these anywhere in the app lets the central error handler
in middleware/errors.py convert them to the right HTTP response
without try/except boilerplate in every route.
"""


class AppError(Exception):
    """Base for all application errors."""
    status: int = 500
    code:   str = "APP_ERROR"

    def __init__(self, message: str, status: int = None, code: str = None):
        super().__init__(message)
        self.message = message
        if status is not None:
            self.status = status
        if code is not None:
            self.code = code


class ValidationError(AppError):
    status = 400
    code   = "VALIDATION_ERROR"

    def __init__(self, message: str, field: str = None):
        super().__init__(message)
        self.field = field


class AuthError(AppError):
    status = 401
    code   = "AUTH_ERROR"

    def __init__(self, message: str = "Authentication required"):
        super().__init__(message)


class ForbiddenError(AppError):
    status = 403
    code   = "FORBIDDEN"

    def __init__(self, message: str = "Insufficient permissions"):
        super().__init__(message)


class NotFoundError(AppError):
    status = 404
    code   = "NOT_FOUND"

    def __init__(self, message: str = "Resource not found"):
        super().__init__(message)


class ConflictError(AppError):
    status = 409
    code   = "CONFLICT"

    def __init__(self, message: str = "Resource already exists"):
        super().__init__(message)


class DatabaseError(AppError):
    status = 500
    code   = "DATABASE_ERROR"

    def __init__(self, message: str = "Database operation failed"):
        super().__init__(message)
