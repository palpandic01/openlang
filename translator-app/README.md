# OpenLang — Live API Translator (Flask + Render Ready)

A calm, full-screen **English ↔ French** translator built with **Python Flask**, **HTML/CSS/vanilla JS**, and a live **Translation API** (MyMemory REST API by default with zero API key needed, plus optional LibreTranslate and OCR.space support).

Created by palpandi.

## Folder Structure
```text
translator-app/
├── app.py
├── requirements.txt
├── runtime.txt
├── Procfile
├── render.yaml
├── .env.example
├── templates/
│   └── index.html
├── static/
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── app.js
└── README.md
```

## Deploy to Render (Free Tier)

1. Upload the **`translator-app/`** folder to a GitHub repository.
2. Go to [render.com](https://render.com) → **New** → **Web Service** and connect your repo.
3. Render automatically reads `render.yaml`, or use these settings manually:
   - **Environment:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 120`
   - **Health Check Path:** `/health`
4. Optional Environment Variables (not required to start translating):
   - `MYMEMORY_EMAIL` — your email to boost free daily translation quota
   - `LIBRETRANSLATE_URL` — custom LibreTranslate URL (used first if set)
   - `LIBRETRANSLATE_API_KEY` — key for your LibreTranslate endpoint
   - `OCR_SPACE_API_KEY` — free key from ocr.space to enable cloud OCR on Render
5. Click **Create Web Service** and open your live Render URL!

## Run Locally (Windows)

```cmd
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5000` in your browser.
