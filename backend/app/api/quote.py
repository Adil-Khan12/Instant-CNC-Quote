from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.dependencies import get_catalogue
from app.api.routing import DecimalJSONRoute
from app.data.catalogue import Catalogue
from app.schemas.quote import (
    LeadTimeResponse,
    QuoteLineItem,
    QuoteOptionResponse,
    QuoteRequest,
    QuoteResponse,
)
from app.services.quotes import build_quote

router = APIRouter(prefix="/api", route_class=DecimalJSONRoute)


@router.post("/quotes", response_model=QuoteResponse)
def create_quotes(
    request: QuoteRequest,
    catalogue: Annotated[Catalogue, Depends(get_catalogue)],
) -> QuoteResponse:
    result = build_quote(
        material=request.material,
        dimensions_mm=(
            request.dimensions_mm.length,
            request.dimensions_mm.width,
            request.dimensions_mm.height,
        ),
        quantity=request.quantity,
        catalogue=catalogue,
    )
    return QuoteResponse(
        currency=result.currency,
        quotes=[
            QuoteOptionResponse(
                lead_time=LeadTimeResponse(
                    code=quote.lead_time.code,
                    label=quote.lead_time.label,
                    days=quote.lead_time.days,
                ),
                estimated_delivery=quote.estimated_delivery,
                lines=[
                    QuoteLineItem(
                        code=line.code,
                        label=line.label,
                        amount=line.amount,
                        kind=line.kind,
                    )
                    for line in quote.lines
                ],
                total=quote.total,
                unit_price=quote.unit_price,
            )
            for quote in result.quotes
        ],
    )
