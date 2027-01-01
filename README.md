# 📄 ResumeLab — AI-Powered Resume Screening System

## Run with Docker Compose

From the repository root, run `docker compose up --build --wait`. Open http://localhost:8000 and try the demo. Check `curl http://localhost:8000/healthz` and stop with `docker compose down`. Set RESUMELAB_PORT if 8000 is busy. The image serves FastAPI and the committed React bundle, runs as a non-root user, and excludes local secrets from its build context. Compose uses a read-only filesystem. Coaching is optional. To enable it, set LLM_PROVIDER=groq, LLM_MODEL and GROQ_API_KEY in the server environment only.

## ResumeLab mobile

[Open ResumeLab Mobile](https://agentic-resume-screening-pqr7.onrender.com/mobile/) in a browser to use the same React Native screen. After the first successful load, the app shell is cached for offline matching. AI coaching requires internet. To rebuild the web client run `npm ci` and `npm run build:web` in `mobile/` and commit `web/mobile/app.js`.


The [Expo app](mobile/App.tsx) supports Android and iOS. With Node 24 installed, run:

```sh
cd mobile
npm ci
npm start
```

Open with an Expo Go version compatible with SDK 58, or use a compatible development build. Choose **Try an example**, then **Compare skills**. Expected result: 75%, with React missing. Edit the resume to include React and compare again for 100%.

The app accepts pasted text. PDF and DOCX imports remain on the web. Once loaded, matching works offline using a bundled vocabulary. A development session may need Metro to start. Text is held in memory until cleared or the app closes. Only **Get feedback online** sends matched and missing skill names to the hosted FastAPI service. No provider keys belong in the app.

For development, use `npm run check`, `npm test` and `npm run bundle` in mobile. The export produces JavaScript/bytecode bundles for compatible native runtimes. Signed APK/IPA distribution requires separate native builds and signing.

## Continuous integration and delivery

[GitHub Actions](.github/workflows/resumelab.yml) runs backend and upload tests, checks the React build, starts Compose, tests HTTP endpoints and exports both Expo platforms. On main, a successful build delivers a downloadable bundle artifact and checks the live service. Render manages the existing web deployment independently through its GitHub integration. The health check verifies availability only. No store submission or production credentials are needed.

To update the offline dictionary after changing SKILLS, run this from the root:

```sh
python -c "import json, resume_screener as r; print(json.dumps(r.SKILLS, indent=2))" > mobile/skills.json
```

## React dashboard and FastAPI

The browser edition uses React for Skill Gap Analysis, Resume Insights and the AI Resume Coach. The existing JavaScript workspace parses documents and calculates keyword coverage locally. React checks `GET /api/coach/status` and sends only the matched and missing skill names to `POST /api/coach` when you choose Generate. The coach is optional.

Run `pip install -r requirements.txt` and `uvicorn main:app`, then open http://localhost:8000. Try the demo and open Skill Gap Analysis to filter the results.

The compiled module is included for Python-only hosting. After editing `frontend/analysis.jsx`, run `cd frontend && npm ci && npm run build` and commit the updated `web/assets/analysis.mjs` with the source.

## Semantic NLP edition (Streamlit)

The repository now includes a Python NLP application in `semantic_app.py` using PDF extraction (pypdf), Sentence Transformers (all-MiniLM-L6-v2), cosine similarity, skill-gap extraction and an interactive Streamlit dashboard.

Workflow: PDF or pasted resume → text extraction → overlapping text chunks → sentence embeddings → cosine similarity → skill evidence and dashboard.

Run locally with Python 3.12:

```bash
pip install -r semantic_requirements.txt
streamlit run semantic_app.py
```

The model downloads on first use. The semantic edition processes input on the Python host; use fictional or authorized resumes. The cosine score is a similarity measure, not measured precision. No benchmark for 90% precision or 40% time savings has been established here. The semantic edition has not yet been verified in a hosted deployment.

## Browser-based edition — enhanced with optional LLM coaching

The FastAPI and React browser edition preserves its explainable keyword-matching engine and adds an optional LLM-powered Resume Coach. The coach is separate from scoring; it generates guidance only when a model is configured.


![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![PDF.js](https://img.shields.io/badge/PDF.js-Browser_Extraction-E34F26?style=for-the-badge)
![Render](https://img.shields.io/badge/Render-Live_Demo-625CFF?style=for-the-badge&logo=render&logoColor=white)

**A browser-based dashboard that compares a resume with a job description and shows exactly which skills matched.**

## 📌 Project Overview

ResumeLab gives you a quick way to review how a resume describes your skills. Choose a built-in example or open a resume PDF, upload a job description PDF/DOCX/TXT or paste it, and see the matched keywords, missing mentions, and the wording behind each match.

The dashboard uses **rule-based keyword matching** for the score, so you can trace every result. The FastAPI and custom HTML/CSS/JavaScript application now supports optional LLM-generated advice in a separate Resume Insights panel.

## ▶️ Live Demo

**[Open ResumeLab on Render →](https://agentic-resume-screening-pqr7.onrender.com/)**

Select **Explore Demo** on the landing page for the fictional Data Analyst Intern example. The sample resume mentions **Python, SQL, and Excel** but not **Power BI**, so the dashboard shows **3 of 4 skills matched (75% keyword coverage)**.

No account or API key is required for the original keyword matching. LLM coaching requires a configured model on the host server. The first visit can take a moment if the Render instance has been idle.

## 🖼️ Dashboard Preview

Open the live demo to explore the redesigned landing page, dashboard and resume screening workspace. The existing `docs/dashboard.webp` is an archived screenshot of the earlier interface.

## ✨ Key Features

- **Redesigned interface:** SaaS-style landing page, navy sidebar, light/dark themes and responsive two-column screening workspace.
- **Interactive analytics:** Coverage gauge, skill distribution donut, category progress bars, filtered skill gap table and traceable evidence.
- **Reports and history:** CSV export, browser Print / Save PDF, and session-only summary history. No raw resume or job description is persisted.

- **PDF upload:** Choose or drag in a text-based resume PDF. Review or edit its extracted text before comparing.
- **Job description upload:** Choose or drag in a text-based PDF, Word DOCX, or UTF-8 TXT file (up to 5 MB, 10 PDF pages, and 20,000 extracted characters), review or edit the extracted text, or paste your own requirements. No document is sent to the server.
- **Skills breakdown:** See matched skills, skills not mentioned, and the exact words found in the resume.
- **Two ready-to-try examples:** Compare fictional Data Analyst Intern and Data Engineering Intern profiles.
- **On-device processing:** The raw PDF and job description are compared in your browser. The app does not send or save either.
- **Optional LLM Resume Coach:** Review strengths, suggested learning or truthful resume improvements, and interview practice questions. Only canonical matched and missing skill names are sent when you choose to generate coaching.

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Server["FastAPI on Render"]
        A["Serves dashboard, sample profiles, and skill vocabulary"]
    end
    subgraph Browser["User's browser"]
        B["Resume PDF"] --> C["PDF.js extracts text"]
        S["Sample resume"] --> E["Keyword matching and aliases"]
        C --> E
        D["Job description"] --> E
        E --> F["Coverage, matched wording, and missing mentions"]
    end
    A -->|"Static assets and public sample data"| Browser
    F -->|"Optional click: canonical skill lists only"| G["FastAPI coach endpoint"]
    G --> H["Configured Ollama, Groq or Gemini LLM"]
    H --> I["Validated JSON coaching output"]
```

### How matching works

1. **Read the resume.** PDF.js extracts selectable text in the browser. You can also choose a built-in example.
2. **Read the job description.** Upload a local PDF, DOCX, or TXT, paste text, or use the sample. Edit the extracted requirements before matching.
3. **Recognize skills.** The comparison checks both inputs against the same vocabulary. For example, “PowerBI” and “Power BI” count as the same skill.
4. **Show the evidence.** Keyword coverage is the share of distinct, supported job skills mentioned in the resume. If the job description has no supported keywords, the dashboard shows **N/A** instead of zero.

### Matching examples: what works and what is missed

The browser-based comparison is deterministic: it recognizes explicit skills and configured aliases, rather than inferring the meaning of every phrase. The following examples illustrate the behavior of the [current skill vocabulary and matcher](resume_screener.py).

| Resume wording | Job description wording | Current outcome | Why |
| --- | --- | --- | --- |
| "PySpark" | "Apache Spark" | ✅ Match: Spark | Both aliases resolve to the same canonical skill; the resume evidence is `PySpark`. |
| "Apache Spark" | "distributed data processing" | ❌ Semantic relationship missed | The matcher recognizes Apache Spark, but the broader job requirement is not in the vocabulary. |

For the second pair alone, the keyword-coverage score is **N/A**, not 0%, because no supported job skill was recognized. In a longer job description, an unsupported requirement can be omitted from the coverage denominator. Also, the standalone word `Spark` is not currently an alias. These examples highlight why keyword coverage should not be treated as a complete measure of resume relevance.

### Roadmap: explainable hybrid matching

A planned improvement is to combine the existing keyword/alias engine with semantic NLP, without replacing the deterministic vocabulary:

1. **Exact match first:** retain high-precision canonical skills and aliases, along with the original text evidence.
2. **Semantic fallback:** use sentence embeddings for unresolved requirements to identify potentially relevant resume passages. A phrase such as "distributed data processing" may relate to Apache Spark, but it is a broader capability and should not automatically be treated as proof of specific tool experience.
3. **Traceable results:** label each result as a **keyword/alias match**, **possible semantic match**, or **unmatched/unsupported requirement** and show the resume evidence and job requirement side by side.
4. **Validation:** evaluate both true matches and confusing near-matches, tune similarity thresholds, and expose uncertain matches for review instead of silently inflating coverage.

The separate semantic NLP edition described above is a starting point for this work. Hybrid scoring and match-source labels are planned improvements, not features of the current deployed browser version.

## LLM enhancement — Resume Coach

The original rule-based score and the separate semantic NLP edition remain unchanged. The new coach uses a configurable generative model to turn canonical skill evidence into a concise summary, actionable suggestions, and interview questions. It does not invent experience, assess eligibility for hiring, or produce a second score.

**Data flow:** Match resume locally → send supported matched/missing skills on explicit click → FastAPI validates input → model generates structured JSON → backend validates response → UI displays coaching.

### Local LLM (no paid API or API key)

Install [Ollama](https://ollama.com/), then download a small local model (requires disk space and enough RAM):

```powershell
ollama pull qwen2.5:1.5b
$env:LLM_PROVIDER = "ollama"
$env:LLM_MODEL = "qwen2.5:1.5b"
python -m uvicorn main:app --reload
```

On macOS/Linux, use `export LLM_PROVIDER=ollama` and `export LLM_MODEL=qwen2.5:1.5b` instead. Make sure Ollama is running locally on port 11434, then open the dashboard, analyze a resume or demo, select **Resume Insights**, and choose **Generate AI coaching**. The backend does not download or start models automatically. Local setup documentation: [Ollama API](https://docs.ollama.com/quickstart).

### Optional hosted providers (disabled by default)

For Groq, set `LLM_PROVIDER=groq`, `LLM_MODEL=openai/gpt-oss-20b`, and securely set `GROQ_API_KEY` in the server environment (Render Environment settings for the hosted app). These settings use the Groq chat completions API with structured JSON output. A free account can be used within its limits; no paid plan is required for this setup. [Groq API documentation](https://console.groq.com/docs/quickstart).

A server operator may configure `LLM_PROVIDER=gemini`, `LLM_MODEL` (an explicitly chosen available Gemini model), and `GEMINI_API_KEY` as server-side environment variables. Never put the key into GitHub, JavaScript, or the README. Verify the provider's current free-tier availability and quotas before enabling; hosted usage may be chargeable depending on the account and provider. [Gemini API documentation](https://ai.google.dev/api/generate-content).

Only the validated, supported skill names are sent to the configured model provider when the user selects Generate. The full resume, job description, names, and PDF are never included. Basic per-process request limits reduce abuse (four per minute, twenty per 24 hours; not a billing guarantee). If the provider is unavailable or returns malformed output, the coach displays an error while matching continues to work.

**Validation status:** The FastAPI endpoints and model adapters are tested using simulated provider responses. Live model availability depends on the configured provider and its quota.

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | HTML, CSS, JavaScript | Responsive dashboard and in-browser comparison |
| Document processing | Mozilla PDF.js, browser ZIP/XML APIs | Reads selectable PDF text and Word DOCX body text locally |
| Backend | Python 3.12, FastAPI, Uvicorn | Serves the dashboard, sample data, skill vocabulary, and health endpoint |
| LLM (optional) | Ollama / Groq / Gemini | Generates validated coaching suggestions; not used for scoring |
| Deployment | Render | Hosts the web app |
| Testing | Python unittest | Checks sample results and keyword-matching behavior |

## ⚙️ Installation & Setup

Requires **Python 3.12** and Git. No API keys or database setup needed for the default matching engine.

```bash
git clone https://github.com/Rahullkr4/agentic-resume-screening.git
cd agentic-resume-screening
python -m venv .venv
```

Activate the virtual environment:

- **Windows PowerShell:** `.\.venv\Scripts\Activate.ps1`
- **macOS/Linux:** `source .venv/bin/activate`

```bash
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Open **[http://127.0.0.1:8000](http://127.0.0.1:8000)** in your browser. To run the tests:

```bash
python -m pip install -r requirements-test.txt
python -m unittest discover -s tests -v
node --test tests/test_job_upload.mjs  # Node.js 20+; job upload parser tests
```

## 📂 Project Structure

```text
agentic-resume-screening/
├── main.py                    # FastAPI routes and static assets
├── resume_screener.py         # Skill vocabulary, aliases, and sample comparison
├── llm_coach.py               # Optional model adapters, validation, limits
├── requirements-test.txt      # Test dependencies
├── tests/test_job_upload.mjs # Local job-document parsing tests
├── web/
│   ├── index.html             # Dashboard layout
│   └── assets/                # Styles, browser logic, and bundled PDF.js
├── docs/dashboard.webp        # Dashboard screenshot
├── tests/test_screener.py     # Sample and matching tests
├── prompts.py                 # Earlier agent prompts; not used by the live app
└── requirements.txt          # Python dependencies
```

## 🔌 API & Deployment

| Endpoint | What it returns |
| --- | --- |
| `GET /` | ResumeLab dashboard |
| `GET /api/samples` | Two fictional resume and job-description pairs |
| `GET /api/skills` | Supported skills and aliases used by the browser |
| `POST /api/compare/{sample_id}` | Comparison for a built-in sample only; no user document input |
| `GET /api/coach/status` | Whether an optional model is configured |
| `POST /api/coach` | LLM-generated coaching from validated skill lists only |
| `GET /healthz` | Application health |

**Render build:** `pip install -r requirements.txt`  
**Render start:** `uvicorn main:app --host 0.0.0.0 --port $PORT`  
**Health check:** `/healthz`

## 🔐 Privacy & Limitations

- **PDF requirements:** Up to 5 MB and 10 pages for resume and job-description files. Job descriptions also accept Word DOCX and UTF-8 TXT, with a 20,000 character limit. Image-only scans and password-protected PDFs are not supported. If extraction looks incomplete, check or edit the text preview before comparing.
- **Vocabulary limits:** Only supported skills and aliases count. If a description includes nice-to-haves, remove them from the comparison input to focus on required skills.
- **Interpretation:** The percentage measures keyword coverage. It does not measure proficiency, assign an ATS score, or recommend hiring decisions.

## 👨‍💻 About the Project

Built by **[Rahul Kumar Lohra](https://github.com/Rahullkr4)** as a portfolio project in browser-based document processing and explainable matching.

PDF parsing uses [Mozilla PDF.js](https://github.com/mozilla/pdf.js), included under the [Apache 2.0 license](web/assets/vendor/PDFJS-LICENSE.txt).
