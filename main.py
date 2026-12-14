"""Portfolio demo; public endpoints accept sample IDs, not resumes."""
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from resume_screener import SAMPLES, compare

app = FastAPI(title="Agentic Resume Screening | Portfolio Demo", docs_url=None, redoc_url=None)
INDEX = Path(__file__).resolve().parent / "web" / "index.html"

@app.get("/", include_in_schema=False)
def index():
    return FileResponse(INDEX, media_type="text/html")

@app.get("/healthz")
def health():
    return {"status": "ok"}

@app.get("/api/samples")
def samples():
    return SAMPLES

@app.post("/api/compare/{sample_id}")
def compare_sample(sample_id: Literal["analytics", "engineering"]):
    sample = SAMPLES.get(sample_id)
    if sample is None:
        raise HTTPException(404, "Sample not found")
    return compare(sample["resume"], sample["job"])
