export interface Location {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'owner' | 'staff' | 'accountant';
  location_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  parent_id: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  category_id: string | null;
  unit: string;
  purchase_price: number;
  selling_price: number;
  gst_rate: number;
  reorder_level: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductStock {
  id: string;
  product_id: string;
  location_id: string;
  quantity: number;
  reserved_quantity: number;
  last_updated: string;
}

export interface ProductWithStock extends Product {
  stock: ProductStock[];
  category?: Category;
  total_stock?: number;
}

export interface Supplier {
  id: string;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  gst_number: string | null;
  opening_balance: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  gst_number: string | null;
  opening_balance: number;
  is_walk_in: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  location_id: string;
  customer_id: string | null;
  user_id: string;
  invoice_date: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  payment_status: 'paid' | 'partial' | 'pending' | 'credit';
  payment_mode: 'cash' | 'upi' | 'card' | 'credit' | 'mixed' | null;
  notes: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  gst_rate: number;
  gst_amount: number;
  total: number;
  product?: Product;
}

export interface Purchase {
  id: string;
  purchase_number: string;
  location_id: string;
  supplier_id: string;
  user_id: string;
  purchase_date: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  payment_status: 'paid' | 'partial' | 'pending';
  notes: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  product_id: string;
  quantity: number;
  unit_cost: number;
  gst_rate: number;
  gst_amount: number;
  total: number;
  product?: Product;
}

export interface Payment {
  id: string;
  payment_type: 'receivable' | 'payable';
  reference_id: string;
  reference_type: 'invoice' | 'purchase';
  customer_id: string | null;
  supplier_id: string | null;
  location_id: string;
  amount: number;
  payment_mode: 'cash' | 'upi' | 'card' | 'bank_transfer' | null;
  payment_date: string;
  notes: string | null;
  created_at: string;
}

export interface StockAdjustment {
  id: string;
  product_id: string;
  location_id: string;
  adjustment_type: 'add' | 'remove' | 'set';
  quantity: number;
  previous_quantity: number;
  new_quantity: number;
  reason: string;
  user_id: string;
  created_at: string;
  product?: Product;
  location?: Location;
}

export interface StockTransfer {
  id: string;
  transfer_number: string;
  from_location_id: string;
  to_location_id: string;
  product_id: string;
  quantity: number;
  status: 'pending' | 'approved' | 'in_transit' | 'completed' | 'rejected';
  initiated_by: string;
  approved_by: string | null;
  notes: string | null;
  initiated_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  product?: Product;
  from_location?: Location;
  to_location?: Location;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  location_id: string | null;
  action: 'create' | 'update' | 'delete';
  table_name: string;
  record_id: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
  user?: User;
}

export interface SyncQueueItem {
  id: string;
  table_name: string;
  record_id: string;
  operation: 'create' | 'update' | 'delete';
  data: Record<string, unknown>;
  status: 'pending' | 'synced' | 'conflict' | 'failed';
  error_message: string | null;
  retry_count: number;
  created_at: string;
  synced_at: string | null;
}

export type Database = Record<string, unknown>;
