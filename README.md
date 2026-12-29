# Postmark — Email Spam Detection Frontend

React + TypeScript + Vite interface for the FastAPI Email Spam Detection backend. Designed with an archival paper & ink editorial layout (`Newsreader`, `IBM Plex Sans`, and `IBM Plex Mono`).

## Screens

- **01 Scanner** — Single email and batch scan modes (`POST /predict` and `POST /predict/batch`) with postal verdict stamp, class probability meters, spaCy-cleaned tokens, and matched n-gram weights.
- **02 Quarantine** — Searchable ledger backed by `data/quarantine/quarantine.csv` with full-text inspection dialog, reversible release/hold toggles, confirmed permanent delete, and CSV export.
- **03 Model Report** — Live evaluation metrics from `models/spam_model.pkl` and `models/count_vectorizer.pkl`: confusion matrix, classification report, corpus balance, top spam/ham terms, and pipeline specification.

## Run Locally

1. **Backend** (`Email Spam Detection Backend/`):
   ```powershell
   .\.venv\Scripts\uvicorn.exe src.api.app:app --reload
   ```
2. **Frontend** (`Email spam detection frontend/`):
   ```powershell
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.
