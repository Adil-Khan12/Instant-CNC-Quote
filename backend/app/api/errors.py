import logging
from typing import Any

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.domain.exceptions import (
    MultiplePricingValidationErrors,
    PricingValidationError,
)
from app.schemas.errors import ErrorDetail, ErrorField, ErrorResponse

logger = logging.getLogger(__name__)


def _camel_case(segment: str) -> str:
    parts = segment.split("_")
    return parts[0] + "".join(part.capitalize() for part in parts[1:])


def _request_field(location: tuple[Any, ...]) -> str:
    parts = location[1:] if location and location[0] == "body" else location
    return ".".join(_camel_case(str(part)) for part in parts) or "body"


def _response(
    status_code: int,
    code: str,
    message: str,
    fields: list[ErrorField],
) -> JSONResponse:
    body = ErrorResponse(
        error=ErrorDetail(code=code, message=message, fields=fields)
    )
    return JSONResponse(status_code=status_code, content=body.model_dump())


async def request_validation_error_handler(
    request: Request,
    error: RequestValidationError,
) -> JSONResponse:
    fields: list[ErrorField] = []
    for detail in error.errors():
        error_type = detail["type"]
        if error_type == "json_invalid":
            fields.append(
                ErrorField(
                    field="body",
                    code="malformed_json",
                    message="Malformed JSON request body",
                )
            )
            continue

        if error_type == "missing":
            code, message = "required", "Field is required"
        elif error_type.endswith("_type") or error_type.endswith("_parsing"):
            code, message = "invalid_type", "Invalid value type"
        else:
            code, message = "invalid_value", str(detail["msg"])
        fields.append(
            ErrorField(
                field=_request_field(tuple(detail["loc"])),
                code=code,
                message=message,
            )
        )

    return _response(
        422,
        "validation_error",
        "Request validation failed",
        fields,
    )


async def pricing_validation_error_handler(
    request: Request,
    error: PricingValidationError,
) -> JSONResponse:
    errors = (
        error.errors
        if isinstance(error, MultiplePricingValidationErrors)
        else (error,)
    )
    fields = [
        ErrorField(
            field=".".join(_camel_case(segment) for segment in item.field.split(".")),
            code=item.code,
            message=item.message,
        )
        for item in errors
    ]
    return _response(
        422,
        "validation_error",
        error.message,
        fields,
    )


async def http_exception_error_handler(
    request: Request,
    error: StarletteHTTPException,
) -> JSONResponse:
    message = error.detail if isinstance(error.detail, str) else "HTTP request failed"
    return _response(
        error.status_code,
        "http_error",
        message,
        [],
    )


async def unhandled_exception_error_handler(
    request: Request,
    error: Exception,
) -> JSONResponse:
    logger.exception(
        "Unhandled exception processing %s %s",
        request.method,
        request.url.path,
    )
    return _response(
        500,
        "internal_error",
        "An unexpected server error occurred",
        [],
    )
