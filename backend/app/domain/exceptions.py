class PricingValidationError(ValueError):
    def __init__(self, field: str, code: str, message: str) -> None:
        self.field = field
        self.code = code
        self.message = message
        super().__init__(message)


class MultiplePricingValidationErrors(PricingValidationError):
    def __init__(self, errors: list[PricingValidationError]) -> None:
        self.errors = tuple(errors)
        super().__init__(
            "dimensions_mm",
            "invalid_value",
            "One or more dimensions are invalid",
        )


class UnknownMaterial(PricingValidationError):
    def __init__(self, material: str) -> None:
        super().__init__("material", "unknown_material", f"Unknown material: {material}")


class InvalidDimensions(PricingValidationError):
    def __init__(self, field: str, message: str) -> None:
        super().__init__(field, "invalid_value", message)


class ExceedsMaxSize(PricingValidationError):
    def __init__(self, field: str, actual: str, maximum: int) -> None:
        self.actual = actual
        self.maximum = maximum
        dimension = field.rsplit(".", 1)[-1].capitalize()
        super().__init__(
            field, "exceeds_max", f"{dimension} must be at most {maximum} mm"
        )


class InvalidQuantity(PricingValidationError):
    def __init__(self, message: str, code: str = "invalid_value") -> None:
        super().__init__("quantity", code, message)
