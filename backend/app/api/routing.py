import json
from decimal import Decimal
from typing import Any

from fastapi import Request
from fastapi.routing import APIRoute


def _parse_json_integer(value: str) -> int | Decimal:
    try:
        return int(value)
    except ValueError:
        return Decimal(value)


class DecimalJSONRequest(Request):
    async def json(self) -> Any:
        if not hasattr(self, "_json"):
            body = await self.body()
            text = body.decode("utf-8", errors="replace")
            try:
                self._json = json.loads(
                    text,
                    parse_float=Decimal,
                    parse_int=_parse_json_integer,
                    parse_constant=Decimal,
                )
            except (json.JSONDecodeError, ValueError) as error:
                raise json.JSONDecodeError("Invalid JSON", text, 0) from error
        return self._json


class DecimalJSONRoute(APIRoute):
    def get_route_handler(self):
        original_handler = super().get_route_handler()

        async def route_handler(request: Request):
            decimal_request = DecimalJSONRequest(request.scope, request.receive)
            return await original_handler(decimal_request)

        return route_handler
