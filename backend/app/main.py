from fastapi import FastAPI

from app.api.quote import router as quote_router

app = FastAPI(title="Instant CNC Quote API")
app.include_router(quote_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
