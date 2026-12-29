-- HardwareShop Multi-Location Inventory & Billing Schema
-- Supabase PostgreSQL

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. LOCATIONS TABLE
-- ============================================================
CREATE TABLE locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    address TEXT,
    phone VARCHAR(20),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 2. USERS TABLE (extends Supabase auth.users)
-- ============================================================
CREATE TABLE users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('owner', 'staff', 'accountant')),
    location_id UUID REFERENCES locations(id),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 3. CATEGORIES TABLE
-- ============================================================
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    parent_id UUID REFERENCES categories(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 4. PRODUCTS TABLE
-- ============================================================
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    sku VARCHAR(100) UNIQUE NOT NULL,
    barcode VARCHAR(255),
    category_id UUID REFERENCES categories(id),
    unit VARCHAR(50) NOT NULL DEFAULT 'pcs',
    purchase_price DECIMAL(12,2) NOT NULL DEFAULT 0,
    selling_price DECIMAL(12,2) NOT NULL DEFAULT 0,
    gst_rate DECIMAL(5,2) DEFAULT 0,
    reorder_level INTEGER DEFAULT 10,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 5. PRODUCT STOCK (per location)
-- ============================================================
CREATE TABLE product_stock (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES locations(id),
    quantity INTEGER NOT NULL DEFAULT 0,
    reserved_quantity INTEGER NOT NULL DEFAULT 0,
    last_updated TIMESTAMPTZ DEFAULT now(),
    UNIQUE(product_id, location_id)
);

-- ============================================================
-- 6. SUPPLIERS TABLE
-- ============================================================
CREATE TABLE suppliers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(255),
    phone VARCHAR(20),
    email VARCHAR(255),
    address TEXT,
    gst_number VARCHAR(20),
    opening_balance DECIMAL(12,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 7. CUSTOMERS TABLE
-- ============================================================
CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(255),
    address TEXT,
    gst_number VARCHAR(20),
    opening_balance DECIMAL(12,2) DEFAULT 0,
    is_walk_in BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 8. INVOICES TABLE
-- ============================================================
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_number VARCHAR(50) NOT NULL,
    location_id UUID NOT NULL REFERENCES locations(id),
    customer_id UUID REFERENCES customers(id),
    user_id UUID NOT NULL REFERENCES users(id),
    invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    paid_amount DECIMAL(12,2) DEFAULT 0,
    payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('paid', 'partial', 'pending', 'credit')),
    payment_mode VARCHAR(20) CHECK (payment_mode IN ('cash', 'upi', 'card', 'credit', 'mixed')),
    notes TEXT,
    is_deleted BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 9. INVOICE ITEMS TABLE
-- ============================================================
CREATE TABLE invoice_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(12,2) NOT NULL,
    discount_percent DECIMAL(5,2) DEFAULT 0,
    gst_rate DECIMAL(5,2) DEFAULT 0,
    gst_amount DECIMAL(12,2) DEFAULT 0,
    total DECIMAL(12,2) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 10. PURCHASES TABLE
-- ============================================================
CREATE TABLE purchases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    purchase_number VARCHAR(50) NOT NULL,
    location_id UUID NOT NULL REFERENCES locations(id),
    supplier_id UUID NOT NULL REFERENCES suppliers(id),
    user_id UUID NOT NULL REFERENCES users(id),
    purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    paid_amount DECIMAL(12,2) DEFAULT 0,
    payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('paid', 'partial', 'pending')),
    notes TEXT,
    is_deleted BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 11. PURCHASE ITEMS TABLE
-- ============================================================
CREATE TABLE purchase_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    purchase_id UUID NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL,
    unit_cost DECIMAL(12,2) NOT NULL,
    gst_rate DECIMAL(5,2) DEFAULT 0,
    gst_amount DECIMAL(12,2) DEFAULT 0,
    total DECIMAL(12,2) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 12. PAYMENTS TABLE
-- ============================================================
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payment_type VARCHAR(20) NOT NULL CHECK (payment_type IN ('receivable', 'payable')),
    reference_id UUID NOT NULL,
    reference_type VARCHAR(20) NOT NULL CHECK (reference_type IN ('invoice', 'purchase')),
    customer_id UUID REFERENCES customers(id),
    supplier_id UUID REFERENCES suppliers(id),
    location_id UUID NOT NULL REFERENCES locations(id),
    amount DECIMAL(12,2) NOT NULL,
    payment_mode VARCHAR(20) CHECK (payment_mode IN ('cash', 'upi', 'card', 'bank_transfer')),
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 13. STOCK ADJUSTMENTS TABLE
-- ============================================================
CREATE TABLE stock_adjustments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID NOT NULL REFERENCES products(id),
    location_id UUID NOT NULL REFERENCES locations(id),
    adjustment_type VARCHAR(20) NOT NULL CHECK (adjustment_type IN ('add', 'remove', 'set')),
    quantity INTEGER NOT NULL,
    previous_quantity INTEGER NOT NULL,
    new_quantity INTEGER NOT NULL,
    reason TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 14. STOCK TRANSFERS TABLE
-- ============================================================
CREATE TABLE stock_transfers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transfer_number VARCHAR(50) NOT NULL,
    from_location_id UUID NOT NULL REFERENCES locations(id),
    to_location_id UUID NOT NULL REFERENCES locations(id),
    product_id UUID NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'in_transit', 'completed', 'rejected')),
    initiated_by UUID NOT NULL REFERENCES users(id),
    approved_by UUID REFERENCES users(id),
    notes TEXT,
    initiated_at TIMESTAMPTZ DEFAULT now(),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 15. AUDIT LOG TABLE
-- ============================================================
CREATE TABLE audit_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    location_id UUID REFERENCES locations(id),
    action VARCHAR(20) NOT NULL CHECK (action IN ('create', 'update', 'delete')),
    table_name VARCHAR(50) NOT NULL,
    record_id UUID NOT NULL,
    old_data JSONB,
    new_data JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 16. OFFLINE SYNC QUEUE TABLE
-- ============================================================
CREATE TABLE sync_queue (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_name VARCHAR(50) NOT NULL,
    record_id UUID NOT NULL,
    operation VARCHAR(20) NOT NULL CHECK (operation IN ('create', 'update', 'delete')),
    data JSONB NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'synced', 'conflict', 'failed')),
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    synced_at TIMESTAMPTZ
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_users_location ON users(location_id);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_barcode ON products(barcode);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_product_stock_product ON product_stock(product_id);
CREATE INDEX idx_product_stock_location ON product_stock(location_id);
CREATE INDEX idx_invoices_location ON invoices(location_id);
CREATE INDEX idx_invoices_customer ON invoices(customer_id);
CREATE INDEX idx_invoices_date ON invoices(invoice_date);
CREATE INDEX idx_invoices_number ON invoices(invoice_number);
CREATE INDEX idx_invoice_items_invoice ON invoice_items(invoice_id);
CREATE INDEX idx_invoice_items_product ON invoice_items(product_id);
CREATE INDEX idx_purchases_location ON purchases(location_id);
CREATE INDEX idx_purchases_supplier ON purchases(supplier_id);
CREATE INDEX idx_purchases_date ON purchases(purchase_date);
CREATE INDEX idx_purchase_items_purchase ON purchase_items(purchase_id);
CREATE INDEX idx_payments_reference ON payments(reference_type, reference_id);
CREATE INDEX idx_stock_adjustments_product ON stock_adjustments(product_id);
CREATE INDEX idx_stock_transfers_from ON stock_transfers(from_location_id);
CREATE INDEX idx_stock_transfers_to ON stock_transfers(to_location_id);
CREATE INDEX idx_stock_transfers_status ON stock_transfers(status);
CREATE INDEX idx_audit_log_table ON audit_log(table_name);
CREATE INDEX idx_audit_log_record ON audit_log(record_id);
CREATE INDEX idx_audit_log_user ON audit_log(user_id);
CREATE INDEX idx_sync_queue_status ON sync_queue(status);

-- ============================================================
-- ROW LEVEL SECURITY (RLS) Policies
-- ============================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- Helper function to get user role
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS VARCHAR AS $$
BEGIN
    RETURN (SELECT role FROM users WHERE id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to get user location
CREATE OR REPLACE FUNCTION get_user_location_id()
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT location_id FROM users WHERE id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to check if user is owner
CREATE OR REPLACE FUNCTION is_owner()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN (SELECT role FROM users WHERE id = auth.uid()) = 'owner';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Owner can see everything
CREATE POLICY owner_all_users ON users FOR ALL USING (is_owner());
CREATE POLICY owner_all_locations ON locations FOR ALL USING (is_owner());
CREATE POLICY owner_all_products ON products FOR ALL USING (is_owner());
CREATE POLICY owner_all_stock ON product_stock FOR ALL USING (is_owner());
CREATE POLICY owner_all_categories ON categories FOR ALL USING (is_owner());
CREATE POLICY owner_all_suppliers ON suppliers FOR ALL USING (is_owner());
CREATE POLICY owner_all_customers ON customers FOR ALL USING (is_owner());
CREATE POLICY owner_all_invoices ON invoices FOR ALL USING (is_owner());
CREATE POLICY owner_all_invoice_items ON invoice_items FOR ALL USING (is_owner());
CREATE POLICY owner_all_purchases ON purchases FOR ALL USING (is_owner());
CREATE POLICY owner_all_purchase_items ON purchase_items FOR ALL USING (is_owner());
CREATE POLICY owner_all_payments ON payments FOR ALL USING (is_owner());
CREATE POLICY owner_all_stock_adjustments ON stock_adjustments FOR ALL USING (is_owner());
CREATE POLICY owner_all_stock_transfers ON stock_transfers FOR ALL USING (is_owner());
CREATE POLICY owner_all_audit_log ON audit_log FOR ALL USING (is_owner());

-- Staff can read all products (for billing), manage their location's stock and invoices
CREATE POLICY staff_read_products ON products
    FOR SELECT USING (is_active = true OR is_owner());

CREATE POLICY staff_manage_stock ON product_stock
    FOR ALL USING (location_id = get_user_location_id() OR is_owner());

CREATE POLICY staff_manage_stock_adjustments ON stock_adjustments
    FOR ALL USING (location_id = get_user_location_id() OR is_owner());

CREATE POLICY staff_manage_stock_transfers ON stock_transfers
    FOR ALL USING (
        from_location_id = get_user_location_id()
        OR to_location_id = get_user_location_id()
        OR is_owner()
    );

CREATE POLICY staff_manage_invoices ON invoices
    FOR ALL USING (location_id = get_user_location_id() OR is_owner());

CREATE POLICY staff_manage_invoice_items ON invoice_items
    FOR ALL USING (
        invoice_id IN (SELECT id FROM invoices WHERE location_id = get_user_location_id() OR is_owner())
    );

CREATE POLICY staff_read_categories ON categories
    FOR SELECT USING (true);

CREATE POLICY staff_read_customers ON customers
    FOR SELECT USING (true);

CREATE POLICY staff_manage_customers ON customers
    FOR ALL USING (is_owner());

CREATE POLICY staff_read_suppliers ON suppliers
    FOR SELECT USING (true);

-- Accountant can read all data but not delete
CREATE POLICY accountant_read_invoices ON invoices
    FOR SELECT USING (true);

CREATE POLICY accountant_read_purchases ON purchases
    FOR SELECT USING (true);

CREATE POLICY accountant_read_payments ON payments
    FOR SELECT USING (true);

CREATE POLICY accountant_read_products ON products
    FOR SELECT USING (true);

CREATE POLICY accountant_read_stock ON product_stock
    FOR SELECT USING (true);

-- ============================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_product_stock_updated_at BEFORE UPDATE ON product_stock FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_suppliers_updated_at BEFORE UPDATE ON suppliers FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_customers_updated_at BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_purchases_updated_at BEFORE UPDATE ON purchases FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_stock_transfers_updated_at BEFORE UPDATE ON stock_transfers FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Auto-generate invoice numbers
CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TRIGGER AS $$
DECLARE
    loc_code VARCHAR(10);
    next_num INTEGER;
BEGIN
    SELECT SUBSTRING(name FROM 1 FOR 3) INTO loc_code FROM locations WHERE id = NEW.location_id;
    loc_code := UPPER(loc_code);

    SELECT COUNT(*) + 1 INTO next_num FROM invoices
    WHERE location_id = NEW.location_id
    AND EXTRACT(MONTH FROM created_at) = EXTRACT(MONTH FROM now())
    AND EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM now());

    NEW.invoice_number := loc_code || '-' || TO_CHAR(now(), 'YYMM') || '-' || LPAD(next_num::TEXT, 4, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_invoices_number BEFORE INSERT ON invoices FOR EACH ROW EXECUTE FUNCTION generate_invoice_number();

-- Auto-generate purchase numbers
CREATE OR REPLACE FUNCTION generate_purchase_number()
RETURNS TRIGGER AS $$
DECLARE
    loc_code VARCHAR(10);
    next_num INTEGER;
BEGIN
    SELECT SUBSTRING(name FROM 1 FOR 3) INTO loc_code FROM locations WHERE id = NEW.location_id;
    loc_code := UPPER(loc_code);

    SELECT COUNT(*) + 1 INTO next_num FROM purchases
    WHERE location_id = NEW.location_id
    AND EXTRACT(MONTH FROM created_at) = EXTRACT(MONTH FROM now())
    AND EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM now());

    NEW.purchase_number := loc_code || '-PUR-' || TO_CHAR(now(), 'YYMM') || '-' || LPAD(next_num::TEXT, 4, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_purchases_number BEFORE INSERT ON purchases FOR EACH ROW EXECUTE FUNCTION generate_purchase_number();

-- Auto-generate transfer numbers
CREATE OR REPLACE FUNCTION generate_transfer_number()
RETURNS TRIGGER AS $$
DECLARE
    next_num INTEGER;
BEGIN
    SELECT COUNT(*) + 1 INTO next_num FROM stock_transfers
    WHERE EXTRACT(MONTH FROM initiated_at) = EXTRACT(MONTH FROM now())
    AND EXTRACT(YEAR FROM initiated_at) = EXTRACT(YEAR FROM now());

    NEW.transfer_number := 'TRF-' || TO_CHAR(now(), 'YYMM') || '-' || LPAD(next_num::TEXT, 4, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_stock_transfers_number BEFORE INSERT ON stock_transfers FOR EACH ROW EXECUTE FUNCTION generate_transfer_number();

-- Function to update stock after invoice
CREATE OR REPLACE FUNCTION update_stock_after_invoice()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE product_stock
    SET quantity = quantity - NEW.quantity,
        last_updated = now()
    WHERE product_id = NEW.product_id
    AND location_id = (SELECT location_id FROM invoices WHERE id = NEW.invoice_id);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_update_stock_after_invoice
AFTER INSERT ON invoice_items
FOR EACH ROW EXECUTE FUNCTION update_stock_after_invoice();

-- Function to update stock after purchase
CREATE OR REPLACE FUNCTION update_stock_after_purchase()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO product_stock (product_id, location_id, quantity)
    VALUES (NEW.product_id, (SELECT location_id FROM purchases WHERE id = NEW.purchase_id), NEW.quantity)
    ON CONFLICT (product_id, location_id)
    DO UPDATE SET quantity = product_stock.quantity + NEW.quantity,
                  last_updated = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_update_stock_after_purchase
AFTER INSERT ON purchase_items
FOR EACH ROW EXECUTE FUNCTION update_stock_after_purchase();

-- RPC: Increment stock at a location (used by stock transfers)
CREATE OR REPLACE FUNCTION increment_stock(
    p_product_id UUID,
    p_location_id UUID,
    p_quantity INTEGER
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO product_stock (product_id, location_id, quantity)
    VALUES (p_product_id, p_location_id, p_quantity)
    ON CONFLICT (product_id, location_id)
    DO UPDATE SET quantity = product_stock.quantity + p_quantity,
                  last_updated = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: Decrement stock at a location (used by stock transfers)
CREATE OR REPLACE FUNCTION decrement_stock(
    p_product_id UUID,
    p_location_id UUID,
    p_quantity INTEGER
)
RETURNS VOID AS $$
BEGIN
    UPDATE product_stock
    SET quantity = GREATEST(0, quantity - p_quantity),
        last_updated = now()
    WHERE product_id = p_product_id
    AND location_id = p_location_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Seed initial data
INSERT INTO locations (name, address) VALUES
    ('Main Branch', '123 Main Street'),
    ('Branch B', '456 Second Avenue');
