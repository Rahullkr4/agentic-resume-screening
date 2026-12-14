# ResumeLab

**A browser-based dashboard for comparing a resume with a job description.**

ResumeLab shows which supported skills are mentioned, which aren’t, and the exact wording it matched. Try a fictional profile or choose a text-based resume PDF and paste your own job description.

## Live Demo

[**Open ResumeLab on Render →**](https://agentic-resume-screening-pqr7.onrender.com/)

No account or API key required. On the free Render instance, the first visit after inactivity can take a moment.

## Dashboard Preview

![ResumeLab dashboard showing a sample profile, a job description, and the matched and missing skills](docs/dashboard.webp)

*The screenshot uses a fictional Data Analyst Intern profile.*

## What you can do

| Feature | What it shows |
| --- | --- |
| **Sample mode** | Try a fictional data analyst or data engineering profile in one click. |
| **PDF upload** | Choose or drop a text-based PDF, review the extracted text, and correct it if needed. |
| **Skills breakdown** | See matches, missing mentions, the wording that matched, and coverage as a count and percentage. |
| **Private by design** | The app reads and compares your PDF and job text in your browser. It doesn’t upload or save either. |

## How it works

1. **Load a resume:** Use a sample or read the text layer of a local PDF with PDF.js.
2. **Find skill mentions:** Apply the same skill vocabulary and aliases to the resume and job description. Edit the job description to focus on must-have skills if it also lists nice-to-haves.
3. **Compare:** Count distinct supported job skills mentioned in the resume. Coverage is matched skills ÷ supported job skills. If none are recognized, the dashboard shows N/A.

With a job description listing **Python, SQL, Excel, and Power BI**, the sample resume matches three and shows **75% keyword coverage**. This is not an ATS score or a hiring recommendation. It doesn’t assess proficiency, and an unmentioned skill may still be present.

**PDF limits:** 5 MB and 10 pages. Use a PDF with selectable text; scanned or password-protected files are not supported. The extracted text can be edited before running a comparison.

## Run Locally

Requires Python 3.12.

```bash
git clone https://github.com/Rahullkr4/agentic-resume-screening.git
cd agentic-resume-screening
python -m venv .venv
```

Activate with `source .venv/bin/activate` on macOS/Linux or `.venv\Scripts\Activate.ps1` in PowerShell, then run:

```bash
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Open **http://127.0.0.1:8000**. Run the Python unit tests with `python -m unittest discover -s tests -v`.

## Project Structure

| Path | Purpose |
| --- | --- |
| `main.py` | FastAPI routes, static assets, sample API, and health check |
| `resume_screener.py` | Skill vocabulary, aliases, and sample comparison |
| `web/index.html` | Dashboard and accessible form controls |
| `web/assets/` | Styles, browser comparison logic, and bundled PDF.js |
| `tests/` | Unit tests for skill matching and sample results |
| `prompts.py` | Earlier agent prototype prompts; unused by the live dashboard |

## Deploy on Render

- **Build:** `pip install -r requirements.txt`
- **Start:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Health check:** `/healthz`

## Credits

Portfolio project by **[Rahul Kumar Lohra](https://github.com/Rahullkr4)**. PDF extraction uses Mozilla’s [PDF.js](https://github.com/mozilla/pdf.js), bundled at version 6.5.438 under the [Apache 2.0 license](web/assets/vendor/PDFJS-LICENSE.txt). The deployed comparison is rules-based and does not use an LLM.
