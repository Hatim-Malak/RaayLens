# RaayLens MVP execution plan

**Project:** [Hatim-Malak/RaayLens](https://github.com/Hatim-Malak/RaayLens)  
**Goal:** A product manager can select a product, see its most frequent complaints across stores and open the reviews behind each count.

## Start here — your first working session

**First, get five written reviews into a consistent format.** Every other part of the app depends on knowing what data you can collect. Use one product, such as a single model of wireless earbuds, throughout development.

1. [ ] Open the existing repository. Run `git status` and check the scripts in the frontend and backend package files. Keep the existing folders. Create a working branch with `git switch -c feat/review-collection` if it does not already exist.
2. [ ] Pick one product page you have permission to collect from. Record the store, exact variant, URL, permitted collection method and available review fields. Check whether written reviews are accessible without a login.
3. [ ] Add the Python service using the setup below. Create a small script called `python-service/probe.py`. Start with one page and no pagination. Load it with Playwright, parse the rendered HTML with BeautifulSoup and print five review records as JSON.
4. [ ] Check each record against the page. Verify that the text, rating, date and review ID belong to the same review. Leave unavailable optional fields empty.
5. [ ] If you cannot get a permitted page today, build the CSV reader using the sample below. Label it as test data. Keep live collection as an open task and continue with storage and analysis.

**First demonstration:** Run the script twice. Show the same five IDs and texts, or a clear access status. You do not need a dashboard or a Groq call to pass this first check.

## Build order

This is a proposed 10-working-day schedule for one developer. Move to the next step when the check passes. Marketplace access can take longer than the coding work.

| Day | Build | End-of-day check |
|---|---|---|
| 1 | Source access test and Python setup | Five normalized records or a working test import with the access blocker documented |
| 2 | MongoDB collections and CSV import | Import the same file twice without duplicates |
| 3 | First permitted scraper and manual refresh | Collect a small sample or return a precise failure status |
| 4 | Express, FastAPI and job status | Submit a job and follow it through the API |
| 5 | One Groq batch with LangChain | Five review IDs produce five validated results |
| 6 | LangGraph and recovery | Resume after an interrupted batch |
| 7 | Pandas metrics and Express read APIs | Verify complaint counts by hand |
| 8 | React product and progress screens | Start and revisit a job from the browser |
| 9 | Dashboard, review list and second store | Click a chart to see the exact reviews it counts |
| 10 | Test, document and demonstrate | Run the release checklist from a fresh start |

**Pilot limits:** One internal team, one active job, up to 100 written reviews per listing per run and five short reviews per AI request initially. Adjust after observing actual Groq usage. Defer Redis, BullMQ, vector search, chat, alerts and scheduled collection.

## Architecture

```mermaid
flowchart TD
  UI["React, Tailwind CSS and Recharts"] <-->|"Product link, progress and results"| API["Node.js and Express"]
  API <-->|"Jobs and saved results"| DB[("MongoDB")]
  API -->|"Start job by ID"| PY["Python FastAPI"]
  PY --> SRC{"Review source"}
  SRC -->|"Permitted page"| WEB["Playwright and BeautifulSoup"]
  SRC -->|"Authorized file"| CSV["CSV reader"]
  WEB --> CLEAN["Validate and deduplicate"]
  CSV --> CLEAN
  CLEAN -->|"Save reviews"| DB
  CLEAN -->|"New or changed IDs"| GRAPH["LangGraph"]
  GRAPH <-->|"Read reviews and save progress"| DB
  GRAPH <-->|"Redacted text and labels"| AI["LangChain and Groq"]
  GRAPH -->|"Validated labels"| METRICS["Pandas"]
  METRICS -->|"Counts and supporting IDs"| DB
```

The browser talks only to Express. FastAPI runs collection and analysis in the background. Express reads the latest successful results from MongoDB, so reopening a product does not consume Groq quota.

## Day 1 — Set up the project

Paths below are suggestions. The existing frontend and backend folders were reported as created, but the repository contents were unavailable for inspection. Match their actual names and package manager. Do not scaffold a second React or Express app.

| Location | Responsibility |
|---|---|
| `frontend/src/pages/` | Products, dashboard and review list in JavaScript and JSX |
| `frontend/src/services/api.js` | Express requests, polling and filters |
| `backend/src/models/` | Mongoose models and indexes |
| `backend/src/routes/` | Product, listing, job and analytics endpoints |
| `python-service/main.py` | Private FastAPI routes and background task |
| `python-service/collectors/` | Store-specific parser, CSV reader and common validation |
| `python-service/ai/` | Groq client, Pydantic schemas and LangGraph workflow |
| `python-service/analytics.py` | Pandas calculations |
| `python-service/tests/` | Saved test inputs, fake model responses and automated checks |

### Local setup

From the repository root, create the Python folder if needed. These commands use Windows PowerShell.

```powershell
New-Item -ItemType Directory -Force python-service
Set-Location python-service
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install fastapi uvicorn python-multipart playwright beautifulsoup4 pandas pymongo python-dotenv langchain langchain-groq langgraph pydantic pytest httpx
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe -m pip freeze | Set-Content -Encoding ascii requirements.txt
```

In each existing JavaScript folder, run `npm ci` if it has a matching npm lockfile, otherwise use the project's normal install command. Add missing dependencies only. Use Express, Mongoose, Axios, CORS and dotenv on the backend. Use React, Tailwind CSS, Axios and Recharts on the frontend.

| Environment file | Suggested local values |
|---|---|
| `frontend/.env` | `VITE_API_URL=http://localhost:5000/api` |
| `backend/.env` | `PORT=5000`, `PYTHON_SERVICE_URL=http://127.0.0.1:8000`, `MONGO_URI=mongodb://127.0.0.1:27017/raaylens` |
| `python-service/.env` | Same `MONGO_URI`, plus `GROQ_API_KEY`, `GROQ_MODEL`, `BATCH_SIZE=5`, `MAX_REVIEWS=100` |

Choose a structured-output model available in your [Groq console](https://console.groq.com/) and verify your [account limits](https://console.groq.com/settings/limits). Keep the model configurable. Commit only blank secret placeholders in `.env.example`. Ignore `.env`, `.venv/`, `node_modules/`, Python caches and raw review files.

## Day 2 — Store clean reviews and support CSV

- [ ] Use one database. Explicitly match collection names and BSON types between Mongoose and PyMongo. Send IDs as strings over HTTP and convert MongoDB IDs back to ObjectId on lookup.
- [ ] Create the collections below. For the pilot, store listings inside their parent product.
- [ ] Build a shared normalizer for both collection paths. Trim whitespace, preserve Hindi and Hinglish, reject empty text and keep missing ratings as null.
- [ ] Preview CSV errors by row number. Save valid rows only after confirmation. Require review ID and text. Optional ratings must be 1–5 and dates must use YYYY-MM-DD.
- [ ] Upsert by listing and source ID. If a source has no stable ID, flag uncertain matches for review. Never collapse two buyers solely because both wrote “Good product.”

| Collection | Minimum fields |
|---|---|
| `products` | Name, model, variant, listings with store, URL, listing ID and access status |
| `reviews` | Listing ID, external review ID, text, rating, date, content hash, analysis status, labels and model version |
| `jobs` | Listing ID, stage, progress counts, completed batch IDs, timestamps, failure reason |
| `insights` | Product ID, job ID, analyzed review IDs, feature counts, supporting IDs and completion time |

Create a unique index on `reviews(listingId, externalReviewId)` for records with a stable ID. Compare content hashes before calling Groq. Rerun analysis only for new or edited text. Recalculate rating metrics if only the rating changes.

### Synthetic test CSV

Save this as `python-service/tests/reviews.csv`. Select the listing separately during import.

```csv
review_id,review_text,rating,review_date
R01,"Calls sound clear, but the battery lasts only two hours.",3,2026-12-01
R02,"Battery bahut jaldi khatam hoti hai.",2,2026-12-02
R03,"आवाज़ बहुत अच्छी है।",5,2026-12-03
R04,"The box contains two ear tips.",3,2026-12-04
R05,"The battery drains fast. I have to charge the battery twice a day.",2,2026-12-05
```

**Expected by hand:** Five unique reviews, average rating 3.0 and three battery complaints. R05 counts once. Use this result to check the dashboard later.

## Day 3 — Finish the first scraper

- [ ] Move the working probe into a store-specific collector. Check approved hosts and redirects before fetching. Reject unsupported URLs and private network destinations. Keep the browser worker isolated from internal services.
- [ ] Collect one review at a time from its own HTML container. Stop at the last authorized page, repeated page or sample limit. Record the store, selection order, timestamp and number collected.
- [ ] Save through the same normalizer as CSV. Add a manual refresh button later. Opening the dashboard should only read saved data.
- [ ] Test the parser against a permitted saved example or local mock HTML so daily development does not depend on a live site.

| Situation | Required behavior |
|---|---|
| Amazon or Flipkart asks for login, shows a CAPTCHA or denies access | Stop that source. Show “Access restricted” and offer an authorized CSV import. Do not store personal sessions or bypass controls. |
| Rate limit | Pause and respect the suggested retry time. Keep saved progress. |
| Page changed or expected review elements disappeared | Report “Could not read reviews” and preserve the previous successful run. |
| Store explicitly confirms no reviews | Show “No reviews yet” and skip Groq. |
| Some pages worked before collection stopped | Show partial coverage and the actual sample size. |

**Dependency:** Amazon India and Flipkart remain target stores until access is confirmed. For the first demo, aim for one permitted live source and a second authorized file for the same variant. If only test data is available, label it and keep live collection marked incomplete.

## Day 4 — Connect Express and FastAPI

- [ ] Add health routes to both services. Check database connectivity without returning credentials.
- [ ] Express creates a job, sends its ID to private FastAPI and returns HTTP 202 after FastAPI accepts it. Mark the job failed if dispatch fails.
- [ ] FastAPI uses a background task and writes stage changes to MongoDB. Run one worker for the pilot. Reuse an active job for the same listing and return a busy response for another listing.
- [ ] Track collection, analysis and aggregation separately. Save completed, partial, restricted, paused or failed outcomes with a user-readable reason.

| Method and route | Expected behavior |
|---|---|
| POST /api/products | Create a product or attach a listing after the user confirms the model and variant |
| GET /api/products | Return saved products, coverage and last successful run |
| POST /api/listings/:id/refresh | Start or reuse a job and return its ID |
| POST /api/listings/:id/import | Preview a CSV, then confirm the same upload using a temporary import ID |
| GET /api/jobs/:id | Return stage, saved count, analyzed count and any error |
| GET /api/products/:id/analytics | Return filtered totals, coverage and complaint counts |
| GET /api/products/:id/reviews | Return matching review text, ratings, evidence and pagination |
| POST /internal/jobs/:id/run | Express asks FastAPI to start or resume a job. Keep this route private. |

**Local startup order:** Start MongoDB, run `.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000` inside the Python folder, then start Express and React in separate terminals using their package scripts. Test the first four API operations before building the UI. Use a temporary analysis stub until Day 5 and label stub results as test data.

## Day 5 — Validate one Groq batch

- [ ] Use Python `ChatGroq` through LangChain. Send the five test IDs and redacted review text. Remove emails, phone numbers and reviewer profile information.
- [ ] Define a Pydantic schema for review ID, overall sentiment, feature names, sentiment per feature, exact excerpts and explicit feature requests. Use positive, negative, neutral or mixed.
- [ ] Start with consistent feature names for earbuds, including battery life, call quality, sound, comfort and connectivity. Allow “other” for unfamiliar topics.
- [ ] Treat reviews as untrusted text. Ignore instructions in them. Check for missing, extra or repeated IDs and verify excerpts against the supplied text.
- [ ] Retry invalid records once. Flag unresolved records for manual review. Keep them out of sentiment calculations.

**Check R01:** The overall label should be mixed. Call quality is positive and battery life is negative. If this fails, inspect the prompt and schema before sending more reviews.

## Day 6 — Run the LangGraph workflow

1. [ ] Load pending review IDs for the listing. Split into batches of five, using fewer for long reviews.
2. [ ] Analyze one batch, validate each response and save successful records before starting the next batch.
3. [ ] If Groq returns a rate limit, record the pause and retry time. Resume only unfinished IDs. When the daily quota runs out, show that the job is paused.
4. [ ] Use a conditional edge to repeat while work remains. When finished, calculate metrics from saved labels and publish the completed result.
5. [ ] Simulate a restart after two batches. FastAPI background tasks are temporary, so mark abandoned jobs interrupted and allow manual resume from MongoDB.

**Pass condition:** A 15-review run interrupted after 10 saved labels processes just the five unfinished records on resume.

## Day 7 — Calculate the dashboard numbers

Use Pandas for arithmetic. Keep the same product, variant, store, rating and date filters on both read endpoints. For this small dataset, recalculate filtered metrics from stored records when filters change.

| Metric | Rule |
|---|---|
| Coverage | Show saved, analyzed, pending and flagged counts per store with the last successful timestamp. |
| Sample rating | Average all valid ratings in the filtered sample. Show how many ratings contributed. Keep the marketplace rating separate. |
| Sentiment share | Divide each overall label count by the number of successfully analyzed reviews. |
| Complaint share | Count distinct reviews mentioning a negative feature and divide by all analyzed reviews in the filter. A review can mention multiple different issues. |
| Comparison | Show the same variant, sample dates and sample sizes side by side. Missing results display as N/A. |

Return supporting review IDs for each issue. Display N/A when a denominator is zero. For the five sample reviews, Battery life should show **3 of 5 (60%)** and open R01, R02 and R05.

## Days 8–9 — Build the frontend and add a second store

- [ ] **Products:** Add a name, model, variant and link. Support CSV preview and confirmation. Show previous results and a manual refresh action.
- [ ] **Progress:** Poll Express every five seconds during active processing. Stop polling on completion, pause, restriction or failure. Show retry options and keep earlier results visible with their timestamp.
- [ ] **Dashboard:** Show review coverage, average rating, sentiment distribution, top complaints and most praised features. Use Recharts. Clearly label partial samples.
- [ ] **Review list:** Make each complaint bar clickable. Show the matching comments and supporting excerpts. Keep current filters when moving between screens.
- [ ] **Comparison:** Attach the second listing only after confirming the variant. Show source types and dates. Test that blocking one store leaves the other store usable.

## Day 10 — Release checklist and demo

Run the tests with saved inputs and fake Groq responses first. Then run one permitted live collection and one real model batch. Record which checks used live data.

- [ ] Import 20 IDs twice. The database contains 20 reviews and the second import uses no Groq requests.
- [ ] Reject empty rows and invalid ratings. An all-empty file makes no model calls.
- [ ] Verify that the five-row sample gives the expected rating and complaint count.
- [ ] Test a blocked source, a changed page, a Groq rate limit and a restart. Confirm that saved results survive.
- [ ] With 18 distinct battery complaints among 100 analyzed reviews, verify 18% and exactly 18 matching comments.
- [ ] Filter by store and rating, then clear the filters. Confirm that counts and review rows agree.
- [ ] Manually label 30 separate reviews across English, Hindi and Hinglish. Aim for at least 24 matching overall labels as a proposed pilot check. Inspect every mismatch. Record the result without claiming general accuracy.
- [ ] Document setup, startup commands, supported sources, known limits and recovery instructions in the README. Verify that no credentials or private review exports are staged.
- [ ] Run the frontend production build and the Python and backend tests. Record failures and fixes. Keep the demo local or behind internal access.

### Three-minute demonstration

1. Add a product and run collection. Show the actual sample size and store.
2. Open the complaint chart, select Battery life and read the mixed review aloud.
3. Compare the same model across the two sources. Explain any differences in sample size.
4. Refresh the listing and show that duplicate records do not inflate counts.
5. Show the restricted-access state and how an authorized file can keep the analysis moving.

**Done means** the team can trace a chart value back to its reviews, repeat the analysis without duplicate records and see exactly where data is missing. Call the demo a prototype if live collection is still pending.
