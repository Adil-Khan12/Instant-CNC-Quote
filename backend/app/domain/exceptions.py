class PricingValidationError(ValueError):
    def __init__(self, field: str, message: str) -> None:
        self.field = field
        self.message = message
        super().__init__(message)


class UnknownMaterial(PricingValidationError):
    def __init__(self, material: str) -> None:
        super().__init__("material", f"Unknown material: {material}")


class InvalidDimensions(PricingValidationError):
    def __init__(self, field: str, message: str) -> None:
        super().__init__(field, message)


class ExceedsMaxSize(PricingValidationError):
    def __init__(self, field: str, actual: str, maximum: int) -> None:
        super().__init__(field, f"{actual} mm exceeds maximum {maximum} mm")


class InvalidQuantity(PricingValidationError):
    def __init__(self, message: str) -> None:
        super().__init__("quantity", message)
