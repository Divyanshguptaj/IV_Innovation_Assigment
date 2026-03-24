-- ============================================================
-- PO Management System – PostgreSQL Schema
-- ============================================================

CREATE TABLE IF NOT EXISTS vendors (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(255)   NOT NULL,
    contact     VARCHAR(100)   NOT NULL,
    email       VARCHAR(255)   NOT NULL UNIQUE,
    rating      NUMERIC(2, 1)  NOT NULL DEFAULT 3.0
                    CHECK (rating BETWEEN 1 AND 5),
    created_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id           SERIAL PRIMARY KEY,
    name         VARCHAR(255)   NOT NULL,
    sku          VARCHAR(100)   NOT NULL UNIQUE,
    category     VARCHAR(100)   NOT NULL,
    unit_price   NUMERIC(12, 2) NOT NULL CHECK (unit_price > 0),
    stock_level  INTEGER        NOT NULL DEFAULT 0 CHECK (stock_level >= 0),
    created_at   TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_orders (
    id            SERIAL PRIMARY KEY,
    reference_no  VARCHAR(50)    NOT NULL UNIQUE,
    vendor_id     INTEGER        NOT NULL REFERENCES vendors(id) ON DELETE RESTRICT,
    status        VARCHAR(20)    NOT NULL DEFAULT 'draft'
                      CHECK (status IN ('draft','pending','approved','rejected','completed')),
    subtotal      NUMERIC(14, 2) NOT NULL DEFAULT 0,
    tax_amount    NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total_amount  NUMERIC(14, 2) NOT NULL DEFAULT 0,
    notes         TEXT,
    created_by    VARCHAR(255)   NOT NULL,
    created_at    TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
    id         SERIAL PRIMARY KEY,
    po_id      INTEGER        NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    product_id INTEGER        NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    quantity   INTEGER        NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(12, 2) NOT NULL,
    line_total NUMERIC(14, 2) NOT NULL
);

-- ── Indexes ───────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_po_vendor     ON purchase_orders(vendor_id);
CREATE INDEX IF NOT EXISTS idx_po_status     ON purchase_orders(status);
CREATE INDEX IF NOT EXISTS idx_poi_po        ON purchase_order_items(po_id);
CREATE INDEX IF NOT EXISTS idx_poi_product   ON purchase_order_items(product_id);

-- ── Seed data (optional) ──────────────────────────────────────────────────────
INSERT INTO vendors (name, contact, email, rating) VALUES
    ('Acme Supplies Co.',  '+1-555-0101', 'orders@acmesupplies.com',  4.5),
    ('Global Tech Parts',  '+1-555-0202', 'supply@globaltechparts.com', 3.8),
    ('FastShip Wholesale', '+1-555-0303', 'sales@fastshipws.com',      4.2)
ON CONFLICT (email) DO NOTHING;

INSERT INTO products (name, sku, category, unit_price, stock_level) VALUES
    ('Industrial Drill Bit Set',   'IDR-001', 'Tools',       149.99, 200),
    ('Stainless Steel Bolts M10',  'SSB-010', 'Fasteners',     8.50, 5000),
    ('Safety Helmet Class C',      'SHC-003', 'Safety',        34.00,  300),
    ('Digital Caliper 150mm',      'DCL-150', 'Measurement',   45.00,  150),
    ('Heavy Duty Gloves XL',       'HDG-XL',  'Safety',        12.75,  800)
ON CONFLICT (sku) DO NOTHING;
