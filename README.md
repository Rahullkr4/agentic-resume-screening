# Agentic Resume Screening

A FastAPI portfolio demo that compares a fictional resume with a fictional job description. It shows which listed skills are explicitly mentioned and which are not, so the steps and results are easy to explain.

## Live Demo

[Try the live demo on Render](https://agentic-resume-screening-pqr7.onrender.com/)

The hosted demo uses synthetic examples only. No resume uploads, real applicant data, API key, or account are needed to try it.

## How it works

1. **Read the sample resume:** Extract recognized skill mentions and retain the matched wording.
2. **Read the sample job description:** Identify the skills listed in the job description.
3. **Compare:** Show matches, skills not mentioned, and coverage of the recognized job skills.

The runnable version uses deterministic keyword rules, not an LLM. `prompts.py` holds the earlier agent prompt prototypes; they are not used by the live demo. A keyword absence does not establish a skill gap, and coverage is not an ATS score or a hiring recommendation.

## Run locally

Requires Python 3.12.

```bash
python -m venv .venv
# Activate the virtual environment, then:
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Open http://127.0.0.1:8000, choose an example, then select **Compare skills**. Run tests with `python -m unittest discover -s tests -v`.

## Deploy on Render

- Build: `pip install -r requirements.txt`
- Start: `uvicorn main:app --host 0.0.0.0 --port $PORT`
- Health check: `/healthz`

## Project files

- `main.py`: FastAPI routes and health check
- `resume_screener.py`: synthetic examples and skill comparison
- `web/index.html`: responsive demo interface
- `tests/test_screener.py`: comparison and edge-case tests
