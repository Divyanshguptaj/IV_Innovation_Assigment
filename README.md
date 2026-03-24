# PO Management System

A full-stack **Purchase Order (PO) Management** micro-service built for the IV Innovations ERP assignment.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend API | Python · FastAPI |
| Primary DB | PostgreSQL (SQLAlchemy ORM) |
| Log Store | MongoDB (Motor async driver) |
| Auth | Google OAuth 2.0 · JWT (python-jose) |
| AI Feature | Google Gemini 1.5 Flash |
| Notifications | Node.js · Express · Socket.IO |
| Frontend | HTML5 · Bootstrap 5 · Vanilla JS |

---

## Project Structure

```
po-management/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, router wiring
│   │   ├── config.py          # Pydantic Settings (reads .env)
│   │   ├── database.py        # SQLAlchemy engine + Motor client
│   │   ├── models/            # SQLAlchemy ORM models
│   │   ├── schemas/           # Pydantic request/response schemas
│   │   ├── routers/           # Route handlers (auth, vendors, products, POs, AI)
│   │   ├── services/          # AI service (Gemini) + MongoDB service
│   │   └── utils/auth.py      # JWT Bearer dependency
│   ├── Dockerfile
│   └── requirements.txt
├── migrations/
│   └── schema.sql             # PostgreSQL DDL + seed data
├── notifications/             # Node.js real-time service
│   ├── server.js              # Express + Socket.IO
│   └── package.json
├── frontend/
│   ├── index.html             # Login (Google OAuth)
│   ├── dashboard.html         # PO list with stats
│   ├── create-po.html         # Dynamic multi-row PO form
│   ├── view-po.html           # PO detail view
│   ├── vendors.html           # Vendor CRUD
│   ├── products.html          # Product CRUD
│   ├── css/style.css
│   └── js/
│       ├── config.js          # API helpers, token helpers
│       ├── auth.js
│       ├── dashboard.js
│       ├── create-po.js
│       ├── vendors.js
│       └── products.js
└── docker-compose.yml
```

---

## Database Design

### PostgreSQL (relational data)

```
vendors
  id PK | name | contact | email UNIQUE | rating (1–5) | timestamps

products
  id PK | name | sku UNIQUE | category | unit_price | stock_level | timestamps

purchase_orders
  id PK | reference_no UNIQUE | vendor_id FK→vendors | status
       | subtotal | tax_amount | total_amount | notes | created_by | timestamps

purchase_order_items
  id PK | po_id FK→purchase_orders CASCADE | product_id FK→products RESTRICT
       | quantity | unit_price (snapshot) | line_total
```

**Design decisions:**
- `unit_price` is snapshotted on the item at order time so future price changes don't alter historical POs.
- `ON DELETE RESTRICT` on vendors/products prevents accidental data loss.
- `ON DELETE CASCADE` on items means deleting a PO cleans up its rows automatically.
- `reference_no` auto-generates as `PO-YYYY-NNNN` (year + 4-digit sequence).

### MongoDB (non-relational logs)

Collection `ai_description_logs` stores the raw JSON of every Gemini API call:
```json
{
  "product_id": 3,
  "product_name": "Safety Helmet Class C",
  "category": "Safety",
  "description": "...",
  "requested_by": "user@example.com",
  "generated_at": "2024-03-01T10:00:00Z"
}
```

---

## Business Logic: Calculate Total

Located in `backend/app/routers/purchase_orders.py → _calculate_totals()`:

```
subtotal   = Σ (quantity × unit_price)  for each line item
tax_amount = subtotal × 0.05            (5% tax)
total      = subtotal + tax_amount
```

All arithmetic uses Python's `Decimal` type to avoid floating-point drift.

---

## Setup & Running

### 1. Prerequisites
- Python 3.12+
- Node.js 20+
- PostgreSQL 15+ (or Docker)
- MongoDB Atlas (or local)

### 2. Backend

```bash
cd backend
cp .env.example .env        # fill in your credentials
pip install -r requirements.txt

# Run DB migrations manually (or let SQLAlchemy auto-create on first start)
psql -U postgres -d po_management -f ../migrations/schema.sql

uvicorn app.main:app --reload
# → http://localhost:8000
# → Swagger UI: http://localhost:8000/docs
```

Required `.env` values:

| Key | Description |
|---|---|
| `DATABASE_URL` | `postgresql://user:pass@host/db` |
| `MONGODB_URL` | MongoDB connection string |
| `SECRET_KEY` | Long random string for JWT signing |
| `GOOGLE_CLIENT_ID` | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | From Google Cloud Console |
| `GOOGLE_REDIRECT_URI` | Must match Console setting (`http://localhost:8000/api/auth/callback`) |
| `GEMINI_API_KEY` | From Google AI Studio |

### 3. Notifications (Node.js)

```bash
cd notifications
cp .env.example .env
npm install
npm start
# → http://localhost:3001
```

### 4. Frontend

Open `frontend/index.html` with **Live Server** (VS Code) on port 5500, or serve with:

```bash
npx serve frontend -p 5500
```

### 5. Docker (all-in-one)

```bash
# Copy and fill both .env files first
cp backend/.env.example backend/.env
cp notifications/.env.example notifications/.env

docker-compose up --build
```

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/auth/google` | Redirect to Google login |
| GET | `/api/auth/callback` | OAuth callback, issues JWT |
| GET | `/api/auth/me` | Validate token, return user |
| GET/POST | `/api/vendors/` | List / create vendors |
| GET/PATCH/DELETE | `/api/vendors/{id}` | Read / update / delete |
| GET/POST | `/api/products/` | List / create products |
| GET/PATCH/DELETE | `/api/products/{id}` | Read / update / delete |
| GET/POST | `/api/purchase-orders/` | List / create POs |
| GET/PATCH/DELETE | `/api/purchase-orders/{id}` | Read / update / delete |
| POST | `/api/ai/generate-description` | Gemini AI product description |

Full interactive docs at `http://localhost:8000/docs`.

---

## Google Cloud Console Setup

1. Create a project → **APIs & Services → Credentials → Create OAuth 2.0 Client ID**
2. Application type: **Web application**
3. Authorized redirect URIs: `http://localhost:8000/api/auth/callback`
4. Copy Client ID and Secret to `backend/.env`

---

## Bonus Features Implemented

| Feature | How |
|---|---|
| **Gen AI** | Gemini 1.5 Flash generates a 2-sentence marketing description per product |
| **MongoDB logs** | Every AI generation is logged as raw JSON in MongoDB `ai_description_logs` |
| **Real-time notifications** | Node.js + Socket.IO broadcasts PO status changes to all open browser tabs |
