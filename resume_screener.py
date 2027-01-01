"""Shared skill vocabulary and deterministic comparison for portfolio examples."""
import re

SKILLS = {
    "Python": ("python",), "SQL": ("t-sql", "tsql", "sql"),
    "Excel": ("excel",), "Power BI": ("power bi", "powerbi"),
    "Tableau": ("tableau",), "Git": ("git", "github"),
    "ETL": ("etl",), "Pandas": ("pandas",), "NumPy": ("numpy",),
    "Power Query": ("power query",), "DAX": ("dax",), "Looker": ("looker", "looker studio"),
    "PostgreSQL": ("postgresql", "postgres"), "MySQL": ("mysql",), "SQL Server": ("sql server", "mssql"),
    "BigQuery": ("bigquery",), "Snowflake": ("snowflake",), "Databricks": ("databricks",),
    "Spark": ("apache spark", "pyspark"), "Airflow": ("apache airflow", "airflow"),
    "Kafka": ("apache kafka", "kafka"), "dbt": ("dbt",), "AWS": ("aws", "amazon web services"),
    "Azure": ("azure", "microsoft azure"), "GCP": ("gcp", "google cloud"),
    "Docker": ("docker",), "Kubernetes": ("kubernetes", "k8s"),
    "Data Modeling": ("data modeling", "data modelling"),
    "Data Warehousing": ("data warehousing", "data warehouse"),
    "Data Validation": ("data validation", "data quality"),
    "Statistics": ("statistics", "statistical analysis"),
    "Machine Learning": ("machine learning", "scikit-learn", "sklearn"),
    "JavaScript": ("javascript",), "TypeScript": ("typescript",), "Java": ("java",),
    "React": ("react.js", "reactjs", "react"),
    "FastAPI": ("fastapi",), "REST APIs": ("rest api", "rest apis", "restful api"),
    "Excel PivotTables": ("pivot tables", "pivottables", "pivot table", "pivottable"),
}

SAMPLES = {
    "analytics": {
        "title": "Data Analyst Intern",
        "resume": "Course project: cleaned sales data with Python and SQL and built an Excel report.",
        "job": "Required: Python, SQL, Excel and Power BI.",
    },
    "engineering": {
        "title": "Data Engineering Intern",
        "resume": "Course project: built a SQL ETL pipeline and tracked code with Git.",
        "job": "Required: SQL, Python, ETL and Git.",
    },
}

def signals(text):
    result = {}
    for skill, aliases in SKILLS.items():
        for alias in aliases:
            match = re.search(r"(?<!\w)" + re.escape(alias) + r"(?!\w)", text, re.I)
            if match:
                result[skill] = match.group()
                break
    return result

def compare(resume, job):
    profile, requirements = signals(resume), signals(job)
    matched = [{"skill": name, "mention": profile[name]} for name in requirements if name in profile]
    missing = [name for name in requirements if name not in profile]
    return {
        "resume_skills": list(profile),
        "job_skills": list(requirements),
        "matched": matched,
        "not_mentioned": missing,
        "coverage": round(len(matched) * 100 / len(requirements)) if requirements else None,
    }
