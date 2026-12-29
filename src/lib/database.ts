import { supabase } from './supabase';
import type {
  Product, ProductStock, ProductWithStock, Category, Supplier,
  Customer, Invoice, InvoiceItem, Purchase, PurchaseItem,
  Payment, StockAdjustment, StockTransfer, Location, AuditLog
} from './types';

// ============================================================
// PRODUCTS
// ============================================================
export async function getProducts(locationId?: string): Promise<ProductWithStock[]> {
  if (!supabase) return [];

  let query = supabase
    .from('products')
    .select('*, category:categories(*), stock:product_stock(*)')
    .eq('is_active', true)
    .order('name');

  const { data, error } = await query;
  if (error) throw error;

  let products = (data || []) as unknown as ProductWithStock[];

  if (locationId) {
    products = products.map(p => ({
      ...p,
      total_stock: p.stock.find(s => s.location_id === locationId)?.quantity || 0,
    }));
  } else {
    products = products.map(p => ({
      ...p,
      total_stock: p.stock.reduce((sum, s) => sum + s.quantity, 0),
    }));
  }

  return products;
}

export async function getProductByBarcode(barcode: string): Promise<ProductWithStock | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('products')
    .select('*, category:categories(*), stock:product_stock(*)')
    .eq('barcode', barcode)
    .eq('is_active', true)
    .single();

  if (error || !data) return null;
  return data as unknown as ProductWithStock;
}

export async function createProduct(product: Partial<Product>, userId?: string, locationId?: string): Promise<Product> {
  if (!supabase) throw new Error('Offline');

  const { data, error } = await supabase
    .from('products')
    .insert(product)
    .select()
    .single();

  if (error) throw error;

  // Opening stock row for the location the product was created at
  if (locationId && data) {
    await supabase.from('product_stock').insert({
      product_id: data.id,
      location_id: locationId,
      quantity: 0,
    });
  }

  if (userId && data) {
    await createAuditLog(userId, locationId || null, 'create', 'products', data.id, null, product as Record<string, unknown>);
  }

  return data as Product;
}

export async function updateProduct(id: string, updates: Partial<Product>, userId?: string, locationId?: string): Promise<Product> {
  if (!supabase) throw new Error('Offline');

  // Fetch old data for audit
  let oldData: Record<string, unknown> | null = null;
  if (userId) {
    const { data: old } = await supabase.from('products').select('*').eq('id', id).single();
    oldData = old as Record<string, unknown> || null;
  }

  const { data, error } = await supabase
    .from('products')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;

  if (userId && data) {
    await createAuditLog(userId, locationId || null, 'update', 'products', id, oldData, updates as Record<string, unknown>);
  }

  return data as Product;
}

export async function deleteProduct(id: string, userId?: string, locationId?: string): Promise<void> {
  if (!supabase) throw new Error('Offline');

  const { error } = await supabase
    .from('products')
    .update({ is_active: false })
    .eq('id', id);

  if (error) throw error;

  if (userId) {
    await createAuditLog(userId, locationId || null, 'delete', 'products', id);
  }
}

// ============================================================
// CATEGORIES
// ============================================================
export async function getCategories(): Promise<Category[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('name');

  if (error) throw error;
  return (data || []) as Category[];
}

export async function createCategory(category: Partial<Category>): Promise<Category> {
  if (!supabase) throw new Error('Offline');

  const { data, error } = await supabase
    .from('categories')
    .insert(category)
    .select()
    .single();

  if (error) throw error;
  return data as Category;
}

// ============================================================
// STOCK OPERATIONS
// ============================================================
export async function getStockByLocation(locationId: string): Promise<ProductStock[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('product_stock')
    .select('*')
    .eq('location_id', locationId);

  if (error) throw error;
  return (data || []) as ProductStock[];
}

export async function getLowStockProducts(locationId?: string): Promise<ProductWithStock[]> {
  if (!supabase) return [];

  const products = await getProducts(locationId);

  return products.filter(p => {
    if (locationId) {
      return (p.total_stock || 0) <= p.reorder_level;
    }
    return p.stock.some(s => s.quantity <= p.reorder_level);
  });
}

export async function adjustStock(
  productId: string,
  locationId: string,
  adjustmentType: 'add' | 'remove' | 'set',
  quantity: number,
  reason: string,
  userId: string
): Promise<StockAdjustment> {
  if (!supabase) throw new Error('Offline');

  // Get current stock
  const { data: currentStock } = await supabase
    .from('product_stock')
    .select('quantity')
    .eq('product_id', productId)
    .eq('location_id', locationId)
    .single();

  const previousQuantity = currentStock?.quantity || 0;
  let newQuantity: number;

  switch (adjustmentType) {
    case 'add':
      newQuantity = previousQuantity + quantity;
      break;
    case 'remove':
      newQuantity = Math.max(0, previousQuantity - quantity);
      break;
    case 'set':
      newQuantity = quantity;
      break;
  }

  // Update or insert stock
  if (currentStock) {
    const { error } = await supabase
      .from('product_stock')
      .update({ quantity: newQuantity, last_updated: new Date().toISOString() })
      .eq('product_id', productId)
      .eq('location_id', locationId);

    if (error) throw error;
  } else {
    const { error } = await supabase
      .from('product_stock')
      .insert({ product_id: productId, location_id: locationId, quantity: newQuantity });

    if (error) throw error;
  }

  // Log adjustment
  const adjustment = {
    product_id: productId,
    location_id: locationId,
    adjustment_type: adjustmentType,
    quantity,
    previous_quantity: previousQuantity,
    new_quantity: newQuantity,
    reason,
    user_id: userId,
  };

  const { data, error } = await supabase
    .from('stock_adjustments')
    .insert(adjustment)
    .select()
    .single();

  if (error) throw error;
  return data as StockAdjustment;
}

// ============================================================
// STOCK TRANSFERS
// ============================================================
export async function getStockTransfers(locationId?: string): Promise<StockTransfer[]> {
  if (!supabase) return [];

  let query = supabase
    .from('stock_transfers')
    .select('*, product:products(*), from_location:locations!from_location_id(*), to_location:locations!to_location_id(*)')
    .order('initiated_at', { ascending: false });

  if (locationId) {
    query = query.or(`from_location_id.eq.${locationId},to_location_id.eq.${locationId}`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as unknown as StockTransfer[];
}

export async function createStockTransfer(
  fromLocationId: string,
  toLocationId: string,
  productId: string,
  quantity: number,
  userId: string,
  notes?: string
): Promise<StockTransfer> {
  if (!supabase) throw new Error('Offline');

  const { data, error } = await supabase
    .from('stock_transfers')
    .insert({
      from_location_id: fromLocationId,
      to_location_id: toLocationId,
      product_id: productId,
      quantity,
      initiated_by: userId,
      notes,
    })
    .select()
    .single();

  if (error) throw error;
  return data as StockTransfer;
}

export async function updateStockTransferStatus(
  transferId: string,
  status: StockTransfer['status'],
  approvedBy?: string
): Promise<void> {
  if (!supabase) throw new Error('Offline');

  const updates: Record<string, unknown> = { status };
  if (approvedBy) updates.approved_by = approvedBy;
  if (status === 'completed') updates.completed_at = new Date().toISOString();

  const { error } = await supabase
    .from('stock_transfers')
    .update(updates)
    .eq('id', transferId);

  if (error) throw error;

  // If completed, actually move stock
  if (status === 'completed') {
    const { data: transfer } = await supabase
      .from('stock_transfers')
      .select('*')
      .eq('id', transferId)
      .single();

    if (transfer) {
      // Deduct from source
      await supabase.rpc('decrement_stock', {
        p_product_id: transfer.product_id,
        p_location_id: transfer.from_location_id,
        p_quantity: transfer.quantity,
      });

      // Add to destination
      await supabase.rpc('increment_stock', {
        p_product_id: transfer.product_id,
        p_location_id: transfer.to_location_id,
        p_quantity: transfer.quantity,
      });
    }
  }
}

// ============================================================
// LOCATIONS
// ============================================================
export async function getLocations(): Promise<Location[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('locations')
    .select('*')
    .eq('is_active', true)
    .order('name');

  if (error) throw error;
  return (data || []) as Location[];
}

export async function createLocation(location: Partial<Location>): Promise<Location> {
  if (!supabase) throw new Error('Offline');

  const { data, error } = await supabase
    .from('locations')
    .insert(location)
    .select()
    .single();

  if (error) throw error;
  return data as Location;
}

export async function updateLocation(id: string, updates: Partial<Location>): Promise<Location> {
  if (!supabase) throw new Error('Offline');

  const { data, error } = await supabase
    .from('locations')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as Location;
}

export async function deleteLocation(id: string): Promise<void> {
  if (!supabase) throw new Error('Offline');

  const { error } = await supabase
    .from('locations')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

// ============================================================
// STOCK ADJUSTMENTS
// ============================================================
export async function getStockAdjustments(locationId?: string): Promise<StockAdjustment[]> {
  if (!supabase) return [];

  let query = supabase
    .from('stock_adjustments')
    .select('*, product:products(*), location:locations(*)')
    .order('created_at', { ascending: false });

  if (locationId) {
    query = query.eq('location_id', locationId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as unknown as StockAdjustment[];
}

// ============================================================
// CUSTOMERS
// ============================================================
export async function getCustomers(): Promise<Customer[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('is_active', true)
    .order('name');

  if (error) throw error;
  return (data || []) as Customer[];
}

export async function getCustomerById(id: string): Promise<Customer | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) return null;
  return data as Customer;
}

export async function createCustomer(customer: Partial<Customer>): Promise<Customer> {
  if (!supabase) throw new Error('Offline');

  const { data, error } = await supabase
    .from('customers')
    .insert(customer)
    .select()
    .single();

  if (error) throw error;
  return data as Customer;
}

export async function updateCustomer(id: string, updates: Partial<Customer>): Promise<Customer> {
  if (!supabase) throw new Error('Offline');

  const { data, error } = await supabase
    .from('customers')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as Customer;
}

export async function getOrCreateWalkInCustomer(locationId: string): Promise<Customer> {
  if (!supabase) throw new Error('Offline');

  // Try to find existing walk-in customer
  const { data: existing } = await supabase
    .from('customers')
    .select('*')
    .eq('name', 'Walk-in Customer')
    .eq('is_walk_in', true)
    .eq('is_active', true)
    .limit(1)
    .single();

  if (existing) return existing as Customer;

  // Create walk-in customer
  const { data, error } = await supabase
    .from('customers')
    .insert({
      name: 'Walk-in Customer',
      is_walk_in: true,
    })
    .select()
    .single();

  if (error) throw error;
  return data as Customer;
}

// ============================================================
// INVOICES
// ============================================================
export async function getInvoices(locationId?: string, dateFrom?: string, dateTo?: string): Promise<Invoice[]> {
  if (!supabase) return [];

  let query = supabase
    .from('invoices')
    .select('*, customer:customers(*), user:users(*)')
    .eq('is_deleted', false)
    .order('created_at', { ascending: false });

  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  if (dateFrom) {
    query = query.gte('invoice_date', dateFrom);
  }
  if (dateTo) {
    query = query.lte('invoice_date', dateTo);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as unknown as Invoice[];
}

export async function getInvoiceById(id: string): Promise<Invoice | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('invoices')
    .select('*, customer:customers(*), user:users(*)')
    .eq('id', id)
    .single();

  if (error || !data) return null;

  const invoice = data as unknown as Invoice;

  // Fetch items
  const { data: items } = await supabase
    .from('invoice_items')
    .select('*, product:products(*)')
    .eq('invoice_id', id);

  (invoice as any).items = items || [];
  return invoice;
}

export async function createInvoice(
  invoice: {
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
    notes?: string;
  },
  items: Array<{
    product_id: string;
    quantity: number;
    unit_price: number;
    discount_percent: number;
    gst_rate: number;
    gst_amount: number;
    total: number;
  }>
): Promise<Invoice> {
  if (!supabase) throw new Error('Offline');

  // Insert invoice
  const { data: invoiceData, error: invoiceError } = await supabase
    .from('invoices')
    .insert({
      location_id: invoice.location_id,
      customer_id: invoice.customer_id,
      user_id: invoice.user_id,
      invoice_date: invoice.invoice_date,
      subtotal: invoice.subtotal,
      discount_amount: invoice.discount_amount,
      tax_amount: invoice.tax_amount,
      total_amount: invoice.total_amount,
      paid_amount: invoice.paid_amount,
      payment_status: invoice.payment_status,
      payment_mode: invoice.payment_mode,
      notes: invoice.notes || null,
    })
    .select()
    .single();

  if (invoiceError) throw invoiceError;

  // Insert invoice items
  const itemsWithInvoiceId = items.map(item => ({
    ...item,
    invoice_id: invoiceData.id,
  }));

  const { error: itemsError } = await supabase
    .from('invoice_items')
    .insert(itemsWithInvoiceId);

  if (itemsError) throw itemsError;

  // Update customer balance if credit
  if (invoice.payment_status === 'credit' || invoice.payment_status === 'partial') {
    const due = invoice.total_amount - invoice.paid_amount;
    if (invoice.customer_id && due > 0) {
      const { data: customer } = await supabase
        .from('customers')
        .select('opening_balance')
        .eq('id', invoice.customer_id)
        .single();

      if (customer) {
        await supabase
          .from('customers')
          .update({ opening_balance: (customer.opening_balance || 0) + due })
          .eq('id', invoice.customer_id);
      }
    }
  }

  // Audit log
  await createAuditLog(
    invoice.user_id,
    invoice.location_id,
    'create',
    'invoices',
    invoiceData.id,
    null,
    { ...invoice, items } as Record<string, unknown>
  );

  return getInvoiceById(invoiceData.id) as Promise<Invoice>;
}

export async function voidInvoice(invoiceId: string, userId: string): Promise<void> {
  if (!supabase) throw new Error('Offline');

  // Fetch invoice with items
  const { data: invoice, error: fetchError } = await supabase
    .from('invoices')
    .select('*')
    .eq('id', invoiceId)
    .single();

  if (fetchError || !invoice) throw new Error('Invoice not found');

  // Fetch invoice items
  const { data: items } = await supabase
    .from('invoice_items')
    .select('*')
    .eq('invoice_id', invoiceId);

  // Reverse stock for each item
  if (items && items.length > 0) {
    for (const item of items) {
      await supabase.rpc('increment_stock', {
        p_product_id: item.product_id,
        p_location_id: invoice.location_id,
        p_quantity: item.quantity,
      });
    }
  }

  // Reverse customer balance for credit/partial payments
  if ((invoice.payment_status === 'credit' || invoice.payment_status === 'partial') && invoice.customer_id) {
    const due = invoice.total_amount - invoice.paid_amount;
    if (due > 0) {
      const { data: customer } = await supabase
        .from('customers')
        .select('opening_balance')
        .eq('id', invoice.customer_id)
        .single();

      if (customer) {
        await supabase
          .from('customers')
          .update({ opening_balance: Math.max(0, (customer.opening_balance || 0) - due) })
          .eq('id', invoice.customer_id);
      }
    }
  }

  // Mark invoice as voided
  const { error } = await supabase
    .from('invoices')
    .update({ is_deleted: true })
    .eq('id', invoiceId);

  if (error) throw error;

  await createAuditLog(userId, invoice.location_id, 'delete', 'invoices', invoiceId);
}

// ============================================================
// SUPPLIERS
// ============================================================
export async function getSuppliers(): Promise<Supplier[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('suppliers')
    .select('*')
    .eq('is_active', true)
    .order('name');

  if (error) throw error;
  return (data || []) as Supplier[];
}

export async function getSupplierById(id: string): Promise<Supplier | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('suppliers')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) return null;
  return data as Supplier;
}

export async function createSupplier(supplier: Partial<Supplier>): Promise<Supplier> {
  if (!supabase) throw new Error('Offline');

  const { data, error } = await supabase
    .from('suppliers')
    .insert(supplier)
    .select()
    .single();

  if (error) throw error;
  return data as Supplier;
}

export async function updateSupplier(id: string, updates: Partial<Supplier>): Promise<Supplier> {
  if (!supabase) throw new Error('Offline');

  const { data, error } = await supabase
    .from('suppliers')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as Supplier;
}

export async function getSupplierBalance(supplierId: string): Promise<number> {
  if (!supabase) return 0;

  const { data } = await supabase
    .from('suppliers')
    .select('opening_balance')
    .eq('id', supplierId)
    .single();

  return data?.opening_balance || 0;
}

// ============================================================
// PURCHASES
// ============================================================
export async function getPurchases(locationId?: string): Promise<Purchase[]> {
  if (!supabase) return [];

  let query = supabase
    .from('purchases')
    .select('*, supplier:suppliers(*), user:users(*)')
    .eq('is_deleted', false)
    .order('created_at', { ascending: false });

  if (locationId) {
    query = query.eq('location_id', locationId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as unknown as Purchase[];
}

export async function getPurchaseById(id: string): Promise<Purchase | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('purchases')
    .select('*, supplier:suppliers(*), user:users(*)')
    .eq('id', id)
    .single();

  if (error || !data) return null;

  const purchase = data as unknown as Purchase;

  const { data: items } = await supabase
    .from('purchase_items')
    .select('*, product:products(*)')
    .eq('purchase_id', id);

  (purchase as any).items = items || [];
  return purchase;
}

export async function createPurchase(
  purchase: {
    location_id: string;
    supplier_id: string;
    user_id: string;
    purchase_date: string;
    subtotal: number;
    tax_amount: number;
    total_amount: number;
    paid_amount: number;
    payment_status: 'paid' | 'partial' | 'pending';
    notes?: string;
  },
  items: Array<{
    product_id: string;
    quantity: number;
    unit_cost: number;
    gst_rate: number;
    gst_amount: number;
    total: number;
  }>
): Promise<Purchase> {
  if (!supabase) throw new Error('Offline');

  // Insert purchase
  const { data: purchaseData, error: purchaseError } = await supabase
    .from('purchases')
    .insert({
      location_id: purchase.location_id,
      supplier_id: purchase.supplier_id,
      user_id: purchase.user_id,
      purchase_date: purchase.purchase_date,
      subtotal: purchase.subtotal,
      tax_amount: purchase.tax_amount,
      total_amount: purchase.total_amount,
      paid_amount: purchase.paid_amount,
      payment_status: purchase.payment_status,
      notes: purchase.notes || null,
    })
    .select()
    .single();

  if (purchaseError) throw purchaseError;

  // Insert purchase items (triggers auto-update stock)
  const itemsWithPurchaseId = items.map(item => ({
    ...item,
    purchase_id: purchaseData.id,
  }));

  const { error: itemsError } = await supabase
    .from('purchase_items')
    .insert(itemsWithPurchaseId);

  if (itemsError) throw itemsError;

  // Update product cost prices
  for (const item of items) {
    await supabase
      .from('products')
      .update({ purchase_price: item.unit_cost })
      .eq('id', item.product_id);
  }

  // Update supplier balance if pending/partial
  if (purchase.payment_status === 'pending' || purchase.payment_status === 'partial') {
    const due = purchase.total_amount - purchase.paid_amount;
    if (due > 0) {
      const { data: supplier } = await supabase
        .from('suppliers')
        .select('opening_balance')
        .eq('id', purchase.supplier_id)
        .single();

      if (supplier) {
        await supabase
          .from('suppliers')
          .update({ opening_balance: (supplier.opening_balance || 0) + due })
          .eq('id', purchase.supplier_id);
      }
    }
  }

  // Audit log
  await createAuditLog(
    purchase.user_id,
    purchase.location_id,
    'create',
    'purchases',
    purchaseData.id,
    null,
    { ...purchase, items } as Record<string, unknown>
  );

  return getPurchaseById(purchaseData.id) as Promise<Purchase>;
}

// ============================================================
// PAYMENTS
// ============================================================
export async function getPayments(locationId?: string): Promise<Payment[]> {
  if (!supabase) return [];

  let query = supabase
    .from('payments')
    .select('*')
    .order('created_at', { ascending: false });

  if (locationId) {
    query = query.eq('location_id', locationId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as Payment[];
}

export async function createPayment(payment: Partial<Payment>): Promise<Payment> {
  if (!supabase) throw new Error('Offline');

  const { data, error } = await supabase
    .from('payments')
    .insert(payment)
    .select()
    .single();

  if (error) throw error;
  return data as Payment;
}

// ============================================================
// AUDIT LOG
// ============================================================
export async function createAuditLog(
  userId: string | null,
  locationId: string | null,
  action: 'create' | 'update' | 'delete',
  tableName: string,
  recordId: string,
  oldData?: Record<string, unknown> | null,
  newData?: Record<string, unknown> | null
): Promise<void> {
  if (!supabase) return;

  await supabase.from('audit_log').insert({
    user_id: userId,
    location_id: locationId,
    action,
    table_name: tableName,
    record_id: recordId,
    old_data: oldData || null,
    new_data: newData || null,
  });
}
