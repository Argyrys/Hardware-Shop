/* ============================================================
   LOCAL DATABASE (no auth, no network)
   ------------------------------------------------------------
   Drop-in replacement for the Supabase client used by this app.
   Data is stored on the device in localStorage and survives
   restarts. The query surface mirrors the small subset of the
   Supabase API this project uses, so pages and helpers are
   unchanged.
   ============================================================ */

import type {
  Location, User, Category, Product, ProductStock, Supplier, Customer,
  Invoice, InvoiceItem, Purchase, PurchaseItem, Payment,
  StockAdjustment, StockTransfer, AuditLog,
} from './types';

/* ---------------- fixed identities ---------------- */

export const LOCAL_LOCATION_ID = '11111111-1111-4111-8111-111111111111';
export const LOCAL_BRANCH_B_ID = '11111111-1111-4111-8111-111111111112';
export const LOCAL_USER_ID = '22222222-2222-4222-8222-222222222222';

/* ---------------- storage ---------------- */

const STORAGE_KEY = 'hardwareshop.localdb.v1';
const DB_VERSION = 1;

type Row = Record<string, any>;

interface LocalDatabase {
  meta: { version: number };
  locations: Location[];
  users: User[];
  categories: Category[];
  products: Product[];
  product_stock: ProductStock[];
  suppliers: Supplier[];
  customers: Customer[];
  invoices: Invoice[];
  invoice_items: InvoiceItem[];
  purchases: Purchase[];
  purchase_items: PurchaseItem[];
  payments: Payment[];
  stock_adjustments: StockAdjustment[];
  stock_transfers: StockTransfer[];
  audit_log: AuditLog[];
}

const nowIso = () => new Date().toISOString();
const today = () => new Date().toISOString().split('T')[0];

function uuid(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/* ---------------- seed data ---------------- */

function seed(): LocalDatabase {
  const ts = nowIso();

  const locations: Location[] = [
    { id: LOCAL_LOCATION_ID, name: 'Main Branch', address: '123 Main Street', phone: '9876543210', is_active: true, created_at: ts, updated_at: ts },
    { id: LOCAL_BRANCH_B_ID, name: 'Branch B', address: '456 Second Avenue', phone: '9876543211', is_active: true, created_at: ts, updated_at: ts },
  ];

  const users: User[] = [
    { id: LOCAL_USER_ID, email: 'admin@shop.com', full_name: 'Shop Owner', role: 'owner', location_id: LOCAL_LOCATION_ID, is_active: true, created_at: ts, updated_at: ts },
  ];

  const cat = (n: number, name: string): Category => ({
    id: `44444444-4444-4444-8444-${String(n).padStart(12, '0')}`,
    name,
    description: null,
    parent_id: null,
    created_at: ts,
  });

  const categories: Category[] = [
    cat(1, 'Tools'),
    cat(2, 'Electrical'),
    cat(3, 'Plumbing'),
    cat(4, 'Paints'),
    cat(5, 'Fasteners'),
  ];

  interface SeedProduct {
    name: string; sku: string; barcode: string; category: number;
    unit?: string; purchase: number; selling: number; reorder?: number;
    main: number; branch: number;
  }

  const seedProducts: SeedProduct[] = [
    { name: 'Hammer 500g', sku: 'HAM-500', barcode: '8901000000017', category: 1, purchase: 120, selling: 180, main: 24, branch: 10 },
    { name: 'Screwdriver Set 6pc', sku: 'SCR-SET6', barcode: '8901000000024', category: 1, purchase: 210, selling: 320, main: 12, branch: 5 },
    { name: 'Adjustable Wrench 10"', sku: 'WRN-10', barcode: '8901000000031', category: 1, purchase: 240, selling: 360, main: 8, branch: 3 },
    { name: 'LED Bulb 9W', sku: 'LED-9W', barcode: '8901000000048', category: 2, purchase: 45, selling: 79, main: 60, branch: 25 },
    { name: 'Extension Board 4-Socket', sku: 'EXT-4S', barcode: '8901000000055', category: 2, purchase: 260, selling: 399, main: 15, branch: 6 },
    { name: 'Copper Wire 1.5mm (90m)', sku: 'WIR-15', barcode: '8901000000062', category: 2, unit: 'roll', purchase: 1100, selling: 1450, reorder: 5, main: 6, branch: 2 },
    { name: 'PVC Pipe 1" (10ft)', sku: 'PVC-1IN', barcode: '8901000000079', category: 3, purchase: 180, selling: 250, main: 30, branch: 12 },
    { name: 'Brass Tap 1/2"', sku: 'TAP-BR12', barcode: '8901000000086', category: 3, purchase: 320, selling: 480, main: 10, branch: 4 },
    { name: 'Wall Putty 20kg', sku: 'PUT-20', barcode: '8901000000093', category: 4, unit: 'bag', purchase: 480, selling: 640, main: 20, branch: 8 },
    { name: 'Emulsion Paint 4L', sku: 'PNT-EM4', barcode: '8901000000109', category: 4, unit: 'tin', purchase: 850, selling: 1150, main: 8, branch: 3 },
    { name: 'Wood Screws 2" (100pc)', sku: 'SCR-W2', barcode: '8901000000116', category: 5, unit: 'box', purchase: 95, selling: 140, main: 45, branch: 20 },
    { name: 'Hex Bolts M10 (50pc)', sku: 'BLT-M10', barcode: '8901000000123', category: 5, unit: 'box', purchase: 240, selling: 330, main: 18, branch: 7 },
  ];

  const products: Product[] = [];
  const product_stock: ProductStock[] = [];

  seedProducts.forEach((p, i) => {
    const id = `33333333-3333-4333-8333-${String(i + 1).padStart(12, '0')}`;
    products.push({
      id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      category_id: categories[p.category - 1].id,
      unit: p.unit || 'pcs',
      purchase_price: p.purchase,
      selling_price: p.selling,
      gst_rate: 18,
      reorder_level: p.reorder ?? 10,
      description: null,
      is_active: true,
      created_at: ts,
      updated_at: ts,
    });
    product_stock.push({
      id: uuid(), product_id: id, location_id: LOCAL_LOCATION_ID,
      quantity: p.main, reserved_quantity: 0, last_updated: ts,
    });
    product_stock.push({
      id: uuid(), product_id: id, location_id: LOCAL_BRANCH_B_ID,
      quantity: p.branch, reserved_quantity: 0, last_updated: ts,
    });
  });

  const suppliers: Supplier[] = [
    {
      id: '55555555-5555-4555-8555-000000000001', name: 'Sharma Traders',
      contact_person: 'Vikram Sharma', phone: '9812345678', email: 'sharma@traders.in',
      address: 'Market Road', gst_number: '27ABCDE1234F1Z5', opening_balance: 0,
      is_active: true, created_at: ts, updated_at: ts,
    },
    {
      id: '55555555-5555-4555-8555-000000000002', name: 'Gupta Hardware Supply',
      contact_person: 'Anil Gupta', phone: '9823456789', email: 'gupta@supply.in',
      address: 'Industrial Area', gst_number: null, opening_balance: 0,
      is_active: true, created_at: ts, updated_at: ts,
    },
  ];

  const customers: Customer[] = [
    {
      id: '66666666-6666-4666-8666-000000000001', name: 'Walk-in Customer',
      phone: null, email: null, address: null, gst_number: null,
      opening_balance: 0, is_walk_in: true, is_active: true, created_at: ts, updated_at: ts,
    },
    {
      id: '66666666-6666-4666-8666-000000000002', name: 'Ramesh Kumar',
      phone: '9900112233', email: null, address: 'Sector 12', gst_number: null,
      opening_balance: 0, is_walk_in: false, is_active: true, created_at: ts, updated_at: ts,
    },
  ];

  return {
    meta: { version: DB_VERSION },
    locations,
    users,
    categories,
    products,
    product_stock,
    suppliers,
    customers,
    invoices: [],
    invoice_items: [],
    purchases: [],
    purchase_items: [],
    payments: [],
    stock_adjustments: [],
    stock_transfers: [],
    audit_log: [],
  };
}

/* ---------------- persistence ---------------- */

let memoryFallback: LocalDatabase | null = null;

function readStorage(): LocalDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seed();
    const parsed = JSON.parse(raw) as LocalDatabase;
    if (!parsed || parsed.meta?.version !== DB_VERSION) return seed();
    return parsed;
  } catch {
    return memoryFallback || seed();
  }
}

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    memoryFallback = db;
  }
}

let db: LocalDatabase = readStorage();
save();

/* ---------------- helpers ---------------- */

const REF_COL: Record<string, string> = {
  categories: 'category_id',
  customers: 'customer_id',
  users: 'user_id',
  suppliers: 'supplier_id',
  locations: 'location_id',
  products: 'product_id',
  invoices: 'invoice_id',
  purchases: 'purchase_id',
};

const SINGULAR: Record<string, string> = {
  products: 'product',
  invoices: 'invoice',
  purchases: 'purchase',
  categories: 'category',
  users: 'user',
  customers: 'customer',
  suppliers: 'supplier',
  locations: 'location',
  product_stock: 'product',
};

const UPDATED_AT_TABLES = new Set([
  'users', 'products', 'product_stock', 'suppliers',
  'customers', 'invoices', 'purchases', 'stock_transfers',
]);

function table(name: string): Row[] {
  const t = (db as unknown as Record<string, Row[]>)[name];
  if (!Array.isArray(t)) throw new Error(`Unknown table: ${name}`);
  return t;
}

function getPath(row: Row, path: string): any {
  return path.split('.').reduce<any>((acc, key) => (acc == null ? acc : acc[key]), row);
}

function looseEq(a: any, b: any): boolean {
  if (a === b) return true;
  if (a == null || b == null) return a == null && b == null;
  return String(a) === String(b);
}

function compare(a: any, b: any): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const sa = String(a);
  const sb = String(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function sameMonth(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
}

function yymm(): string {
  const d = new Date();
  return String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0');
}

function locationCode(locationId: string): string {
  const loc = db.locations.find(l => l.id === locationId);
  return (loc?.name || 'LOC').substring(0, 3).toUpperCase();
}

function nextNumber(
  tableName: 'invoices' | 'purchases' | 'stock_transfers',
  locationId?: string,
  template?: (code: string, stamp: string, seq: string) => string
): string {
  const rows = table(tableName);
  const sameMonthRows = rows.filter(r => sameMonth(r.created_at || r.initiated_at));
  const seq = String(sameMonthRows.length + 1).padStart(4, '0');
  const code = locationId ? locationCode(locationId) : '';
  const stamp = yymm();
  if (template) return template(code, stamp, seq);
  if (tableName === 'purchases') return `${code}-PUR-${stamp}-${seq}`;
  return `${code}-${stamp}-${seq}`;
}

function stockRow(productId: string, locationId: string): Row | undefined {
  return db.product_stock.find(s => s.product_id === productId && s.location_id === locationId) as unknown as Row | undefined;
}

function addStock(productId: string, locationId: string, delta: number, floorAtZero = false): void {
  const existing = stockRow(productId, locationId);
  if (existing) {
    const next = existing.quantity + delta;
    existing.quantity = floorAtZero ? Math.max(0, next) : next;
    existing.last_updated = nowIso();
    return;
  }
  db.product_stock.push({
    id: uuid(),
    product_id: productId,
    location_id: locationId,
    quantity: floorAtZero ? Math.max(0, delta) : delta,
    reserved_quantity: 0,
    last_updated: nowIso(),
  } as ProductStock);
}

/* ---------------- row defaults + triggers ---------------- */

function applyDefaults(tableName: string, row: Row): void {
  const ts = nowIso();
  if (!row.id) row.id = uuid();
  if (row.created_at === undefined && tableName !== 'product_stock') row.created_at = ts;
  if (UPDATED_AT_TABLES.has(tableName) && row.updated_at === undefined) row.updated_at = ts;

  switch (tableName) {
    case 'locations':
      if (row.is_active === undefined) row.is_active = true;
      break;
    case 'users':
      if (row.is_active === undefined) row.is_active = true;
      break;
    case 'products':
      if (row.unit === undefined) row.unit = 'pcs';
      if (row.purchase_price === undefined) row.purchase_price = 0;
      if (row.selling_price === undefined) row.selling_price = 0;
      if (row.gst_rate === undefined) row.gst_rate = 0;
      if (row.reorder_level === undefined) row.reorder_level = 10;
      if (row.is_active === undefined) row.is_active = true;
      break;
    case 'product_stock':
      if (row.quantity === undefined) row.quantity = 0;
      if (row.reserved_quantity === undefined) row.reserved_quantity = 0;
      if (row.last_updated === undefined) row.last_updated = ts;
      break;
    case 'suppliers':
      if (row.opening_balance === undefined) row.opening_balance = 0;
      if (row.is_active === undefined) row.is_active = true;
      break;
    case 'customers':
      if (row.opening_balance === undefined) row.opening_balance = 0;
      if (row.is_walk_in === undefined) row.is_walk_in = false;
      if (row.is_active === undefined) row.is_active = true;
      break;
    case 'invoices':
      if (row.invoice_date === undefined) row.invoice_date = today();
      if (row.discount_amount === undefined) row.discount_amount = 0;
      if (row.tax_amount === undefined) row.tax_amount = 0;
      if (row.paid_amount === undefined) row.paid_amount = 0;
      if (row.payment_status === undefined) row.payment_status = 'pending';
      if (row.is_deleted === undefined) row.is_deleted = false;
      if (!row.invoice_number) {
        row.invoice_number = nextNumber('invoices', row.location_id, (c, s, q) => `${c}-${s}-${q}`);
      }
      break;
    case 'invoice_items':
      if (row.discount_percent === undefined) row.discount_percent = 0;
      if (row.gst_rate === undefined) row.gst_rate = 0;
      if (row.gst_amount === undefined) row.gst_amount = 0;
      break;
    case 'purchases':
      if (row.purchase_date === undefined) row.purchase_date = today();
      if (row.tax_amount === undefined) row.tax_amount = 0;
      if (row.paid_amount === undefined) row.paid_amount = 0;
      if (row.payment_status === undefined) row.payment_status = 'pending';
      if (row.is_deleted === undefined) row.is_deleted = false;
      if (!row.purchase_number) {
        row.purchase_number = nextNumber('purchases', row.location_id, (c, s, q) => `${c}-PUR-${s}-${q}`);
      }
      break;
    case 'purchase_items':
      if (row.gst_rate === undefined) row.gst_rate = 0;
      if (row.gst_amount === undefined) row.gst_amount = 0;
      break;
    case 'payments':
      if (row.payment_date === undefined) row.payment_date = today();
      break;
    case 'stock_adjustments':
      if (row.created_at === undefined) row.created_at = ts;
      break;
    case 'stock_transfers':
      if (row.status === undefined) row.status = 'pending';
      if (row.initiated_at === undefined) row.initiated_at = ts;
      if (row.approved_by === undefined) row.approved_by = null;
      if (row.completed_at === undefined) row.completed_at = null;
      if (row.notes === undefined) row.notes = null;
      if (!row.transfer_number) {
        row.transfer_number = nextNumber('stock_transfers', undefined, (_c, s, q) => `TRF-${s}-${q}`);
      }
      break;
    case 'audit_log':
      if (row.old_data === undefined) row.old_data = null;
      if (row.new_data === undefined) row.new_data = null;
      if (row.ip_address === undefined) row.ip_address = null;
      break;
  }
}

/** Mirrors the DB triggers: sales reduce stock, purchases increase stock. */
function afterInsert(tableName: string, row: Row): void {
  if (tableName === 'invoice_items') {
    const invoice = db.invoices.find(i => i.id === row.invoice_id);
    if (invoice) addStock(row.product_id, invoice.location_id, -Math.abs(Number(row.quantity) || 0));
    return;
  }
  if (tableName === 'purchase_items') {
    const purchase = db.purchases.find(p => p.id === row.purchase_id);
    if (purchase) addStock(row.product_id, purchase.location_id, Math.abs(Number(row.quantity) || 0));
  }
}

/* ---------------- query builder ---------------- */

type Filter = { col: string; op: string; value: any };

const JOIN_RE = /([A-Za-z_][A-Za-z0-9_]*):([A-Za-z_][A-Za-z0-9_]*)(?:!([A-Za-z_][A-Za-z0-9_]*))?\(/g;

interface JoinSpec { alias: string; table: string; hint?: string }

function parseSelect(select: string): JoinSpec[] {
  const specs: JoinSpec[] = [];
  JOIN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = JOIN_RE.exec(select)) !== null) {
    specs.push({ alias: m[1], table: m[2], hint: m[3] });
  }
  return specs;
}

class LocalQuery implements PromiseLike<{ data: any; error: any }> {
  private tableName: string;
  private operation: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private selectString = '*';
  private filters: Filter[] = [];
  private orGroups: Filter[][] = [];
  private orders: Array<{ col: string; ascending: boolean }> = [];
  private maxRows: number | null = null;
  private isSingle = false;
  private payload: any = null;
  private returnsRows = false;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  select(selectString = '*'): this {
    this.selectString = String(selectString);
    if (this.operation !== 'select') this.returnsRows = true;
    return this;
  }

  eq(col: string, value: any): this { this.filters.push({ col, op: 'eq', value }); return this; }
  neq(col: string, value: any): this { this.filters.push({ col, op: 'neq', value }); return this; }
  gt(col: string, value: any): this { this.filters.push({ col, op: 'gt', value }); return this; }
  gte(col: string, value: any): this { this.filters.push({ col, op: 'gte', value }); return this; }
  lt(col: string, value: any): this { this.filters.push({ col, op: 'lt', value }); return this; }
  lte(col: string, value: any): this { this.filters.push({ col, op: 'lte', value }); return this; }

  in(col: string, values: any[]): this {
    this.filters.push({ col, op: 'in', value: values });
    return this;
  }

  or(expression: string): this {
    const group: Filter[] = expression
      .split(',')
      .map(part => part.trim())
      .map(part => {
        const match = part.match(/^([A-Za-z_][\w.]*)\.(\w+)\.(.*)$/);
        if (!match) return null;
        return { col: match[1], op: match[2], value: match[3] } as Filter;
      })
      .filter((f): f is Filter => f !== null);
    if (group.length) this.orGroups.push(group);
    return this;
  }

  order(col: string, options?: { ascending?: boolean }): this {
    this.orders.push({ col, ascending: options?.ascending !== false });
    return this;
  }

  limit(count: number): this {
    this.maxRows = count;
    return this;
  }

  single(): this {
    this.isSingle = true;
    return this;
  }

  maybeSingle(): this {
    this.isSingle = true;
    return this;
  }

  insert(payload: Row | Row[]): this {
    this.operation = 'insert';
    this.payload = payload;
    return this;
  }

  update(payload: Row): this {
    this.operation = 'update';
    this.payload = payload;
    return this;
  }

  delete(): this {
    this.operation = 'delete';
    return this;
  }

  then<TResult1 = { data: any; error: any }, TResult2 = never>(
    onfulfilled?: ((value: { data: any; error: any }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private execute(): Promise<{ data: any; error: any }> {
    try {
      if (this.operation === 'select') return Promise.resolve({ data: this.runSelect(), error: null });
      if (this.operation === 'insert') return Promise.resolve({ data: this.runInsert(), error: null });
      if (this.operation === 'update') return Promise.resolve({ data: this.runUpdate(), error: null });
      return Promise.resolve({ data: this.runDelete(), error: null });
    } catch (err: any) {
      return Promise.resolve({ data: null, error: { message: err?.message || 'Local database error', code: 'LOCAL_DB' } });
    }
  }

  /* --- read --- */

  private hydrate(row: Row): Row {
    const joins = parseSelect(this.selectString);
    if (!joins.length) return { ...row };

    const out: Row = { ...row };
    for (const spec of joins) {
      const target = table(spec.table);
      if (spec.hint) {
        out[spec.alias] = target.find(r => r.id === row[spec.hint as string]) || null;
        continue;
      }
      const fk = REF_COL[spec.table];
      if (fk && row[fk] !== undefined) {
        out[spec.alias] = target.find(r => r.id === row[fk]) || null;
      } else {
        const backFk = `${SINGULAR[this.tableName] || this.tableName}_id`;
        out[spec.alias] = target.filter(r => r[backFk] === row.id);
      }
    }
    return out;
  }

  private matchesFilter(row: Row, filter: Filter): boolean {
    const current = getPath(row, filter.col);
    switch (filter.op) {
      case 'eq': return looseEq(current, filter.value);
      case 'neq': return !looseEq(current, filter.value);
      case 'gt': return current != null && compare(current, filter.value) > 0;
      case 'gte': return current != null && compare(current, filter.value) >= 0;
      case 'lt': return current != null && compare(current, filter.value) < 0;
      case 'lte': return current != null && compare(current, filter.value) <= 0;
      case 'in': return Array.isArray(filter.value) && filter.value.some((v: any) => looseEq(current, v));
      default: return true;
    }
  }

  private matches(row: Row): boolean {
    if (!this.filters.every(f => this.matchesFilter(row, f))) return false;
    return this.orGroups.every(group => group.some(f => this.matchesFilter(row, f)));
  }

  private runSelect(): any {
    let rows = table(this.tableName).filter(r => this.matches(r)).map(r => this.hydrate(r));

    for (const order of [...this.orders].reverse()) {
      rows = rows.slice().sort((a, b) => {
        const av = getPath(a, order.col);
        const bv = getPath(b, order.col);
        if (av == null && bv == null) return 0;
        if (av == null) return order.ascending ? -1 : 1;
        if (bv == null) return order.ascending ? 1 : -1;
        const cmp = compare(av, bv);
        return order.ascending ? cmp : -cmp;
      });
    }

    if (this.maxRows != null) rows = rows.slice(0, this.maxRows);
    if (this.isSingle) return rows[0] ?? null;
    return rows;
  }

  /* --- write --- */

  private insertOne(item: Row): Row {
    const row: Row = { ...item };
    applyDefaults(this.tableName, row);
    table(this.tableName).push(row);
    afterInsert(this.tableName, row);
    return row;
  }

  private runInsert(): any {
    const items: Row[] = Array.isArray(this.payload) ? this.payload : [this.payload];
    const inserted = items.map(item => this.insertOne(item));
    save();
    if (!this.returnsRows) return null;
    return this.isSingle ? inserted[0] ?? null : inserted;
  }

  private runUpdate(): any {
    const updates: Row = { ...this.payload };
    delete updates.id;
    if (UPDATED_AT_TABLES.has(this.tableName)) updates.updated_at = nowIso();

    const rows = table(this.tableName).filter(r => this.matches(r));
    for (const row of rows) Object.assign(row, updates);
    save();

    if (!this.returnsRows) return null;
    return this.isSingle ? rows[0] ?? null : rows;
  }

  private runDelete(): any {
    const rows = table(this.tableName);
    const removed = rows.filter(r => this.matches(r));
    const remaining = rows.filter(r => !this.matches(r));
    (db as unknown as Record<string, Row[]>)[this.tableName] = remaining;

    // Minimal referential cleanup for the tables the UI can hard-delete.
    if (this.tableName === 'locations') {
      const removedIds = new Set(removed.map(r => r.id));
      db.product_stock = db.product_stock.filter(s => !removedIds.has(s.location_id));
    }
    if (this.tableName === 'invoices') {
      const removedIds = new Set(removed.map(r => r.id));
      db.invoice_items = db.invoice_items.filter(i => !removedIds.has(i.invoice_id));
    }
    if (this.tableName === 'purchases') {
      const removedIds = new Set(removed.map(r => r.id));
      db.purchase_items = db.purchase_items.filter(i => !removedIds.has(i.purchase_id));
    }
    if (this.tableName === 'products') {
      const removedIds = new Set(removed.map(r => r.id));
      db.product_stock = db.product_stock.filter(s => !removedIds.has(s.product_id));
    }

    save();
    if (!this.returnsRows) return null;
    return this.isSingle ? removed[0] ?? null : removed;
  }
}

/* ---------------- client surface ---------------- */

const session = {
  access_token: 'local',
  token_type: 'local',
  user: {
    id: LOCAL_USER_ID,
    email: 'admin@shop.com',
    app_metadata: {},
    user_metadata: {},
    aud: 'local',
    created_at: nowIso(),
  },
};

export const localClient = {
  from(tableName: string): LocalQuery {
    return new LocalQuery(tableName);
  },

  rpc(fn: string, params: Record<string, any> = {}): Promise<{ data: any; error: any }> {
    try {
      if (fn === 'increment_stock') {
        addStock(params.p_product_id, params.p_location_id, Math.abs(Number(params.p_quantity) || 0));
        save();
      } else if (fn === 'decrement_stock') {
        addStock(params.p_product_id, params.p_location_id, -Math.abs(Number(params.p_quantity) || 0), true);
        save();
      }
      return Promise.resolve({ data: null, error: null });
    } catch (err: any) {
      return Promise.resolve({ data: null, error: { message: err?.message || 'RPC failed' } });
    }
  },

  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    getUser: async () => ({ data: { user: session.user }, error: null }),
    signInWithPassword: async () => ({ data: { session, user: session.user }, error: null }),
    signOut: async () => ({ error: null }),
    onAuthStateChange: (callback: (event: string, s: typeof session) => void) => {
      void callback;
      return { data: { subscription: { unsubscribe: () => {} } } };
    },
  },
};

export function isLocalMode(): boolean {
  return true;
}
