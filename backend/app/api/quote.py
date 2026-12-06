from functools import lru_cache

from fastapi import APIRouter, HTTPException

from app.data.catalogue import Catalogue, load_catalogue
from app.domain.exceptions import PricingValidationError
from app.schemas.quote import QuoteLineItem, QuoteOptionResponse, QuoteRequest, QuoteResponse
from app.services.pricing import calculate_quotes

router = APIRouter(prefix="/api")


@lru_cache(maxsize=1)
def _catalogue() -> Catalogue:
    return load_catalogue()


@router.post("/quote", response_model=QuoteResponse)
def create_quote(request: QuoteRequest) -> QuoteResponse:
    try:
        quotes = calculate_quotes(
            request.material,
            request.dimensions_mm,
            request.quantity,
            _catalogue(),
        )
    except PricingValidationError as error:
        raise HTTPException(
            status_code=422,
            detail={"field": error.field, "message": error.message},
        ) from error

    return QuoteResponse(
        quotes=[
            QuoteOptionResponse(
                lead_time=quote.lead_time,
                line_items=[
                    QuoteLineItem(label=line.label, value=line.value, kind=line.kind)
                    for line in quote.breakdown
                ],
                total=quote.total,
                unit_price=quote.unit_price,
                delivery_days=quote.delivery_days,
            )
            for quote in quotes.values()
        ]
    )
