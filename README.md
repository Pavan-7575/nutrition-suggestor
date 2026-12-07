# NutriVision AI — Evidence-Aware Nutrition Coach

A clinical, multimodal nutrition web application built on **Python Flask**, **Hybrid RAG (BGE-M3 + Okapi BM25)**, and local vision intelligence using **Ollama** (`minicpm-v`).

It accepts a dietary question alongside an optional meal photo or Nutrition Facts label, retrieves authoritative clinical benchmarks, and synthesizes evidence-grounded dietary observations.

The assistant is deliberately conservative: food photos cannot establish exact portion weights, hidden oils, calories, allergens, or medical suitability. Every assessment cites its authoritative sources (USDA, FDA, WHO) and attaches a clinical limitation notice.

---

## Key Features

- **Multimodal Visual Understanding**: Reads meal photos and Nutrition Facts labels using locally hosted vision LLMs (default: `minicpm-v`, configurable via `OLLAMA_MODEL`) via Ollama.
- **Hybrid RAG Retrieval**: Combines dense semantic vector search via **BGE-M3** (`bge-m3` via Ollama `/api/embeddings`) with lexical keyword matching via **Okapi BM25**, fused through **Reciprocal Rank Fusion (RRF)**. Automatically falls back to pure BM25 if `bge-m3` or Ollama is unavailable.
- **Resilient Response Modes**: Supports `model-assisted` generation via Ollama, an `evidence-only` fallback returning retrieved references when the model is unreachable, and a deterministic `conversational` mode for greeting-only queries.
- **Clinical Evidence Grounding**: Answers are grounded directly against verified excerpts from:
  - **USDA FoodData Central** (`usda-fdc`)
  - **Dietary Guidelines for Americans** (`dietary-guidelines`)
  - **FDA Nutrition Facts Label Guidance** (`fda-label`)
  - **World Health Organization (WHO) Healthy Diet Guidelines** (`who-healthy-diet`)
- **Modern Web UI & Camera Support**: Dark-mode interface with an interactive sample preview, ephemeral in-memory chat history, quick prompt chips, image upload (JPEG, PNG, WebP), live camera capture, and inline evidence cards.
- **RESTful API**: Standardized JSON endpoint (`POST /api/analyze`) with Pillow-based image validation and structured error handling.
- **100% Local & Private**: Runs completely on your machine with Ollama. Zero external API keys, zero token fees, and no persistent user accounts or server-side image storage.
- **CI Automated Quality**: Continuous integration via GitHub Actions enforcing strict linting (`ruff`) and automated unit tests.

---

## Architecture

```text
User Input (Optional Image + Dietary Question)
       │
       ├──► Greeting Guardrail (when no image is attached) ──► Conversational Reply
       │
       ├──► Hybrid RAG Search (nutrition_coach/services/rag.py)
       │      ├─► BM25 Lexical Keyword Matching
       │      ├─► BGE-M3 Semantic Vector Embeddings (via Ollama /api/embeddings)
       │      └─► Reciprocal Rank Fusion (RRF) ──► Top Cited Passages (BM25 fallback if unavailable)
       │
       └──► Local Vision Generator (nutrition_coach/services/ollama_generator.py)
              └─► Ollama /api/chat (minicpm-v) + Grounded System Prompt
                     │
                     ▼
       Structured Assessment + Evidence Citations + Safety Disclaimer
```

---

## Prerequisites

1. **Python 3.11+**
2. **Ollama installed**: [Download Ollama](https://ollama.com/download)
   - Pull the vision model (default `minicpm-v`):
     ```powershell
     ollama pull minicpm-v
     ```
   - Pull the embedding model for Hybrid RAG semantic retrieval (optional—falls back to BM25 if omitted):
     ```powershell
     ollama pull bge-m3
     ```

---

## Installation & Running

1. **Clone the repository**:
   ```powershell
   git clone https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
   cd "nutrition suggestor"
   ```

2. **Create and activate a virtual environment**:
   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```

3. **Install dependencies**:
   ```powershell
   python -m pip install -r requirements-dev.txt
   ```

4. **Configure environment variables** *(optional)*:
   ```powershell
   Copy-Item .env.example .env
   ```
   Edit `.env` as needed (defaults work out of the box with local Ollama):

   | Variable | Default | Description |
   | :--- | :--- | :--- |
   | `FLASK_SECRET_KEY` | `development-only-change-me` | Flask session secret key. |
   | `FLASK_DEBUG` | `false` | Enables Flask debug mode when set to `true`. |
   | `MAX_UPLOAD_MB` | `8` | Maximum allowed image upload size in megabytes. |
   | `OLLAMA_HOST` | `http://localhost:11434` | Base URL of the local Ollama server. |
   | `OLLAMA_MODEL` | `minicpm-v` | Ollama model name used for vision and text generation. |

5. **Launch the Flask application**:
   ```powershell
   python app.py
   ```

Open your browser at **`http://localhost:5000`**.

---

## REST API Specification

### `POST /api/analyze`
Accepts `multipart/form-data`:

| Field | Type | Description |
| :--- | :--- | :--- |
| `question` | String *(required)* | Dietary query (up to 2,000 characters). |
| `image` | File *(optional)* | JPEG, PNG, or WebP image (up to `MAX_UPLOAD_MB`, default 8 MB). |

#### Example Request:
```bash
curl -F "question=How balanced is this meal?" -F "image=@meal.jpg" http://localhost:5000/api/analyze
```

#### Example Response (`200 OK`):
```json
{
  "question": "How balanced is this meal?",
  "assessment": "The meal contains salmon and vegetables. While protein and fiber are present, exact portion sizes and calorie totals cannot be determined from an image alone...",
  "mode": "model-assisted",
  "image_received": true,
  "evidence": [
    {
      "id": "dietary-guidelines",
      "title": "Dietary Guidelines for Americans: dietary patterns",
      "url": "https://www.dietaryguidelines.gov/",
      "excerpt": "Healthy dietary patterns emphasize vegetables, fruits, whole grains...",
      "score": 0.033
    }
  ],
  "limitations": [
    "Nutrition information and any image-based observations are approximate. An image cannot reliably establish portions, ingredients, or medical suitability. For medical or precise dietary guidance, consult a qualified clinician or dietitian."
  ]
}
```

#### Response Modes & Error Codes:
- `mode`: `"model-assisted"` (Ollama responded), `"evidence-only"` (Ollama unreachable; retrieved evidence returned), or `"conversational"` (greeting without an image).
- `400 Bad Request`: Missing or overlong `question` (> 2,000 chars), empty/unreadable image, or unsupported image format.
- `413 Payload Too Large`: Uploaded file exceeds `MAX_UPLOAD_MB`.

---

## Testing & Quality Checks

Run linting checks and test suites locally:

```powershell
# Run Ruff linter (enforced by GitHub Actions CI)
python -m ruff check .

# Run unit tests
python -m unittest discover -s tests -v
```

---

## Project Structure

```text
├── app.py                          # Flask application entry point
├── .env.example                    # Sample environment configuration
├── .github/workflows/ci.yml        # GitHub Actions CI (ruff + unittest)
├── nutrition_coach/
│   ├── config.py                   # Environment settings & application configuration
│   ├── routes.py                   # Web and JSON API routes
│   ├── data/
│   │   └── knowledge_base.json     # Curated USDA, FDA, and WHO reference documents
│   └── services/
│       ├── analysis.py             # Orchestration between RAG and vision generation
│       ├── image_processing.py     # Image validation (Pillow) and base64 encoding
│       ├── ollama_generator.py     # Ollama API client (minicpm-v)
│       └── rag.py                  # Hybrid RAG engine (Okapi BM25 + BGE-M3 + RRF)
├── templates/                      # Flask HTML5 template
├── static/                         # CSS styles and client-side JavaScript
├── tests/                          # Automated unit tests
├── requirements.txt                # Runtime dependencies
└── requirements-dev.txt            # Development & CI dependencies (ruff)
```

---

## Medical & Clinical Disclaimer

NutriVision AI provides educational nutrition information grounded in public health standards. It does not provide medical diagnoses, treatment plans, or clinical prescriptions. Visual observations are approximate estimates and should not replace advice from a registered dietitian or healthcare provider.
