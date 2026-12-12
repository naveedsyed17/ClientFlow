class ClientFlowError(Exception):
    """Base domain exception shared by REST API and MCP services."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class NotFoundError(ClientFlowError):
    def __init__(self, message: str):
        super().__init__(message, status_code=404)


class ValidationError(ClientFlowError):
    def __init__(self, message: str):
        super().__init__(message, status_code=400)


class ConflictError(ClientFlowError):
    def __init__(self, message: str):
        super().__init__(message, status_code=409)


class UnauthorizedError(ClientFlowError):
    def __init__(self, message: str = "Authentication required"):
        super().__init__(message, status_code=401)
