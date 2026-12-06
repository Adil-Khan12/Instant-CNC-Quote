from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.dependencies import get_catalogue
from app.data.catalogue import Catalogue
from app.schemas.catalogue import (
    CatalogueResponse,
    DiscountTierResponse,
    LeadTimeResponse,
    MaterialResponse,
    MaxSizeResponse,
)
from app.services.catalogue import get_public_catalogue

router = APIRouter(prefix="/api")


@router.get("/catalogue", response_model=CatalogueResponse)
def read_catalogue(
    catalogue: Annotated[Catalogue, Depends(get_catalogue)],
) -> CatalogueResponse:
    public_catalogue = get_public_catalogue(catalogue)
    return CatalogueResponse(
        materials=[
            MaterialResponse(code=material.code, name=material.name)
            for material in public_catalogue.materials
        ],
        max_size=MaxSizeResponse(
            length=public_catalogue.max_size.length,
            width=public_catalogue.max_size.width,
            height=public_catalogue.max_size.height,
        ),
        lead_times=[
            LeadTimeResponse(code=item.code, label=item.label, days=item.days)
            for item in public_catalogue.lead_times
        ],
        discount_tiers=[
            DiscountTierResponse(
                min_quantity=tier.min_quantity,
                max_quantity=tier.max_quantity,
                discount_percent=tier.discount_percent,
            )
            for tier in public_catalogue.discount_tiers
        ],
    )
