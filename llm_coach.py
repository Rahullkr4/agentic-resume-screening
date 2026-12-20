"""Optional, privacy-preserving LLM coaching from canonical skill names only."""
import json
import os
import re
import threading
import time
from collections import deque
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from resume_screener import SKILLS

MAX_SKILLS = len(SKILLS)
SYSTEM = (
    "You are a resume coach helping the resume owner prepare honestly. "
    "Use ONLY the supplied matched and not-mentioned skill lists. A mention is "
    "not proof of proficiency; a missing mention is not proof of missing ability. "
    "Offer practical, truthful improvements and interview practice. Do not invent "
    "qualifications, personal details, hiring decisions, ATS scores, or new facts. "
    "Do not change or estimate the deterministic coverage score. "
    "Return ONLY a JSON object with keys summary (string), actions (array of "
    "1 to 4 strings), questions (array of 1 to 3 strings). Keep it concise."
)


class CoachInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    matched: list[str] = Field(max_length=MAX_SKILLS)
    not_mentioned: list[str] = Field(max_length=MAX_SKILLS)

    @field_validator("matched", "not_mentioned")
    @classmethod
    def known_skills(cls, values):
        if len(values) != len(set(values)) or any(value not in SKILLS for value in values):
            raise ValueError("Only distinct supported skill names are allowed.")
        return values

    @model_validator(mode="after")
    def disjoint(self):
        if set(self.matched) & set(self.not_mentioned):
            raise ValueError("A skill cannot be both matched and not mentioned.")
        if not self.matched and not self.not_mentioned:
            raise ValueError("Analyze a job with supported skills first.")
        return self


class CoachOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    summary: str = Field(min_length=1, max_length=700)
    actions: list[str] = Field(min_length=1, max_length=4)
    questions: list[str] = Field(min_length=1, max_length=3)

    @field_validator("actions", "questions")
    @classmethod
    def bounded_items(cls, values):
        if any(not item.strip() or len(item) > 400 for item in values):
            raise ValueError("Coaching items must be concise and nonempty.")
        return values


class CoachUnavailable(Exception):
    pass


class CoachBusy(Exception):
    pass


def settings():
    """No model is used until a server operator explicitly configures one."""
    provider = os.getenv("LLM_PROVIDER", "").strip().lower()
    model = os.getenv("LLM_MODEL", "").strip()
    if provider == "ollama" and model and re.fullmatch(r"[A-Za-z0-9._:/-]{1,100}", model) and not model.endswith("-cloud") and not model.endswith(":cloud"):
        return provider, model
    if provider == "gemini" and model and re.fullmatch(r"[A-Za-z0-9._-]{1,100}", model) and os.getenv("GEMINI_API_KEY"):
        return provider, model
    if provider == "groq" and model and re.fullmatch(r"[A-Za-z0-9._/-]{1,100}", model) and os.getenv("GROQ_API_KEY"):
        return provider, model
    return None


def status():
    cfg = settings()
    return {"enabled": bool(cfg), "provider": cfg[0] if cfg else None, "model": cfg[1] if cfg else None}


_requests = deque()
_lock = threading.Lock()
_slot = threading.BoundedSemaphore(1)


def _reserve():
    """Conservative in-process request limits; not a billing guarantee."""
    with _lock:
        now = time.monotonic()
        while _requests and now - _requests[0] >= 86400:
            _requests.popleft()
        if len(_requests) >= 20 or sum(now - t < 60 for t in _requests) >= 4:
            raise CoachBusy("Coaching quota reached. Please try again later.")
        _requests.append(now)


def _post(url, payload, headers=None):
    request = Request(
        url, data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", **(headers or {})},
        method="POST",
    )
    try:
        with urlopen(request, timeout=60) as response:
            raw = response.read(262145)
            if len(raw) > 262144:
                raise CoachUnavailable("Model response was too large.")
            return json.loads(raw)
    except HTTPError as exc:
        messages = {
            400: "The model rejected the request parameters (HTTP 400).",
            401: "The model provider rejected the API key (HTTP 401).",
            403: "The model provider denied access (HTTP 403).",
            404: "The configured model or endpoint is unavailable (HTTP 404).",
            429: "The model provider rate or usage limit was reached (HTTP 429).",
        }
        raise CoachUnavailable(messages.get(exc.code, f"The model provider returned HTTP {exc.code}.")) from exc
    except (URLError, TimeoutError, ValueError, OSError) as exc:
        # Never leak provider errors, access keys, or request data to clients.
        raise CoachUnavailable("The configured model did not respond successfully.") from exc


def _groq_status_message(exc):
    """Map provider failures to fixed messages; never expose their raw body."""
    messages = {
        400: "The model rejected the request parameters (HTTP 400).",
        401: "The model provider rejected the API key (HTTP 401).",
        403: "The model provider denied access (HTTP 403).",
        404: "The configured model or endpoint is unavailable (HTTP 404).",
        429: "The model provider rate or usage limit was reached (HTTP 429).",
    }
    message = messages.get(exc.status_code, "The model provider could not complete the request.")
    if exc.status_code != 403:
        return message
    raw = exc.response.content
    if len(raw) > 8192:
        return message
    try:
        body = json.loads(raw)
    except (ValueError, TypeError):
        return "The model provider denied access (HTTP 403; non-JSON response)."
    error = body.get("error") if isinstance(body, dict) else None
    code = error.get("code") if isinstance(error, dict) else None
    if code == "model_permission_blocked_org":
        return "Groq blocked this model in the organization settings (HTTP 403)."
    if code == "model_permission_blocked_project":
        return "Groq blocked this model in the project settings (HTTP 403)."
    return message


def _generate_groq(model, prompt):
    # Import only when configured so other providers do not depend on this SDK.
    import groq
    import httpx

    payload = {
        "model": model,
        "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": prompt}],
        "temperature": 0.2,
        "max_completion_tokens": 1200,
        "response_format": {"type": "json_object"},
        "stream": False,
    }
    if model.startswith("openai/gpt-oss-"):
        payload["reasoning_effort"] = "low"
    try:
        with groq.Groq(
            api_key=os.environ["GROQ_API_KEY"],
            base_url="https://api.groq.com",
            timeout=60.0,
            max_retries=0,
        ) as client:
            # Stream the HTTP body to bound successful responses, not model tokens.
            with client.chat.completions.with_streaming_response.create(**payload) as response:
                raw = bytearray()
                for chunk in response.iter_bytes(chunk_size=65536):
                    raw.extend(chunk)
                    if len(raw) > 262144:
                        raise CoachUnavailable("Model response was too large.")
                result = json.loads(raw)
        choice = result["choices"][0]
        if choice.get("finish_reason") == "length":
            raise CoachUnavailable("The model response was incomplete. Please try again later.")
        content = choice["message"]["content"]
        if not isinstance(content, str) or not content.strip():
            raise CoachUnavailable("The model returned an invalid coaching response.")
        return content
    except (groq.APITimeoutError, httpx.TimeoutException):
        raise CoachUnavailable("The model provider did not respond before the timeout.") from None
    except (groq.APIConnectionError, httpx.RequestError):
        raise CoachUnavailable("The server could not connect to the model provider.") from None
    except groq.APIStatusError as exc:
        raise CoachUnavailable(_groq_status_message(exc)) from None
    except groq.APIError:
        raise CoachUnavailable("The configured model did not respond successfully.") from None
    except (KeyError, IndexError, TypeError, ValueError, AttributeError):
        raise CoachUnavailable("The model returned an invalid coaching response.") from None


def _generate(provider, model, evidence):
    prompt = json.dumps({"matched_skills": evidence.matched, "not_mentioned_skills": evidence.not_mentioned})
    if provider == "ollama":
        response = _post("http://127.0.0.1:11434/api/chat", {
            "model": model,
            "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": prompt}],
            "stream": False,
            "format": CoachOutput.model_json_schema(),
            "options": {"temperature": 0.2, "num_predict": 650},
        })
        return response["message"]["content"]
    if provider == "groq":
        return _generate_groq(model, prompt)
    response = _post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        {"systemInstruction": {"parts": [{"text": SYSTEM}]},
         "contents": [{"role": "user", "parts": [{"text": prompt}]}],
         "generationConfig": {"temperature": 0.2, "maxOutputTokens": 1024, "responseMimeType": "application/json"}},
        {"x-goog-api-key": os.environ["GEMINI_API_KEY"]},
    )
    return "".join(p.get("text", "") for p in response["candidates"][0]["content"]["parts"] if not p.get("thought"))


def coach(evidence: CoachInput):
    cfg = settings()
    if not cfg:
        raise CoachUnavailable("LLM coaching is not configured. Keyword matching is still available.")
    if not _slot.acquire(blocking=False):
        raise CoachBusy("Another coaching request is running. Please try again shortly.")
    try:
        _reserve()
        try:
            raw = _generate(*cfg, evidence)
            output = CoachOutput.model_validate_json(raw)
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            raise CoachUnavailable("The model returned an invalid coaching response.") from exc
        return {"provider": cfg[0], "model": cfg[1], "coaching": output.model_dump()}
    finally:
        _slot.release()
