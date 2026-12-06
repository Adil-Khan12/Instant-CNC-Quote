from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.catalogue import router as catalogue_router
from app.api.errors import (
    http_exception_error_handler,
    pricing_validation_error_handler,
    request_validation_error_handler,
    unhandled_exception_error_handler,
)
from app.api.quote import router as quote_router
from app.data.catalogue import load_catalogue
from app.domain.exceptions import PricingValidationError

app = FastAPI(title="Instant CNC Quote API")
app.state.catalogue = load_catalogue()
app.add_exception_handler(RequestValidationError, request_validation_error_handler)
app.add_exception_handler(PricingValidationError, pricing_validation_error_handler)
app.add_exception_handler(StarletteHTTPException, http_exception_error_handler)
app.add_exception_handler(Exception, unhandled_exception_error_handler)
app.include_router(catalogue_router)
app.include_router(quote_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
