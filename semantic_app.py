import io
import re
import streamlit as st
from pypdf import PdfReader
from sentence_transformers import SentenceTransformer, util
from resume_screener import compare, SAMPLES

st.set_page_config(page_title="ResumeLab | Semantic screening", layout="wide")
st.title("ResumeLab — AI Resume Screening")
st.caption("Semantic similarity and explainable skill-gap analysis")

@st.cache_resource
def load_model():
    return SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")

def extract_pdf(data):
    reader = PdfReader(io.BytesIO(data))
    if len(reader.pages) > 10:
        raise ValueError("Use a PDF of at most 10 pages.")
    return "\n".join(page.extract_text() or "" for page in reader.pages)

def chunks(text):
    words = re.sub(r"\s+", " ", text).strip().split()
    return [" ".join(words[i:i+100]) for i in range(0, len(words), 80)]

def semantic_score(resume, job):
    model = load_model()
    a = model.encode(chunks(resume), convert_to_tensor=True, normalize_embeddings=True)
    b = model.encode(chunks(job), convert_to_tensor=True, normalize_embeddings=True)
    scores = util.cos_sim(b, a)
    return float(scores.max(dim=1).values.mean().item())

sample = SAMPLES["analytics"]
uploaded = st.file_uploader("Upload a text-based PDF (max 5 MB)", type=["pdf"])
initial = sample["resume"]
if uploaded:
    try:
        if uploaded.size > 5 * 1024 * 1024:
            raise ValueError("PDF exceeds 5 MB.")
        initial = extract_pdf(uploaded.getvalue())
        if not initial.strip():
            st.warning("No selectable text found. Paste resume text manually.")
    except Exception as exc:
        st.error(str(exc))
        initial = ""
left, right = st.columns(2)
with left:
    resume = st.text_area("Resume text", initial, height=250, key=uploaded.file_id if uploaded else "sample")
with right:
    job = st.text_area("Job description", sample["job"], height=250)
if st.button("Analyze resume", type="primary"):
    if not resume.strip() or not job.strip():
        st.error("Enter both resume and job description.")
    elif len(resume) > 50000 or len(job) > 50000:
        st.error("Limit each input to 50,000 characters.")
    else:
        try:
            with st.spinner("Computing sentence embeddings..."):
                score = semantic_score(resume, job)
            result = compare(resume, job)
            a, b = st.columns(2)
            a.metric("Semantic similarity (cosine)", f"{score:.3f}")
            b.metric("Known skill coverage", f"{result['coverage']}%" if result["coverage"] is not None else "N/A")
            st.subheader("Skill evidence")
            st.write("Matched:", ", ".join(x["skill"] for x in result["matched"]) or "None")
            st.write("Not mentioned:", ", ".join(result["not_mentioned"]) or "None")
            if result["job_skills"]:
                st.bar_chart({"Matched": len(result["matched"]), "Not mentioned": len(result["not_mentioned"])})
            st.caption("Similarity is not accuracy, hiring suitability or an ATS score. Skill gaps reflect supported keyword mentions only.")
        except Exception as exc:
            st.error(f"Analysis failed: {exc}")
