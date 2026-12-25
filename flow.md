# RaayLens — Complete Flow Explained Simply

**What is RaayLens?**  
Imagine you sell or manage wireless earbuds on online stores like Amazon and Flipkart. Hundreds of customers leave reviews in English, Hindi, and Hinglish. Reading all of them one by one takes hours.  
**RaayLens** collects those reviews automatically (only when the website permits it), saves them cleanly without duplicates, uses AI to find what customers are complaining about or praising (like *battery life*, *call quality*, *sound*), and shows you charts where **clicking any complaint bar shows the exact customer reviews behind that number**.

> [!NOTE]
> **What is built today vs. what comes next:**  
> Right now, the **Database Models**, **Review Cleaner (Normalizer)**, **Duplicate-Free Storage**, and **Safe Web Scraper (with block detection)** are built and tested. The **Express API routes** (Day 4), **AI Analyzer** (Days 5–6), **Metrics Calculator** (Day 7), and **React Dashboard screens** (Days 8–9) are the upcoming steps from [RaayLens_Execution_Plan.md](file:///c:/dev/RaayLens/RaayLens_Execution_Plan.md) and are marked clearly below.

---

## 1. The Big Picture (How the 3 Parts Work Together)

Think of RaayLens like a restaurant:

| Folder | Role | Real-Life Analogy | What It Does |
|---|---|---|---|
| **Frontend** | The Menu & Dining Table | What the user sees in the browser | Shows product pages, progress bars, charts, and review lists (React). |
| **Backend** | The Restaurant Manager | Takes orders & checks the kitchen status | Receives requests from the user, creates jobs in the database, tells Python to start working, and serves saved results (Node.js + Express). |
| **AI_layer** | The Researcher & Analyst | Collects ingredients, cleans them, and prepares insights | Opens permitted product pages, stops if blocked, cleans reviews, saves them to MongoDB, and (in later steps) runs AI + math (Python). |
| **MongoDB** | The Filing Cabinet | Shared notebook used by both Backend and AI_layer | Stores products, reviews, background jobs, and final insights in one shared database. |

```mermaid
flowchart TD
  U["User in Browser (Frontend)"] -->|"1. Adds product & store link"| B["Backend (Node.js & Express)"]
  B -->|"2. Saves product & creates a Job"| DB[("MongoDB Filing Cabinet")]
  B -->|"3. Asks Python to run the Job"| PY["AI_layer (Python)"]

  PY --> G{"4. URL Safety Check (url_guard)"}
  G -->|"Unsafe / Unapproved site"| STOP1["Stop immediately & mark Error"]
  G -->|"Approved store link"| F["5. Open webpage (Playwright)"]

  F --> BLK{"6. Did site block us? (access_detector)"}
  BLK -->|"Login / CAPTCHA / 403 / 429"| STOP2["Stop! Do NOT scrape or bypass. Mark Restricted"]
  BLK -->|"Page opened normally"| PARSE["7. Read each review card (html_parser)"]

  PARSE --> NORM["8. Clean text, rating & date (review_normalizer)"]
  NORM --> SAVE["9. Save without duplicates (review_repository)"]
  SAVE --> DB

  DB -->|"10. Upcoming (Days 5-7): AI labels & complaint counts"| INS["Saved Insights"]
  INS -->|"11. Upcoming (Days 8-9): Charts & clickable reviews"| U
```

---

## 2. Step-by-Step Detailed Flow

Let's walk through every single step from start to finish in plain words.

---

### Step 1: You Register a Product and Its Store Link
**Goal:** Keep all information about one exact product (for example, *"RaayLens Buds, Model RL-100, Matte Black"*) organized in one place.

- In MongoDB, there is a collection (think of a folder in the filing cabinet) called **`products`**, defined in [model.product.js](file:///c:/dev/RaayLens/Backend/src/models/model.product.js).
- Inside that product, we store a list of **`listings`** — one for Amazon, one for Flipkart, etc.
- Each listing has:
  - Its own unique ID (`_id`)
  - Which store it belongs to (`amazon`, `flipkart`, etc.)
  - The product webpage link (`url`)
  - Its current access status (`pending`, `accessible`, `restricted`, `no_reviews`, `partial`, or `error`)
  - How many reviews were collected last time (`lastSampleSize`) and when (`lastCollectedAt`).

**Why put listings inside the product?**  
So later, when you compare Amazon reviews vs. Flipkart reviews for the exact same earbuds variant, RaayLens already knows they belong to the same product.

---

### Step 2: Check If the Link Is Safe Before Visiting It *(Already Built)*
**File:** [AI_layer/scrapers/url_guard.py](file:///c:/dev/RaayLens/AI_layer/scrapers/url_guard.py)  
**Goal:** Never let the scraper visit dangerous, fake, or internal network links.

Before opening any webpage, `validate_scrape_url` acts like a security guard at the gate:
1. Checks that the link starts with `http://` or `https://` (blocks things like `file://`).
2. Checks that the website name is on the **approved list** in [config/settings.py](file:///c:/dev/RaayLens/AI_layer/config/settings.py) (for example: `amazon.in`, `www.amazon.in`, `flipkart.com`, `www.flipkart.com`).
3. Blocks local/private addresses like `localhost`, `127.0.0.1`, or internal office IP addresses (`192.168.x.x`, `10.x.x.x`).
4. Even if the website tries to **redirect** us to another page, `validate_redirect_url` checks the new destination with the exact same rules.

If the link fails any of these checks, RaayLens **stops before making any internet request** and marks the listing as `error`.

---

### Step 3: Open the Webpage Safely *(Already Built)*
**File:** [AI_layer/scrapers/playwright_fetcher.py](file:///c:/dev/RaayLens/AI_layer/scrapers/playwright_fetcher.py)  
**Goal:** Load the webpage like a real browser so reviews rendered by JavaScript appear properly.

- `PlaywrightPageFetcher` opens a clean, empty headless Chromium browser (no saved personal logins or cookies).
- It loads the approved product review page and waits for the HTML content.
- If the page tries to redirect to an unapproved site or private IP, it aborts the navigation immediately.

---

### Step 4: Check If the Website Blocked Us *(Already Built)*
**File:** [AI_layer/scrapers/access_detector.py](file:///c:/dev/RaayLens/AI_layer/scrapers/access_detector.py)  
**Goal:** Respect the website. If it blocks scraping, **stop immediately and do not scrape it.**

Right after loading the page, `detect_access_block` inspects the page for warning signs:
1. **CAPTCHA / Robot Check:** Texts like *"Enter the characters you see below"*, *"Verify you are human"*, or `g-recaptcha` / `cf-turnstile`.
2. **Login Wall:** Redirected to `/ap/signin` or `/login`, or asks *"Sign in to continue"*.
3. **Access Denied:** HTTP status `401` or `403`, or *"Access Denied"* / *"You have been blocked"*.
4. **Rate Limit (Too Many Requests):** HTTP status `429` (also reads the `Retry-After` wait time if provided).

**What happens if any block is found?**
- RaayLens **stops right away**. It never tries to solve CAPTCHAs, never guesses passwords, and never bypasses blocks.
- If 0 reviews were collected, it marks the listing's `accessStatus` as **`restricted`** and shows a clear message explaining why.
- If page 1 worked and page 2 got blocked, it **saves the reviews from page 1**, marks the run **`partial`**, and stops cleanly.

---

### Step 5: Read Each Review One by One *(Already Built)*
**File:** [AI_layer/scrapers/html_parser.py](file:///c:/dev/RaayLens/AI_layer/scrapers/html_parser.py)  
**Goal:** Pull out each review cleanly without mixing up one person's rating with another person's comment.

`parse_reviews_html` reads the HTML page using BeautifulSoup:
1. First checks if the page explicitly says **"No reviews yet"** or **"0 customer reviews"**.
   - If yes: marks the listing as `no_reviews`, saves `0`, and skips AI completely.
2. Checks if review boxes (`cards`) exist on the page.
   - If the website changed its layout and no review boxes are found: stops with **`Could not read reviews`** (`error`) and **keeps your older saved reviews safe** without wiping out previous numbers.
3. Loops through **one review box at a time** and reads strictly from inside that box:
   - The store's review ID (if available, e.g., `R01`)
   - The review text
   - The star rating (e.g., `3.0 out of 5 stars` -> `3`)
   - The review date (e.g., `Reviewed in India on 1 December 2026` -> `2026-12-01`)
4. Looks for a **"Next page"** link so the scraper can move to page 2, 3, etc., up to the safety limit (`MAX_REVIEWS` / `MAX_SCRAPE_PAGES`).

---

### Step 6: Clean and Standardize Every Review *(Already Built)*
**File:** [AI_layer/normalizers/review_normalizer.py](file:///c:/dev/RaayLens/AI_layer/normalizers/review_normalizer.py)  
**Goal:** Make sure every review looks neat and follows strict rules before entering the database.

`normalize_review_record` cleans each review:
- **Text (`normalize_text`):** Trims extra spaces and blank lines, keeps English, Hindi (`आवाज़ बहुत अच्छी है।`), and Hinglish (`Battery bahut jaldi khatam hoti hai.`) completely intact. If a review has empty text, it is rejected.
- **Rating (`normalize_rating`):** If a star rating is missing, keeps it as `null` (empty) instead of guessing `0`. If present, checks that it is between `1` and `5`.
- **Date (`normalize_review_date`):** Checks that the date is a real date (`YYYY-MM-DD`) and converts it to a standard database date, or keeps `null` if missing.
- **Text Fingerprint (`compute_content_hash`):** Creates a unique SHA-256 "fingerprint" of the cleaned review text. If even one word in the review text changes later, this fingerprint changes too.

---

### Step 7: Save to MongoDB Without Duplicates *(Already Built)*
**Files:** [AI_layer/repositories/review_repository.py](file:///c:/dev/RaayLens/AI_layer/repositories/review_repository.py) & [Backend/src/models/model.review.js](file:///c:/dev/RaayLens/Backend/src/models/model.review.js)  
**Goal:** Running the scraper again on the same product must **never** create duplicate reviews or waste AI credits.

When `save_normalized_reviews` saves a review into the **`reviews`** collection, it checks 4 cases:

1. **Brand-new review (with a store ID like `R01`):**  
   Saves it as a new document and marks `analysisStatus = "pending"` so the AI will read it later.
2. **Same review scraped again, nothing changed:**  
   Sees the matching `(listingId, externalReviewId)` and identical `contentHash` -> **skips it completely**. Zero duplicates, zero AI cost.
3. **Same review scraped again, only the star rating or date changed:**  
   Updates the rating/date, marks metrics for recalculation, and **keeps the existing AI labels** (no need to pay Groq to re-read identical text).
4. **Same review scraped again, the customer edited their text:**  
   Sees that `contentHash` changed -> updates the text, clears old AI labels, and sets `analysisStatus = "pending"` so the AI re-reads the updated comment.

**Special Safety Rule — What if a store does NOT provide a review ID?**  
Suppose two different customers both only wrote `"Good product."` and the store gave no review ID.  
RaayLens **never merges them together** just because the words look identical. It saves both reviews separately and sets `uncertainMatch = true` so a human can review them if needed.

---

### Step 8: Tracking Background Work *(Database Model Ready, API Coming in Day 4)*
**File:** [Backend/src/models/model.job.js](file:///c:/dev/RaayLens/Backend/src/models/model.job.js)  
**Goal:** Scraping and AI take time, so the user shouldn't have to stare at a frozen screen.

- Every time you click **"Refresh"** on a product listing, the Backend will create a **`Job`** record in MongoDB (`jobs` collection).
- This record tracks:
  - What stage it is in (`queued` -> `collecting` -> `analyzing` -> `aggregating` -> `completed` / `restricted` / `paused` / `failed`).
  - Live counters (`savedCount`, `analyzedCount`, `pendingCount`, `flaggedCount`).
  - Which AI batches have already finished (`completedBatchIds`), so if the server restarts mid-way, it can resume from where it stopped instead of restarting from zero.

---

### Step 9: AI Reads Reviews in Small Batches *(Planned for Days 5–6)*
**Goal:** Turn raw customer comments into structured tags without hallucinating or blowing through API limits.

1. Python loads reviews where `analysisStatus == "pending"` in small batches (5 reviews at a time).
2. Before sending text to the AI (Groq via LangChain), personal info like emails or phone numbers is removed.
3. The AI returns a structured answer for each review:
   - **Overall sentiment:** `positive`, `negative`, `neutral`, or `mixed` (e.g., *"Calls sound clear, but battery lasts 2 hours"* = `mixed`).
   - **Features mentioned:** e.g., `call quality` (`positive`), `battery life` (`negative`).
   - **Exact quote (excerpt):** verified against the real review text so the AI can't invent quotes.
   - **Feature requests:** if the customer asked for something new.
4. A workflow manager (LangGraph) saves each completed batch to MongoDB immediately. If Groq hits a rate limit, it pauses cleanly and resumes only the unfinished reviews later.

---

### Step 10: Count Complaints & Save Insights *(Planned for Day 7)*
**File:** [Backend/src/models/model.insight.js](file:///c:/dev/RaayLens/Backend/src/models/model.insight.js)  
**Goal:** Do exact math (using Pandas, not AI guessing) and link every number back to its proof.

- Counts how many **distinct reviews** complained about each feature (for example: if one review mentions "battery" twice, it is still counted as **1 customer complaining about battery**, not 2).
- Calculates the average star rating from valid ratings in the sample.
- Saves the final summary into the **`insights`** collection along with **`supportingReviewIds`** — the exact list of review IDs behind every complaint count.

---

### Step 11: View the Dashboard & Click Any Chart *(Planned for Days 8–9)*
**Goal:** Let the product manager get answers in seconds.

- When you open a product in the React Frontend, the Backend simply reads the saved `insights` and `reviews` from MongoDB — **opening the dashboard uses zero AI credits**.
- You see:
  - Coverage & access status per store (so if one store is `restricted`, the other store's data is still usable).
  - Average rating & sentiment split.
  - Top complaint bar chart (e.g., *Battery life: 3 of 5 reviews (60%)*).
- **Click any bar** (like *Battery life*) -> opens the exact reviews that caused that count, with the matching quote highlighted.

---

## 3. Quick Map of Where Everything Lives

### `Backend/` (Node.js + Express + Mongoose)
- [Backend/src/config/db.js](file:///c:/dev/RaayLens/Backend/src/config/db.js) — Connects Node.js to MongoDB.
- [Backend/src/utils/objectId.js](file:///c:/dev/RaayLens/Backend/src/utils/objectId.js) — Converts text IDs from web requests into MongoDB `ObjectId`s safely.
- [Backend/src/models/model.product.js](file:///c:/dev/RaayLens/Backend/src/models/model.product.js) — Product + store listings structure.
- [Backend/src/models/model.review.js](file:///c:/dev/RaayLens/Backend/src/models/model.review.js) — Individual review + AI label structure & duplicate-prevention index.
- [Backend/src/models/model.job.js](file:///c:/dev/RaayLens/Backend/src/models/model.job.js) — Background job progress structure.
- [Backend/src/models/model.insight.js](file:///c:/dev/RaayLens/Backend/src/models/model.insight.js) — Final summary metrics & supporting review IDs structure.
- [Backend/src/models/model.index.js](file:///c:/dev/RaayLens/Backend/src/models/model.index.js) — Loads all 4 models together and syncs database indexes.

### `AI_layer/` (Python Scraping, Cleaning & AI)
- [AI_layer/config/settings.py](file:///c:/dev/RaayLens/AI_layer/config/settings.py) — Central settings (database link, approved store domains, page limits).
- [AI_layer/database/](file:///c:/dev/RaayLens/AI_layer/database/__init__.py) — MongoDB connection, index creation, and ID conversion matching Backend.
- [AI_layer/normalizers/review_normalizer.py](file:///c:/dev/RaayLens/AI_layer/normalizers/review_normalizer.py) — Cleans review text (English/Hindi/Hinglish), validates ratings & dates, and builds text fingerprints.
- [AI_layer/repositories/](file:///c:/dev/RaayLens/AI_layer/repositories/__init__.py) — Reads/writes products, listings, and duplicate-free reviews in MongoDB.
- [AI_layer/scrapers/url_guard.py](file:///c:/dev/RaayLens/AI_layer/scrapers/url_guard.py) — Blocks unsafe, unapproved, or internal URLs.
- [AI_layer/scrapers/playwright_fetcher.py](file:///c:/dev/RaayLens/AI_layer/scrapers/playwright_fetcher.py) — Opens approved webpages in a clean browser.
- [AI_layer/scrapers/access_detector.py](file:///c:/dev/RaayLens/AI_layer/scrapers/access_detector.py) — Stops scraping immediately on login walls, CAPTCHAs, or blocks.
- [AI_layer/scrapers/html_parser.py](file:///c:/dev/RaayLens/AI_layer/scrapers/html_parser.py) — Reads one review card at a time from HTML.
- [AI_layer/scrapers/store_scraper.py](file:///c:/dev/RaayLens/AI_layer/scrapers/store_scraper.py) — Coordinates the full scraping flow from URL check -> fetch -> block check -> parse -> normalize -> save.
