# KAVI — Voice-First Digital Credit Ledger

> **Your Everyday World, Just a Conversation Away.**

KAVI is a bilingual (English & Tamil) voice-first digital credit ledger designed for small grocery shops, provision stores, and neighbourhood merchants across India, with first-class support for Tamil Nadu shopkeepers.

Instead of stopping work to write entries in paper notebooks, shopkeepers speak naturally to record credit purchases, log repayments, and check customer balances—with explicit confirmation before any financial entry is saved.

---

## Problem Being Addressed

Small neighbourhood stores still rely heavily on handwritten credit notebooks (*kadan kanakku*), which causes:
- Forgotten or miswritten credit entries during busy store hours.
- Time lost flipping through pages to calculate what a customer currently owes.
- Disputes when partial repayments or corrections happen over multiple days.
- Difficulty tracking total outstanding credit across dozens of regular customers.

KAVI replaces handwritten ledgers with a calm, daylight-legible digital ledger where voice is the primary input method and manual entry is always available as a reliable fallback.

---

## Key Features

- **Voice-First Ledger Assistant (English, Tamil & Tanglish)**:
  - Uses browser Web Speech API (`en-IN` and `ta-IN`) for live speech transcription.
  - Deterministic local intent parser—no paid API keys, no external LLM calls, and no Ollama required.
  - Speaks confirmation and balance answers back using browser `SpeechSynthesis`.
  - Editable live transcript and sample command quick-triggers so users can correct speech errors or operate seamlessly without microphone permissions.
- **Explicit Confirmation Before Saving**:
  - Displays a structured **KAVI Understood** card showing customer, transaction type, and rupee amount.
  - Prevents duplicate submissions via idempotency keys.
  - Detects repayments exceeding outstanding balance and requests explicit overpayment confirmation.
  - Handles unknown customers (create & continue or pick existing) and ambiguous customer names safely.
- **Automated Balance Calculation**:
  - `Outstanding Balance = Total Confirmed Credit Purchases − Total Confirmed Repayments`
  - Balances are always computed directly from confirmed SQLite transaction records.
- **Auditable Undo**:
  - Undoing a transaction marks its status as `UNDONE`, inserts an immutable audit record in `transaction_audit`, and excludes it from balances without silently deleting financial history.
- **Customer & Transaction Management**:
  - Full customer directory with search, add/edit/delete (with confirmation), and per-customer ledger history.
  - Filterable transaction log by search, customer, type, and date range.
- **Bilingual UI (English & தமிழ்)**:
  - Instant switching between English and Tamil labels and spoken responses.
- **Persistent SQLite Storage + Sample Data**:
  - Pre-seeded with realistic demo data (`Ramesh`, `Kumar`, `Priya`, `Lakshmi`, `Suresh`) clearly marked as sample data, with one-click clear or restore in Settings. Clearing or restoring sample data preserves customer records and transactions that are not sample data.

---

## Technology Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js 22, Express.js, TypeScript
- **Database**: SQLite via `better-sqlite3` (WAL mode, foreign keys, indexed queries)
- **Voice**: Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) + `SpeechSynthesis` API
- **Containerization**: Docker & Docker Compose with persistent named volume

---

## Screenshots

Add screenshots of your running application to `docs/screenshots/` and reference them here:

```markdown
![KAVI Dashboard](docs/screenshots/dashboard.png)
![KAVI Voice Confirmation](docs/screenshots/voice-confirmation.png)
![KAVI Customer Ledger](docs/screenshots/customer-detail.png)
```

Suggested captures for a demo or repository showcase:
1. Dashboard with the Voice Assistant console and KPI summary cards.
2. Voice confirmation card after parsing a Tamil or English credit command.
3. Customer detail ledger showing computed balance and transaction history.

---

## Project Structure

```text
kavi/
├── server.ts                       # Express entry point (Vite middleware in dev, static dist in prod)
├── server/
│   ├── app.ts                      # Express app factory, CORS & security headers
│   ├── db.ts                       # SQLite schema, indexes, and sample seed data
│   ├── routes/
│   │   └── api.ts                  # REST API routes with validation & error mapping
│   └── services/
│       └── ledgerService.ts        # Transaction engine, balance calculation, auditable undo
├── src/
│   ├── App.tsx                     # Root application & navigation state
│   ├── index.css                   # Tailwind v4 global stylesheet & typography rules
│   ├── types/ledger.ts             # Shared TypeScript interfaces
│   ├── i18n/translations.ts        # English & Tamil UI localization + rupee formatting
│   ├── services/
│   │   ├── api.ts                  # Typed REST client
│   │   ├── speechService.ts        # Web Speech API recognition & synthesis wrapper
│   │   └── voiceParser.ts          # Modular deterministic multilingual intent parser
│   ├── components/
│   │   ├── ConfirmDialog.tsx       # Accessible in-app confirmation modal
│   │   ├── KaviLogo.tsx            # Brand wordmark & mic emblem
│   │   ├── ManualEntryModal.tsx    # Manual credit/repayment & quick customer fallback
│   │   ├── TopBar.tsx              # Desktop header & mobile thumb-zone tab bar
│   │   └── VoiceAssistant.tsx      # Voice console, transcript editor, & confirmation flow
│   └── pages/
│       ├── DashboardPage.tsx       # Main screen with Voice Assistant, KPIs & recent activity
│       ├── CustomersPage.tsx       # Customer directory & management
│       ├── CustomerDetailPage.tsx  # Per-customer balance & transaction history
│       ├── TransactionsPage.tsx    # Searchable, filterable transaction ledger
│       └── SettingsPage.tsx        # Shop profile, language toggles, voice diagnostics & data reset
├── tests/
│   ├── voiceParser.test.ts         # Voice parser unit tests (EN, TA, Tanglish, edge cases)
│   └── ledgerApi.test.ts           # Ledger engine, persistence & REST API integration tests
├── Dockerfile                      # Multi-stage production container build
├── docker-compose.yml              # One-command startup on port 3000 with persistent SQLite volume
├── .dockerignore
├── .env.example
├── package.json
└── README.md
```

---

## Local Setup Instructions

### Prerequisites
- Node.js `>= 22.0.0`
- npm `>= 10.0.0`

### Steps

```bash
# 1. Install dependencies
npm install --legacy-peer-deps

# 2. (Optional) Copy environment template—no secret keys are required
cp .env.example .env

# 3. Start development server on port 3000
npm run dev
```

Open `http://localhost:3000` in Chrome or Edge for full Web Speech API voice support.

### Running Tests & Type Checks

```bash
npm test
npm run lint
```

### Production Build Locally

```bash
npm run build
NODE_ENV=production npm start
```

---

## Docker Setup Instructions

The application runs completely self-contained with zero API keys or external services:

```bash
docker compose up --build
```

Once healthy, open:
- Application: `http://localhost:3000`
- Health endpoint: `http://localhost:3000/api/health`

SQLite data is stored inside the named Docker volume `kavi_data` mounted at `/app/data/kavi.db`, so customer records and transactions survive container restarts.

To stop containers while preserving data:
```bash
docker compose down
```

---

## API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service and database health check |
| `GET` | `/api/dashboard` | Summary KPIs, recent transactions, demo state, and settings |
| `GET` | `/api/customers` | List customers with computed balances (`?search=`) |
| `POST` | `/api/customers` | Create a customer (`{ name, phone? }`) |
| `GET` | `/api/customers/:id` | Get a single customer with computed totals |
| `PUT` | `/api/customers/:id` | Update customer name or phone |
| `DELETE` | `/api/customers/:id` | Delete a customer and cascade history |
| `GET` | `/api/customers/:id/transactions` | Get transaction history for a customer |
| `GET` | `/api/transactions` | List transactions (`?customerId=&type=&status=&search=&dateFrom=&dateTo=`) |
| `GET` | `/api/transactions/last` | Fetch the most recent confirmed transaction |
| `POST` | `/api/transactions` | Create confirmed transaction (`{ customer_id, type, amount, description?, allow_overpayment?, idempotency_key? }`) |
| `GET` | `/api/transactions/:id` | Get single transaction details |
| `POST` | `/api/transactions/:id/undo` | Auditable undo (`status -> UNDONE`, inserts `transaction_audit` record) |
| `GET` | `/api/settings` | Get shop name and language preferences |
| `PUT` | `/api/settings` | Update shop name, `preferred_language`, or `speech_language` |
| `POST` | `/api/demo/clear` | Remove sample data while keeping user-created records |
| `POST` | `/api/demo/reset` | Restore the 5 sample customers and sample ledger entries |
| `POST` | `/api/reset` | Wipe all customers and transactions |

---

## Database Design

SQLite database configured with `WAL` journal mode and `PRAGMA foreign_keys = ON`:

- **`customers`**: `id`, `name`, `phone`, `is_demo`, `created_at`, `updated_at`
- **`transactions`**: `id`, `customer_id` (FK -> `customers.id`), `type` (`CREDIT` | `REPAYMENT`), `amount` (`> 0`), `description`, `created_at`, `status` (`CONFIRMED` | `UNDONE`), `undo_reference`, `idempotency_key` (`UNIQUE`), `is_demo`
- **`transaction_audit`**: `id`, `transaction_id` (FK -> `transactions.id`), `action`, `note`, `created_at`
- **`settings`**: `id`, `shop_name`, `preferred_language` (`en` | `ta`), `speech_language` (`en-IN` | `ta-IN`), `demo_initialized`, `updated_at`

---

## Supported Languages & Voice Limitations

- **Supported Languages**:
  - English (`en-IN`)
  - Tamil (`ta-IN`)
  - Tamil-English mixed commands (*Tanglish*, e.g. `"Ramesh 200 rupees pay pannitar"`)
- **Voice Recognition Limitations**:
  - Browser Web Speech API availability varies across browsers and operating systems (works best in Chromium-based browsers such as Google Chrome and Microsoft Edge over `localhost` or HTTPS; Firefox and some restricted WebViews do not expose `SpeechRecognition`).
  - Speech recognition accuracy in noisy shop environments or mixed Tamil-English accents depends on the browser's speech engine. KAVI intentionally keeps the recognized transcript editable and provides full manual fallback controls so shopkeepers are never blocked.

---

## 3-Minute Demo Workflow

1. Open `http://localhost:3000` to view the seeded shop dashboard (`Sri Murugan Provision Store`).
2. Tap the microphone (or click a sample command chip) and try:
   - `"Ramesh bought groceries worth 500 rupees on credit."` -> Review the **KAVI Understood** card -> Click **Confirm & Save**.
3. Try a repayment:
   - `"Ramesh paid 200 rupees."` -> Confirm -> Notice Ramesh's updated balance and spoken reply.
4. Ask a balance question:
   - `"How much does Kumar owe?"` -> View the prominent `₹500` answer and click **View History**.
5. Switch to Tamil (`தமிழ்`) and test `"ரமேஷ் 200 ரூபாய் கொடுத்தார்"`.
6. Open **Customers** and **Transactions** to verify persisted balances and test **Undo** with audit preservation.

---

## Known Limitations & Future Improvements

- **Known Limitations**:
  - Prototype single-shop ledger without multi-user login or cloud sync.
  - Deterministic parser handles common English, Tamil, and Tanglish patterns; highly unusual phrasing may require editing the transcript or manual entry.
  - This is a prototype ledger tool, not a bank-grade accounting or GST billing system.
- **Future Improvements**:
  - Optional offline Whisper / on-device ASR integration for browsers without Web Speech API.
  - WhatsApp / SMS payment reminder sharing for customers with recorded phone numbers.
  - Daily and monthly CSV/PDF ledger export and thermal receipt printing.
