from fastapi import FastAPI

app = FastAPI(title="Instant CNC Quote API")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
