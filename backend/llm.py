# The only file that talks to Gemini. Handles caching, retries, and JSON parsing.
import hashlib
import json
import os
import re
import time

from dotenv import load_dotenv
from google import genai

from prompts import PLAN_SYSTEM, EXECUTE_SYSTEM

load_dotenv()  # reads backend/.env

MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
_client = None  # created on first use
_cache: dict[str, str] = {}  # prompt hash -> model text


def _get_client():
    # Create the Gemini client once, and fail with a clear message if the key is missing.
    global _client
    if _client is None:
        key = os.getenv("GEMINI_API_KEY")
        if not key:
            raise RuntimeError("GEMINI_API_KEY is missing. Add it to backend/.env")
        _client = genai.Client(api_key=key)
    return _client


def _call(system: str, prompt: str, json_mode: bool) -> str:
    # Send one request, serve repeats from cache, and retry briefly on rate limits.
    key = hashlib.sha256(f"{MODEL}|{json_mode}|{system}|{prompt}".encode()).hexdigest()
    if key in _cache:
        return _cache[key]

    config = {"system_instruction": system}
    if json_mode:
        config["response_mime_type"] = "application/json"

    for attempt in range(3):
        try:
            response = _get_client().models.generate_content(
                model=MODEL, contents=prompt, config=config
            )
            text = response.text or ""
            _cache[key] = text
            return text
        except Exception as err:
            msg = str(err)
            # Free-tier rate limit: wait, then try again.
            if ("429" in msg or "RESOURCE_EXHAUSTED" in msg) and attempt < 2:
                time.sleep(15)
                continue
            raise


def generate_plan(request: str) -> str:
    # Return a Markdown plan for the request.
    return _call(PLAN_SYSTEM, request, json_mode=False)


def generate_project(request: str) -> list[dict]:
    # Return a list of {path, content} files for the request.
    text = _call(EXECUTE_SYSTEM, request, json_mode=True)
    return parse_files(text)


def parse_files(text: str) -> list[dict]:
    # Turn the model's text into a validated list of files.
    # Remove code fences if the model added them anyway.
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())
    data = json.loads(cleaned)
    files = data.get("files", []) if isinstance(data, dict) else data
    result = [
        {"path": f["path"], "content": f["content"]}
        for f in files
        if isinstance(f, dict) and f.get("path") and isinstance(f.get("content"), str)
    ]
    if not result:
        raise ValueError("The model returned no usable files")
    return result

