"""Portfolio demo; resumes and custom job descriptions stay in the browser."""
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from resume_screener import SAMPLES, SKILLS, compare

app = FastAPI(title="Agentic Resume Screening | Portfolio Demo", docs_url=None, redoc_url=None)
WEB = Path(__file__).resolve().parent / "web"
INDEX = WEB / "index.html"

@app.get("/", include_in_schema=False)
def index():
    return FileResponse(INDEX, media_type="text/html", headers={
        "Content-Security-Policy": "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
    })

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


@app.get("/api/skills")
def supported_skills():
    return SKILLS


@app.get("/pdfjs/{module}", include_in_schema=False)
def pdf_module(module: Literal["pdf.min.mjs", "pdf.worker.min.mjs"]):
    return FileResponse(
        WEB / "assets" / "vendor" / f"{module}.gz",
        media_type="text/javascript",
        headers={"Content-Encoding": "gzip", "X-Content-Type-Options": "nosniff"},
    )


app.mount("/assets", StaticFiles(directory=WEB / "assets"), name="assets")
