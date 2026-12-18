# 📄 ResumeLab — AI-Powered Resume Screening System

## Semantic NLP edition (Streamlit)

The repository now includes a Python NLP application in `semantic_app.py` using PDF extraction (pypdf), Sentence Transformers (all-MiniLM-L6-v2), cosine similarity, skill-gap extraction and an interactive Streamlit dashboard.

Workflow: PDF or pasted resume → text extraction → overlapping text chunks → sentence embeddings → cosine similarity → skill evidence and dashboard.

Run locally with Python 3.12:

```bash
pip install -r semantic_requirements.txt
streamlit run semantic_app.py
```

The model downloads on first use. The semantic edition processes input on the Python host; use fictional or authorized resumes. The cosine score is a similarity measure, not measured precision. No benchmark for 90% precision or 40% time savings has been established here. The semantic edition has not yet been verified in a hosted deployment.

## Existing browser-based edition

The existing Render demo remains a separate FastAPI/JavaScript keyword-matching edition. Its design and deployment are unchanged.


![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![PDF.js](https://img.shields.io/badge/PDF.js-Browser_Extraction-E34F26?style=for-the-badge)
![Render](https://img.shields.io/badge/Render-Live_Demo-625CFF?style=for-the-badge&logo=render&logoColor=white)

**A browser-based dashboard that compares a resume with a job description and shows exactly which skills matched.**

## 📌 Project Overview

ResumeLab gives you a quick way to review how a resume describes your skills. Choose a built-in example or open a resume PDF, paste a job description, and see the matched keywords, missing mentions, and the wording behind each match.

The dashboard uses **rule-based keyword matching**, so you can trace every result. The live version uses **FastAPI and a custom HTML/CSS/JavaScript frontend**, not Streamlit or an LLM.

## ▶️ Live Demo

**[Open ResumeLab on Render →](https://agentic-resume-screening-pqr7.onrender.com/)**

Select **Explore Demo** on the landing page for the fictional Data Analyst Intern example. The sample resume mentions **Python, SQL, and Excel** but not **Power BI**, so the dashboard shows **3 of 4 skills matched (75% keyword coverage)**.

No account or API key required. The first visit can take a moment if the Render instance has been idle.

## 🖼️ Dashboard Preview

Open the live demo to explore the redesigned landing page, dashboard and resume screening workspace. The existing `docs/dashboard.webp` is an archived screenshot of the earlier interface.

## ✨ Key Features

- **Redesigned interface:** SaaS-style landing page, navy sidebar, light/dark themes and responsive two-column screening workspace.
- **Interactive analytics:** Coverage gauge, skill distribution donut, category progress bars, filtered skill gap table and traceable evidence.
- **Reports and history:** CSV export, browser Print / Save PDF, and session-only summary history. No raw resume or job description is persisted.

- **PDF upload:** Choose or drag in a text-based resume PDF. Review or edit its extracted text before comparing.
- **Job description input:** Paste your own requirements or start with an editable sample.
- **Skills breakdown:** See matched skills, skills not mentioned, and the exact words found in the resume.
- **Two ready-to-try examples:** Compare fictional Data Analyst Intern and Data Engineering Intern profiles.
- **On-device processing:** Your PDF and job description are compared in your browser. The app does not send or save either.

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
```

### How matching works

1. **Read the resume.** PDF.js extracts selectable text in the browser. You can also choose a built-in example.
2. **Recognize skills.** The comparison checks both inputs against the same vocabulary. For example, “PowerBI” and “Power BI” count as the same skill.
3. **Show the evidence.** Keyword coverage is the share of distinct, supported job skills mentioned in the resume. If the job description has no supported keywords, the dashboard shows **N/A** instead of zero.

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | HTML, CSS, JavaScript | Responsive dashboard and in-browser comparison |
| PDF processing | Mozilla PDF.js | Reads the PDF’s text layer locally |
| Backend | Python 3.12, FastAPI, Uvicorn | Serves the dashboard, sample data, skill vocabulary, and health endpoint |
| Deployment | Render | Hosts the web app |
| Testing | Python unittest | Checks sample results and keyword-matching behavior |

## ⚙️ Installation & Setup

Requires **Python 3.12** and Git. No API keys or database setup needed.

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
python -m unittest discover -s tests -v
```

## 📂 Project Structure

```text
agentic-resume-screening/
├── main.py                    # FastAPI routes and static assets
├── resume_screener.py         # Skill vocabulary, aliases, and sample comparison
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
| `GET /healthz` | Application health |

**Render build:** `pip install -r requirements.txt`  
**Render start:** `uvicorn main:app --host 0.0.0.0 --port $PORT`  
**Health check:** `/healthz`

## 🔐 Privacy & Limitations

- **PDF requirements:** Up to 5 MB and 10 pages. Image-only scans and password-protected PDFs are not supported. If extraction looks incomplete, check or edit the text preview before comparing.
- **Vocabulary limits:** Only supported skills and aliases count. If a description includes nice-to-haves, remove them from the comparison input to focus on required skills.
- **Interpretation:** The percentage measures keyword coverage. It does not measure proficiency, assign an ATS score, or recommend hiring decisions.

## 👨‍💻 About the Project

Built by **[Rahul Kumar Lohra](https://github.com/Rahullkr4)** as a portfolio project in browser-based document processing and explainable matching.

PDF parsing uses [Mozilla PDF.js](https://github.com/mozilla/pdf.js), included under the [Apache 2.0 license](web/assets/vendor/PDFJS-LICENSE.txt).
