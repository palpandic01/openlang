"""
OpenLang — Online English <-> French Translator backend using Flask + Translation API.
Ready for Render free-tier deployment (lightweight, fast boot, binds to $PORT).

Translation providers (tried cleanly in order):
1. Optional LibreTranslate API if LIBRETRANSLATE_URL is set in environment variables.
2. Built-in MyMemory REST API (free, no API key required; set MYMEMORY_EMAIL for higher quota).
"""

import io
import logging
import os
from typing import Dict, Optional

from flask import Flask, jsonify, render_template, request
from flask_cors import CORS
import requests

# Optional local OCR support (falls back to OCR.space API if OCR_SPACE_API_KEY is set)
try:
    from PIL import Image
    import pytesseract
    LOCAL_OCR_AVAILABLE = True
except ImportError:
    LOCAL_OCR_AVAILABLE = False

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
SUPPORTED_LANGUAGES: Dict[str, Dict[str, str]] = {
    "en": {"name": "English", "native": "English", "speech_code": "en-US"},
    "fr": {"name": "French", "native": "Français", "speech_code": "fr-FR"},
}
MAX_WORDS = 100
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB image upload limit
REQUEST_TIMEOUT_SEC = 15

MYMEMORY_API_URL = "https://api.mymemory.translated.net/get"
MYMEMORY_EMAIL = os.environ.get("MYMEMORY_EMAIL", "").strip()

LIBRETRANSLATE_URL = os.environ.get("LIBRETRANSLATE_URL", "").strip().rstrip("/")
LIBRETRANSLATE_API_KEY = os.environ.get("LIBRETRANSLATE_API_KEY", "").strip()

OCR_SPACE_URL = "https://api.ocr.space/parse/image"
OCR_SPACE_API_KEY = os.environ.get("OCR_SPACE_API_KEY", "").strip()

# ---------------------------------------------------------------------------
# Logging & Flask setup
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("openlang")

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES
CORS(app)


def count_words(text: str) -> int:
    """Count whitespace-separated words."""
    stripped = text.strip()
    return len(stripped.split()) if stripped else 0


def translate_via_libretranslate(text: str, source: str, target: str) -> Optional[str]:
    """Call optional custom LibreTranslate API when LIBRETRANSLATE_URL is configured."""
    if not LIBRETRANSLATE_URL:
        return None

    endpoint = f"{LIBRETRANSLATE_URL}/translate"
    payload = {
        "q": text,
        "source": source,
        "target": target,
        "format": "text",
    }
    if LIBRETRANSLATE_API_KEY:
        payload["api_key"] = LIBRETRANSLATE_API_KEY

    response = requests.post(endpoint, json=payload, timeout=REQUEST_TIMEOUT_SEC)
    response.raise_for_status()
    data = response.json()
    translated = str(data.get("translatedText", "")).strip()
    return translated or None


def translate_via_mymemory(text: str, source: str, target: str) -> str:
    """Call the free MyMemory Translation REST API (no API key needed)."""
    params = {
        "q": text,
        "langpair": f"{source}|{target}",
    }
    if MYMEMORY_EMAIL:
        params["de"] = MYMEMORY_EMAIL

    response = requests.get(MYMEMORY_API_URL, params=params, timeout=REQUEST_TIMEOUT_SEC)
    response.raise_for_status()
    data = response.json()

    status = int(data.get("responseStatus", 200))
    if status == 429:
        raise RuntimeError("Translation API daily limit reached. Please try again later.")
    if status != 200:
        details = str(data.get("responseDetails") or "Translation API returned an error.")
        raise RuntimeError(details)

    translated = str(data.get("responseData", {}).get("translatedText", "")).strip()
    if not translated:
        raise RuntimeError("Empty response from translation API.")
    return translated


def get_active_provider_name() -> str:
    """Return the active primary API provider label."""
    return "LibreTranslate API" if LIBRETRANSLATE_URL else "MyMemory API"


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.route("/", methods=["GET"])
def index():
    """Serve the full-screen OpenLang web UI."""
    return render_template("index.html")


@app.route("/health", methods=["GET"])
def health():
    """Health check endpoint for Render."""
    return jsonify(
        {
            "status": "ok",
            "mode": "online",
            "provider": get_active_provider_name(),
            "languages": list(SUPPORTED_LANGUAGES.keys()),
            "ocr_available": bool(OCR_SPACE_API_KEY or LOCAL_OCR_AVAILABLE),
        }
    )


@app.route("/api/languages", methods=["GET"])
def get_languages():
    """Return supported languages."""
    languages = [
        {
            "code": code,
            "name": info["name"],
            "native": info["native"],
            "speech_code": info["speech_code"],
            "installed": True,
        }
        for code, info in SUPPORTED_LANGUAGES.items()
    ]
    return jsonify(
        {
            "languages": languages,
            "provider": get_active_provider_name(),
        }
    )


@app.route("/api/translate", methods=["POST"])
def translate_text():
    """Translate text between English and French via live API."""
    try:
        payload = request.get_json(silent=True)
        if not payload:
            return jsonify({"error": "Invalid JSON request body."}), 400

        text = str(payload.get("text", "")).strip()
        source = str(payload.get("source", "")).strip().lower()
        target = str(payload.get("target", "")).strip().lower()

        if not text:
            return jsonify({"error": "Please enter some text to translate."}), 400

        words = count_words(text)
        if words > MAX_WORDS:
            return (
                jsonify(
                    {
                        "error": f"Text is too long ({words} words). Maximum is {MAX_WORDS} words."
                    }
                ),
                400,
            )

        if source not in SUPPORTED_LANGUAGES or target not in SUPPORTED_LANGUAGES:
            return (
                jsonify({"error": "Only English ('en') and French ('fr') are supported."}),
                400,
            )

        if source == target:
            return jsonify({"translation": text, "provider": get_active_provider_name()})

        # Try optional custom LibreTranslate API first, then fall back to MyMemory API
        if LIBRETRANSLATE_URL:
            try:
                translated = translate_via_libretranslate(text, source, target)
                if translated:
                    return jsonify(
                        {"translation": translated, "provider": "LibreTranslate API"}
                    )
            except Exception as exc:
                logger.warning("LibreTranslate failed, falling back to MyMemory: %s", exc)

        translated = translate_via_mymemory(text, source, target)
        return jsonify({"translation": translated, "provider": "MyMemory API"})

    except requests.Timeout:
        logger.warning("Translation API request timed out.")
        return (
            jsonify({"error": "Translation service timed out. Please try again."}),
            504,
        )
    except requests.RequestException as exc:
        logger.exception("Translation API network error: %s", exc)
        return (
            jsonify({"error": "Could not reach the translation API. Please try again."}),
            502,
        )
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 502
    except Exception as exc:
        logger.exception("Unexpected translation error: %s", exc)
        return jsonify({"error": "Translation failed. Please try again."}), 500


@app.route("/api/ocr", methods=["POST"])
def extract_text_from_image():
    """Extract English/French text from an uploaded image via OCR.space API or Tesseract."""
    if "image" not in request.files:
        return jsonify({"error": "Please upload an image file under the 'image' field."}), 400

    image_file = request.files["image"]
    if not image_file.filename:
        return jsonify({"error": "No image file selected."}), 400

    image_bytes = image_file.read()
    if not image_bytes:
        return jsonify({"error": "Uploaded image is empty."}), 400

    extracted = ""

    # 1. Try cloud OCR.space API if OCR_SPACE_API_KEY is set on Render
    if OCR_SPACE_API_KEY:
        try:
            response = requests.post(
                OCR_SPACE_URL,
                files={"file": (image_file.filename, image_bytes, image_file.mimetype or "image/png")},
                data={
                    "apikey": OCR_SPACE_API_KEY,
                    "language": "eng",
                    "OCREngine": "2",
                },
                timeout=20,
            )
            response.raise_for_status()
            data = response.json()
            if data.get("IsErroredOnProcessing"):
                err = data.get("ErrorMessage") or ["OCR API could not read this image."]
                return jsonify({"error": str(err[0])}), 400
            parsed = data.get("ParsedResults") or []
            extracted = "\n".join(item.get("ParsedText", "") for item in parsed).strip()
        except Exception as exc:
            logger.exception("OCR.space API error: %s", exc)
            return jsonify({"error": "Cloud OCR failed. Please try again or type the text."}), 502

    # 2. Otherwise try local Tesseract if installed on the server
    elif LOCAL_OCR_AVAILABLE:
        try:
            image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            extracted = pytesseract.image_to_string(image, lang="eng+fra").strip()
        except pytesseract.TesseractNotFoundError:
            return (
                jsonify(
                    {
                        "error": (
                            "Camera OCR needs OCR_SPACE_API_KEY set in Render environment variables "
                            "or Tesseract installed on the server. You can also type text below."
                        )
                    }
                ),
                501,
            )
        except Exception as exc:
            logger.exception("Local OCR error: %s", exc)
            return jsonify({"error": "Could not read text from this image."}), 500
    else:
        return (
            jsonify(
                {
                    "error": (
                        "OCR is not configured on this server. Set OCR_SPACE_API_KEY in Render "
                        "or type the text below."
                    )
                }
            ),
            501,
        )

    if not extracted:
        return jsonify({"text": "", "message": "No readable text found in the image."})

    words = extracted.split()
    truncated = False
    if len(words) > MAX_WORDS:
        extracted = " ".join(words[:MAX_WORDS])
        truncated = True

    return jsonify({"text": extracted, "truncated": truncated})


@app.errorhandler(413)
def file_too_large(_error):
    return jsonify({"error": "Image file is too large (maximum 5 MB)."}), 413


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    logger.info("Starting OpenLang API server at http://0.0.0.0:%s (%s)", port, get_active_provider_name())
    app.run(host="0.0.0.0", port=port, debug=False)
