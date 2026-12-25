# RaayLens — Complete Flow Explained Simply

**What is RaayLens?**  
Imagine you manage wireless headphones or earbuds sold on online stores like Amazon India or Flipkart. Hundreds of customers write reviews in English, Hindi, and Hinglish. Reading them one by one takes hours.  
**RaayLens** visits permitted product pages, collects customer reviews without duplicates, uses AI to tag what people are praising or complaining about (like *battery life*, *call quality*, *sound*, *comfort*, *connectivity*), and shows charts where **clicking any complaint bar opens the exact customer reviews behind that number**.

> [!NOTE]
> **Current Project Status:**  
> The full end-to-end pipeline—**Frontend** (React + Zustand + Recharts), **Backend** (Express + Mongoose), and **AI_layer** (FastAPI + Playwright Scraper + LangGraph + Groq)—is built and wired to **MongoDB Atlas**.  
> By design, RaayLens uses **web scraping only** (no CSV import) and **never bypasses** login walls, CAPTCHAs, or blocked websites.

---

## 1. The Big Picture (How the 3 Parts Work Together)

Think of RaayLens like a restaurant:

| Folder | Role | Real-Life Analogy | What It Does |
|---|---|---|---|
| **Frontend** | The Dining Table & Menu | What you see and click in the browser | Shows product forms, live progress bars, charts, and filtered reviews. |
| **Backend** | The Restaurant Manager | Takes your orders and brings back saved results | Talks to the browser, creates jobs in MongoDB, tells Python to start working, and serves dashboard numbers. |
| **AI_layer** | The Researcher & Analyst | Collects ingredients, cleans them, and summarizes them | Safely opens allowed store pages, stops if blocked, cleans reviews, saves them without duplicates, and runs LangGraph + Groq AI. |
| **MongoDB Atlas** | The Shared Filing Cabinet | One cloud notebook shared by Backend and AI_layer | Stores products, reviews, background jobs, and final insights. |

```mermaid
flowchart TD
  U["1. You in Browser (Frontend)"] -->|"Sends product link or clicks Scrape"| API["2. Backend (Express on port 5000)"]
  API -->|"Saves product & creates Job"| DB[("MongoDB Atlas (raaylens)")]
  API -->|"Tells Python to run Job"| PY["3. AI_layer (FastAPI on port 8000)"]

  PY --> G{"4. URL Safety Check (url_guard)"}
  G -->|"Unsafe / Unapproved site"| STOP1["Stop immediately & mark Error"]
  G -->|"Approved store link"| F["5. Open webpage (Playwright)"]

  F --> BLK{"6. Did site block us? (access_detector)"}
  BLK -->|"Login / CAPTCHA / 403 / 429"| STOP2["Stop! Do NOT scrape or bypass. Mark Restricted"]
  BLK -->|"Page opened normally"| PARSE["7. Read each review card (html_parser)"]

  PARSE --> NORM["8. Clean text, rating & date (review_normalizer)"]
  NORM --> SAVE["9. Save without duplicates (review_repository)"]
  SAVE --> DB

  DB -->|"10. Only pending reviews"| LG["11. LangGraph + Groq AI (5 reviews per batch)"]
  LG -->|"Saves each batch & counts complaints"| DB
  DB -->|"12. Reads saved results (0 AI cost)"| API
  API -->|"13. Charts & clickable reviews"| U
```

---

## 2. Step-by-Step Flow in Plain Words

### Step 1: You Add a Product in the Browser
**Where:** [ProductsPage.jsx](file:///c:/dev/RaayLens/Frontend/src/Pages/ProductsPage.jsx) → [AddProductForm.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/AddProductForm.jsx) → `POST /api/products`

- You type the product's **name**, **model**, **variant** (e.g., *boAt Rockerz Plus 435*, *Starry Night*), pick the **store** (`amazon` or `flipkart`), and paste the product link.
- The Frontend sends this through [axios.js](file:///c:/dev/RaayLens/Frontend/src/lib/axios.js) to the Backend ([product.controller.js](file:///c:/dev/RaayLens/Backend/src/controllers/product.controller.js)).
- Express saves the product and its listing inside MongoDB's **`products`** collection ([model.product.js](file:///c:/dev/RaayLens/Backend/src/models/model.product.js)).
- At this moment, counts are `0` and status is `pending` because scraping has not started yet.

---

### Step 2: You Click "Scrape & Analyze" and Watch Live Progress
**Where:** [useJobStore.js](file:///c:/dev/RaayLens/Frontend/src/Stores/useJobStore.js) → [job.controller.js](file:///c:/dev/RaayLens/Backend/src/controllers/job.controller.js) → [routes.py](file:///c:/dev/RaayLens/AI_layer/api/routes.py)

1. Clicking **Scrape & Analyze** calls `POST /api/listings/:id/refresh`.
2. Express creates a **`Job`** record in MongoDB ([model.job.js](file:///c:/dev/RaayLens/Backend/src/models/model.job.js)) and notifies Python FastAPI (`POST /internal/jobs/:id/run`) in the background, returning immediately so the browser doesn't freeze.
   - Only **one** job runs at a time in the pilot. If you click the same listing again while it's running, Express reuses that job; if another listing is busy, it tells you to wait.
3. The Frontend polls `GET /api/jobs/:id` every **5 seconds** and shows [JobProgressBanner.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/JobProgressBanner.jsx). As soon as the job finishes, pauses, or gets blocked, polling stops automatically.

---

### Step 3: Check If the Link Is Safe Before Visiting It
**Where:** [url_guard.py](file:///c:/dev/RaayLens/AI_layer/scrapers/url_guard.py)

Before opening any webpage, `validate_scrape_url` checks:
- Only `http://` or `https://` links are allowed.
- Local or private network links (`localhost`, `127.0.0.1`, `192.168.x.x`) are blocked.
- Only domains listed in `APPROVED_SCRAPE_HOSTS` in [settings.py](file:///c:/dev/RaayLens/AI_layer/config/settings.py) (`amazon.in`, `flipkart.com`) are allowed. Any redirect to another site is checked with the exact same rules.

---

### Step 4: Open the Webpage & Check If the Site Blocked Us
**Where:** [playwright_fetcher.py](file:///c:/dev/RaayLens/AI_layer/scrapers/playwright_fetcher.py) & [access_detector.py](file:///c:/dev/RaayLens/AI_layer/scrapers/access_detector.py)

1. Headless Chromium opens the page cleanly (no saved personal logins or cookies) and waits briefly if reviews load via JavaScript.
2. Immediately after loading, `detect_access_block` checks for:
   - CAPTCHA / robot challenges
   - Login walls or redirects to `/ap/signin` or `/login`
   - HTTP `401` / `403` ("Access Denied") or HTTP `429` ("Too Many Requests")
3. **If blocked:** RaayLens **stops immediately** and never tries to solve CAPTCHAs or bypass security. The listing is marked `restricted` (other stores on the same product stay usable!). If page 1 worked and page 2 got blocked, page 1's reviews are kept and marked `partial`.

---

### Step 5: Read Each Review One by One
**Where:** [html_parser.py](file:///c:/dev/RaayLens/AI_layer/scrapers/html_parser.py)

- Checks if the page explicitly says there are no reviews yet (`no_reviews` → skips AI).
- Reads **one review card at a time** so one customer's star rating or date never mixes with another customer's text.
- On Amazon, extracts clean review text from `reviewRichContentContainer` / `review-body` (skipping hidden UI text like *"Read more"*), star rating, date, and review ID.
- Ignores fake pagination links like `javascript:void(0)` or `#` so it only follows real next-page links.
- If a site changed its HTML layout and 0 written reviews can be read, it reports an error and **keeps all previously saved reviews safe**.

---

### Step 6: Clean Every Review & Save Without Duplicates
**Where:** [review_normalizer.py](file:///c:/dev/RaayLens/AI_layer/normalizers/review_normalizer.py) & [review_repository.py](file:///c:/dev/RaayLens/AI_layer/repositories/review_repository.py)

1. **Cleaning:** Trims messy spaces while keeping English, Hindi (`आवाज़ बहुत अच्छी है।`), and Hinglish intact. Rejects empty reviews, keeps missing ratings as `null` (never fake `0`), and turns dates into standard dates.
2. **Text Fingerprint (`contentHash`):** Creates a SHA-256 fingerprint of the cleaned text.
3. **Smart Duplicate-Free Saving:**
   - **New review:** Saved with `analysisStatus = "pending"`.
   - **Same review scraped again, nothing changed:** Ignored — zero duplicates and **zero AI tokens spent**.
   - **Only rating or date changed:** Updates rating/date and **keeps the old AI labels** (again, zero AI tokens spent).
   - **Customer edited their review text:** Fingerprint changed → updates text and marks `pending` so AI re-reads only that edited review.
   - **Review has no store ID:** Never merges two buyers just because both wrote *"Good product."* Saves both separately and marks `uncertainMatch = true`.

---

### Step 7: Smart, Low-Token AI Labeling (LangGraph + Groq)
**Where:** [AI_layer/ai/](file:///c:/dev/RaayLens/AI_layer/ai/__init__.py)

Once scraping saves the reviews, the LangGraph workflow ([workflow.py](file:///c:/dev/RaayLens/AI_layer/ai/workflow.py)) takes over:

1. **Load only unfinished reviews:** Picks up only reviews where `analysisStatus == "pending"`.
2. **Hide personal info & save tokens ([pii_redactor.py](file:///c:/dev/RaayLens/AI_layer/ai/pii_redactor.py), [prompt_builder.py](file:///c:/dev/RaayLens/AI_layer/ai/prompt_builder.py)):**
   - Strips emails, phone numbers, URLs, and `@usernames`.
   - Trims overly long reviews safely (`MAX_REVIEW_CHARS=600`).
   - Groups up to **5 reviews per batch** (automatically shrinking batch size if reviews are long).
   - Sends minified JSON (`{"id":"...","t":"..."}`) keeping Hindi UTF-8 compact, and uses Groq's native `json_schema` mode with `reasoning_effort="low"` ([groq_client.py](file:///c:/dev/RaayLens/AI_layer/ai/groq_client.py)) so the model doesn't waste tokens on extra prose or fail tool-calling.
3. **Check for AI mistakes ([validator.py](file:///c:/dev/RaayLens/AI_layer/ai/validator.py), [batch_analyzer.py](file:///c:/dev/RaayLens/AI_layer/ai/batch_analyzer.py)):**
   - Checks that every returned ID matches what we sent and every quoted `excerpt` actually exists in the real review text.
   - If 1 out of 5 reviews fails validation, **only that 1 failed review is retried** (saving 80% of retry tokens). If it still fails, it is marked `flagged` and kept out of chart percentages.
4. **Save after every batch & recover safely:**
   - Each batch is saved to MongoDB before the next batch begins.
   - If Groq hits a rate limit (`429`), the job pauses cleanly (`status: "paused"`) and resumes later **only on the remaining pending reviews**. If the server restarts mid-job, incomplete jobs are marked `interrupted` so they can resume without repeating finished batches.

---

### Step 8: Count Complaints & View the Interactive Dashboard
**Where:** [insight_repository.py](file:///c:/dev/RaayLens/AI_layer/repositories/insight_repository.py), [DashboardPage.jsx](file:///c:/dev/RaayLens/Frontend/src/Pages/DashboardPage.jsx), [ReviewsPage.jsx](file:///c:/dev/RaayLens/Frontend/src/Pages/ReviewsPage.jsx)

1. When all batches finish, RaayLens counts how many **distinct reviews** complained about each feature (`battery life`, `call quality`, `sound`, `comfort`, `connectivity`, `other`), computes the sample average rating, and saves the summary to MongoDB's **`insights`** collection.
2. When you open the **Dashboard**, Express reads directly from MongoDB (`GET /api/products/:id/analytics`) — **opening or filtering the dashboard uses zero Groq tokens**.
3. You can filter by **store**, **star rating**, or **date range** using [FilterBar.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/FilterBar.jsx) — those filters stay active as you move between the Dashboard and Reviews pages.
4. **Click any bar** in [ComplaintBarChart.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/ComplaintBarChart.jsx) (for example, *battery life*) → opens [ReviewsPage.jsx](file:///c:/dev/RaayLens/Frontend/src/Pages/ReviewsPage.jsx) showing the exact reviews and highlighted quotes behind that count!

---

## 3. Where Every File Lives

### `Frontend/` (React + Vite + Tailwind + Zustand + Recharts)
- [src/lib/axios.js](file:///c:/dev/RaayLens/Frontend/src/lib/axios.js) — Connects the UI to Express (`VITE_API_URL`, default `http://localhost:5000/api`).
- `src/Stores/` — [useProductStore.js](file:///c:/dev/RaayLens/Frontend/src/Stores/useProductStore.js), [useJobStore.js](file:///c:/dev/RaayLens/Frontend/src/Stores/useJobStore.js), [useAnalyticsStore.js](file:///c:/dev/RaayLens/Frontend/src/Stores/useAnalyticsStore.js).
- `src/Pages/` — [ProductsPage.jsx](file:///c:/dev/RaayLens/Frontend/src/Pages/ProductsPage.jsx), [DashboardPage.jsx](file:///c:/dev/RaayLens/Frontend/src/Pages/DashboardPage.jsx), [ReviewsPage.jsx](file:///c:/dev/RaayLens/Frontend/src/Pages/ReviewsPage.jsx).
- `src/Components/` — [Navbar.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/Navbar.jsx), [AddProductForm.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/AddProductForm.jsx), [ProductCard.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/ProductCard.jsx), [JobProgressBanner.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/JobProgressBanner.jsx), [MetricSummaryCards.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/MetricSummaryCards.jsx), [ComplaintBarChart.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/ComplaintBarChart.jsx), [SentimentPieChart.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/SentimentPieChart.jsx), [StoreComparisonTable.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/StoreComparisonTable.jsx), [FilterBar.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/FilterBar.jsx), [ReviewCard.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/ReviewCard.jsx), [StatusBadge.jsx](file:///c:/dev/RaayLens/Frontend/src/Components/StatusBadge.jsx).

### `Backend/` (Node.js + Express + Mongoose)
- [src/index.js](file:///c:/dev/RaayLens/Backend/src/index.js) & [src/app.js](file:///c:/dev/RaayLens/Backend/src/app.js) — Server entry point and Express app setup.
- [src/config/db.js](file:///c:/dev/RaayLens/Backend/src/config/db.js) & [src/utils/objectId.js](file:///c:/dev/RaayLens/Backend/src/utils/objectId.js) — MongoDB connection and ID validation.
- `src/models/` — [model.product.js](file:///c:/dev/RaayLens/Backend/src/models/model.product.js), [model.review.js](file:///c:/dev/RaayLens/Backend/src/models/model.review.js), [model.job.js](file:///c:/dev/RaayLens/Backend/src/models/model.job.js), [model.insight.js](file:///c:/dev/RaayLens/Backend/src/models/model.insight.js), [model.index.js](file:///c:/dev/RaayLens/Backend/src/models/model.index.js).
- `src/controllers/` — [health.controller.js](file:///c:/dev/RaayLens/Backend/src/controllers/health.controller.js), [product.controller.js](file:///c:/dev/RaayLens/Backend/src/controllers/product.controller.js), [job.controller.js](file:///c:/dev/RaayLens/Backend/src/controllers/job.controller.js).
- `src/routes/` — [routes.index.js](file:///c:/dev/RaayLens/Backend/src/routes/routes.index.js), [health.routes.js](file:///c:/dev/RaayLens/Backend/src/routes/health.routes.js), [product.routes.js](file:///c:/dev/RaayLens/Backend/src/routes/product.routes.js), [listing.routes.js](file:///c:/dev/RaayLens/Backend/src/routes/listing.routes.js), [job.routes.js](file:///c:/dev/RaayLens/Backend/src/routes/job.routes.js).

### `AI_layer/` (Python + FastAPI + Playwright + LangGraph + Groq)
- [main.py](file:///c:/dev/RaayLens/AI_layer/main.py) & `api/` ([routes.py](file:///c:/dev/RaayLens/AI_layer/api/routes.py), [job_runner.py](file:///c:/dev/RaayLens/AI_layer/api/job_runner.py)) — Private FastAPI service and background pipeline runner.
- `config/` ([settings.py](file:///c:/dev/RaayLens/AI_layer/config/settings.py)) & `database/` ([connection.py](file:///c:/dev/RaayLens/AI_layer/database/connection.py), [indexes.py](file:///c:/dev/RaayLens/AI_layer/database/indexes.py), [serializers.py](file:///c:/dev/RaayLens/AI_layer/database/serializers.py)) — Settings and shared MongoDB setup.
- `scrapers/` ([url_guard.py](file:///c:/dev/RaayLens/AI_layer/scrapers/url_guard.py), [playwright_fetcher.py](file:///c:/dev/RaayLens/AI_layer/scrapers/playwright_fetcher.py), [access_detector.py](file:///c:/dev/RaayLens/AI_layer/scrapers/access_detector.py), [html_parser.py](file:///c:/dev/RaayLens/AI_layer/scrapers/html_parser.py), [store_scraper.py](file:///c:/dev/RaayLens/AI_layer/scrapers/store_scraper.py)) — Safe scraping and block detection.
- `normalizers/` ([review_normalizer.py](file:///c:/dev/RaayLens/AI_layer/normalizers/review_normalizer.py)) & `repositories/` ([product_repository.py](file:///c:/dev/RaayLens/AI_layer/repositories/product_repository.py), [review_repository.py](file:///c:/dev/RaayLens/AI_layer/repositories/review_repository.py), [job_repository.py](file:///c:/dev/RaayLens/AI_layer/repositories/job_repository.py), [insight_repository.py](file:///c:/dev/RaayLens/AI_layer/repositories/insight_repository.py)).
- `ai/` ([schemas.py](file:///c:/dev/RaayLens/AI_layer/ai/schemas.py), [pii_redactor.py](file:///c:/dev/RaayLens/AI_layer/ai/pii_redactor.py), [prompt_builder.py](file:///c:/dev/RaayLens/AI_layer/ai/prompt_builder.py), [validator.py](file:///c:/dev/RaayLens/AI_layer/ai/validator.py), [groq_client.py](file:///c:/dev/RaayLens/AI_layer/ai/groq_client.py), [batch_analyzer.py](file:///c:/dev/RaayLens/AI_layer/ai/batch_analyzer.py), [graph_state.py](file:///c:/dev/RaayLens/AI_layer/ai/graph_state.py), [workflow.py](file:///c:/dev/RaayLens/AI_layer/ai/workflow.py)).

---

## 4. How to Run All 3 Servers Locally

Open **3 separate PowerShell terminals** (make sure `Backend/.env` and `AI_layer/.env` have your `MONGO_URI` and `GROQ_API_KEY`):

1. **Terminal 1 — Python AI & Scraper Service (`AI_layer`):**
   ```powershell
   Set-Location AI_layer
   .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
   ```
2. **Terminal 2 — Express Backend (`Backend`):**
   ```powershell
   Set-Location Backend
   npm run dev
   ```
3. **Terminal 3 — React Frontend (`Frontend`):**
   ```powershell
   Set-Location Frontend
   npm run dev
   ```
   Open the local URL printed by Vite (usually `http://localhost:5173`).
