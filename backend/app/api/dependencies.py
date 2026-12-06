from fastapi import Request

from app.data.catalogue import Catalogue


def get_catalogue(request: Request) -> Catalogue:
    return request.app.state.catalogue
