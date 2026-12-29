import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { getLocations, getProducts, getCustomers, getSuppliers } from '../lib/database';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Table } from '../components/ui/Table';
import { Badge } from '../components/ui/Badge';
import type { Location, ProductWithStock, Customer, Supplier } from '../lib/types';
import * as XLSX from 'xlsx';

type ReportTab = 'daybook' | 'sales' | 'stock' | 'outstanding' | 'gst';

export function Reports() {
  const { location, isOwner } = useAuth();
  const [activeTab, setActiveTab] = useState<ReportTab>('daybook');
  const [locations, setLocations] = useState<Location[]>([]);
  const [filterLocation, setFilterLocation] = useState<string>(isOwner ? '' : location?.id || '');
  const [dateFrom, setDateFrom] = useState(new Date().toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    getLocations().then(setLocations).catch(() => {});
  }, []);

  const tabs: { key: ReportTab; label: string }[] = [
    { key: 'daybook', label: 'Day Book' },
    { key: 'sales', label: 'Sales Report' },
    { key: 'stock', label: 'Stock Valuation' },
    { key: 'outstanding', label: 'Outstanding' },
    { key: 'gst', label: 'GST Summary' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reports & Accounts</h1>
        <p className="text-gray-600">View financial reports across locations</p>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto space-x-1 border-b border-gray-200 -mb-px">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === tab.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent>
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            {isOwner && (
              <div className="w-full sm:w-64">
                <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                <select
                  value={filterLocation}
                  onChange={(e) => setFilterLocation(e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Locations</option>
                  {locations.map(l => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
            )}
            <Input
              label="From Date"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <Input
              label="To Date"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Report Content */}
      {activeTab === 'daybook' && (
        <DayBookReport locationId={filterLocation || undefined} dateFrom={dateFrom} dateTo={dateTo} />
      )}
      {activeTab === 'sales' && (
        <SalesReport locationId={filterLocation || undefined} dateFrom={dateFrom} dateTo={dateTo} />
      )}
      {activeTab === 'stock' && (
        <StockValuationReport locationId={filterLocation || undefined} />
      )}
      {activeTab === 'outstanding' && (
        <OutstandingReport />
      )}
      {activeTab === 'gst' && (
        <GSTReport locationId={filterLocation || undefined} dateFrom={dateFrom} dateTo={dateTo} />
      )}
    </div>
  );
}

// ============================================================
// EXPORT UTILITY
// ============================================================
function exportToExcel(data: Record<string, unknown>[], filename: string) {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Report');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

function exportToCSV(data: Record<string, unknown>[], filename: string) {
  const ws = XLSX.utils.json_to_sheet(data);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================================
// DAY BOOK REPORT
// ============================================================
function DayBookReport({ locationId, dateFrom, dateTo }: { locationId?: string; dateFrom: string; dateTo: string }) {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!supabase) return;
      setLoading(true);

      let invQuery = supabase.from('invoices').select('*, customer:customers(*), location:locations(*)').eq('is_deleted', false).gte('invoice_date', dateFrom).lte('invoice_date', dateTo).order('invoice_date');
      let purQuery = supabase.from('purchases').select('*, supplier:suppliers(*), location:locations(*)').eq('is_deleted', false).gte('purchase_date', dateFrom).lte('purchase_date', dateTo).order('purchase_date');

      if (locationId) {
        invQuery = invQuery.eq('location_id', locationId);
        purQuery = purQuery.eq('location_id', locationId);
      }

      const [invRes, purRes] = await Promise.all([invQuery, purQuery]);
      setInvoices(invRes.data || []);
      setPurchases(purRes.data || []);
      setLoading(false);
    };
    fetchData();
  }, [locationId, dateFrom, dateTo]);

  const totalSales = invoices.reduce((sum: number, i: any) => sum + (i.total_amount || 0), 0);
  const totalPurchases = purchases.reduce((sum: number, p: any) => sum + (p.total_amount || 0), 0);

  const transactions = [
    ...invoices.map((i: any) => ({
      date: i.invoice_date,
      type: 'Sale',
      reference: i.invoice_number,
      party: i.customer?.name || 'Walk-in',
      location: i.location?.name || '-',
      debit: i.total_amount,
      credit: 0,
    })),
    ...purchases.map((p: any) => ({
      date: p.purchase_date,
      type: 'Purchase',
      reference: p.purchase_number,
      party: p.supplier?.name || '-',
      location: p.location?.name || '-',
      debit: 0,
      credit: p.total_amount,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const handleExport = () => {
    exportToExcel(transactions as Record<string, unknown>[], `DayBook_${dateFrom}_${dateTo}`);
  };

  if (loading) return <Card><CardContent><div className="text-center py-12 text-gray-500">Loading...</div></CardContent></Card>;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Day Book — {dateFrom} to {dateTo}</h2>
          <div className="flex space-x-2">
            <Button size="sm" variant="secondary" onClick={handleExport}>Export Excel</Button>
            <Button size="sm" variant="secondary" onClick={() => exportToCSV(transactions as Record<string, unknown>[], `DayBook_${dateFrom}_${dateTo}`)}>Export CSV</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-green-50 rounded-lg p-4">
            <p className="text-sm text-green-600">Total Sales</p>
            <p className="text-2xl font-bold text-green-700">₹{totalSales.toLocaleString()}</p>
          </div>
          <div className="bg-blue-50 rounded-lg p-4">
            <p className="text-sm text-blue-600">Total Purchases</p>
            <p className="text-2xl font-bold text-blue-700">₹{totalPurchases.toLocaleString()}</p>
          </div>
          <div className="bg-purple-50 rounded-lg p-4">
            <p className="text-sm text-purple-600">Net</p>
            <p className="text-2xl font-bold text-purple-700">₹{(totalSales - totalPurchases).toLocaleString()}</p>
          </div>
        </div>
        <Table
          columns={[
            { key: 'date', header: 'Date', render: (item: any) => item.date },
            { key: 'type', header: 'Type', render: (item: any) => <Badge variant={item.type === 'Sale' ? 'success' : 'info'}>{item.type}</Badge> },
            { key: 'reference', header: 'Reference', render: (item: any) => <span className="font-medium">{item.reference}</span> },
            { key: 'party', header: 'Party', render: (item: any) => item.party },
            { key: 'location', header: 'Location', render: (item: any) => item.location },
            { key: 'debit', header: 'Debit (₹)', render: (item: any) => item.debit > 0 ? <span className="text-green-600">{item.debit.toLocaleString()}</span> : '-' },
            { key: 'credit', header: 'Credit (₹)', render: (item: any) => item.credit > 0 ? <span className="text-red-600">{item.credit.toLocaleString()}</span> : '-' },
          ]}
          data={transactions}
          keyExtractor={(item: any) => `${item.date}-${item.reference}`}
          emptyMessage="No transactions found for this period"
        />
      </CardContent>
    </Card>
  );
}

// ============================================================
// SALES REPORT
// ============================================================
function SalesReport({ locationId, dateFrom, dateTo }: { locationId?: string; dateFrom: string; dateTo: string }) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!supabase) return;
      setLoading(true);

      let query = supabase
        .from('invoice_items')
        .select('*, invoice:invoices!invoice_id(invoice_date, location_id, customer_id, is_deleted), product:products(name, sku, category_id, category:categories(name))')
        .eq('invoice.is_deleted', false)
        .gte('invoice.invoice_date', dateFrom)
        .lte('invoice.invoice_date', dateTo);

      if (locationId) {
        query = query.eq('invoice.location_id', locationId);
      }

      const { data: items } = await query;
      setData(items || []);
      setLoading(false);
    };
    fetchData();
  }, [locationId, dateFrom, dateTo]);

  // Aggregate by product
  const productMap = new Map<string, { name: string; sku: string; qty: number; revenue: number; gst: number }>();
  data.forEach((item: any) => {
    const key = item.product?.id || 'unknown';
    const existing = productMap.get(key) || { name: item.product?.name || '-', sku: item.product?.sku || '-', qty: 0, revenue: 0, gst: 0 };
    existing.qty += item.quantity;
    existing.revenue += item.total;
    existing.gst += item.gst_amount;
    productMap.set(key, existing);
  });

  const productData = Array.from(productMap.values()).sort((a, b) => b.revenue - a.revenue);

  const handleExport = () => {
    exportToExcel(productData as Record<string, unknown>[], `SalesReport_${dateFrom}_${dateTo}`);
  };

  if (loading) return <Card><CardContent><div className="text-center py-12 text-gray-500">Loading...</div></CardContent></Card>;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Sales Report — {dateFrom} to {dateTo}</h2>
          <div className="flex space-x-2">
            <Button size="sm" variant="secondary" onClick={handleExport}>Export Excel</Button>
            <Button size="sm" variant="secondary" onClick={() => exportToCSV(productData as Record<string, unknown>[], `SalesReport_${dateFrom}_${dateTo}`)}>Export CSV</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table
          columns={[
            { key: 'name', header: 'Product', render: (item: any) => <div><p className="font-medium">{item.name}</p><p className="text-xs text-gray-500">{item.sku}</p></div> },
            { key: 'qty', header: 'Qty Sold', render: (item: any) => item.qty },
            { key: 'revenue', header: 'Revenue (₹)', render: (item: any) => `₹${item.revenue.toLocaleString()}` },
            { key: 'gst', header: 'GST (₹)', render: (item: any) => `₹${item.gst.toLocaleString()}` },
          ]}
          data={productData}
          keyExtractor={(item: any) => item.sku}
          emptyMessage="No sales data found"
        />
      </CardContent>
    </Card>
  );
}

// ============================================================
// STOCK VALUATION REPORT
// ============================================================
function StockValuationReport({ locationId }: { locationId?: string }) {
  const [products, setProducts] = useState<ProductWithStock[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getProducts(locationId).then(p => { setProducts(p); setLoading(false); }).catch(() => setLoading(false));
  }, [locationId]);

  const data = products
    .map(p => ({
      name: p.name,
      sku: p.sku,
      category: p.category?.name || '-',
      purchasePrice: p.purchase_price,
      sellingPrice: p.selling_price,
      stock: p.total_stock || 0,
      stockValue: (p.total_stock || 0) * p.purchase_price,
      retailValue: (p.total_stock || 0) * p.selling_price,
    }))
    .filter(p => p.stock > 0)
    .sort((a, b) => b.stockValue - a.stockValue);

  const totalValue = data.reduce((sum, d) => sum + d.stockValue, 0);
  const totalRetail = data.reduce((sum, d) => sum + d.retailValue, 0);

  const handleExport = () => {
    exportToExcel(data as Record<string, unknown>[], `StockValuation_${new Date().toISOString().split('T')[0]}`);
  };

  if (loading) return <Card><CardContent><div className="text-center py-12 text-gray-500">Loading...</div></CardContent></Card>;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Stock Valuation</h2>
          <div className="flex space-x-2">
            <Button size="sm" variant="secondary" onClick={handleExport}>Export Excel</Button>
            <Button size="sm" variant="secondary" onClick={() => exportToCSV(data as Record<string, unknown>[], `StockValuation_${new Date().toISOString().split('T')[0]}`)}>Export CSV</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div className="bg-blue-50 rounded-lg p-4">
            <p className="text-sm text-blue-600">Total Stock Value (Cost)</p>
            <p className="text-2xl font-bold text-blue-700">₹{totalValue.toLocaleString()}</p>
          </div>
          <div className="bg-green-50 rounded-lg p-4">
            <p className="text-sm text-green-600">Total Retail Value</p>
            <p className="text-2xl font-bold text-green-700">₹{totalRetail.toLocaleString()}</p>
          </div>
        </div>
        <Table
          columns={[
            { key: 'name', header: 'Product', render: (item: any) => <div><p className="font-medium">{item.name}</p><p className="text-xs text-gray-500">{item.sku}</p></div> },
            { key: 'category', header: 'Category', render: (item: any) => item.category },
            { key: 'stock', header: 'Stock', render: (item: any) => item.stock },
            { key: 'purchasePrice', header: 'Cost (₹)', render: (item: any) => `₹${item.purchasePrice}` },
            { key: 'sellingPrice', header: 'MRP (₹)', render: (item: any) => `₹${item.sellingPrice}` },
            { key: 'stockValue', header: 'Stock Value (₹)', render: (item: any) => <span className="font-medium">₹{item.stockValue.toLocaleString()}</span> },
          ]}
          data={data}
          keyExtractor={(item: any) => item.sku}
          emptyMessage="No stock found"
        />
      </CardContent>
    </Card>
  );
}

// ============================================================
// OUTSTANDING REPORT
// ============================================================
function OutstandingReport() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getCustomers(), getSuppliers()]).then(([c, s]) => {
      setCustomers(c);
      setSuppliers(s);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const customersWithDues = customers.filter(c => (c.opening_balance || 0) > 0);
  const suppliersWithDues = suppliers.filter(s => (s.opening_balance || 0) > 0);
  const totalReceivable = customersWithDues.reduce((sum, c) => sum + (c.opening_balance || 0), 0);
  const totalPayable = suppliersWithDues.reduce((sum, s) => sum + (s.opening_balance || 0), 0);

  const handleExportReceivables = () => {
    exportToExcel(customersWithDues.map(c => ({
      name: c.name,
      phone: c.phone || '-',
      balance: c.opening_balance,
    })) as Record<string, unknown>[], 'Outstanding_Receivables');
  };

  const handleExportPayables = () => {
    exportToExcel(suppliersWithDues.map(s => ({
      name: s.name,
      phone: s.phone || '-',
      balance: s.opening_balance,
    })) as Record<string, unknown>[], 'Outstanding_Payables');
  };

  if (loading) return <Card><CardContent><div className="text-center py-12 text-gray-500">Loading...</div></CardContent></Card>;

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardContent>
            <div className="bg-orange-50 rounded-lg p-4">
              <p className="text-sm text-orange-600">Total Receivables (Customers owe you)</p>
              <p className="text-2xl font-bold text-orange-700">₹{totalReceivable.toLocaleString()}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className="bg-red-50 rounded-lg p-4">
              <p className="text-sm text-red-600">Total Payables (You owe suppliers)</p>
              <p className="text-2xl font-bold text-red-700">₹{totalPayable.toLocaleString()}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Receivables */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Customer Dues (Receivables)</h2>
            <Button size="sm" variant="secondary" onClick={handleExportReceivables}>Export</Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table
            columns={[
              { key: 'name', header: 'Customer', render: (item: Customer) => <span className="font-medium">{item.name}</span> },
              { key: 'phone', header: 'Phone', render: (item: Customer) => item.phone || '-' },
              { key: 'balance', header: 'Amount Due (₹)', render: (item: Customer) => <span className="text-red-600 font-semibold">₹{(item.opening_balance || 0).toLocaleString()}</span> },
            ]}
            data={customersWithDues}
            keyExtractor={(item) => item.id}
            emptyMessage="No outstanding receivables"
          />
        </CardContent>
      </Card>

      {/* Payables */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Supplier Dues (Payables)</h2>
            <Button size="sm" variant="secondary" onClick={handleExportPayables}>Export</Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table
            columns={[
              { key: 'name', header: 'Supplier', render: (item: Supplier) => <span className="font-medium">{item.name}</span> },
              { key: 'phone', header: 'Phone', render: (item: Supplier) => item.phone || '-' },
              { key: 'balance', header: 'Amount Due (₹)', render: (item: Supplier) => <span className="text-red-600 font-semibold">₹{(item.opening_balance || 0).toLocaleString()}</span> },
            ]}
            data={suppliersWithDues}
            keyExtractor={(item) => item.id}
            emptyMessage="No outstanding payables"
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================
// GST SUMMARY REPORT
// ============================================================
function GSTReport({ locationId, dateFrom, dateTo }: { locationId?: string; dateFrom: string; dateTo: string }) {
  const [outputTax, setOutputTax] = useState<any[]>([]);
  const [inputTax, setInputTax] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!supabase) return;
      setLoading(true);

      // Output tax (from invoice items)
      let invQuery = supabase
        .from('invoice_items')
        .select('gst_rate, gst_amount, invoice:invoices!invoice_id(invoice_date, location_id, is_deleted)')
        .eq('invoice.is_deleted', false)
        .gte('invoice.invoice_date', dateFrom)
        .lte('invoice.invoice_date', dateTo);

      if (locationId) {
        invQuery = invQuery.eq('invoice.location_id', locationId);
      }

      // Input tax (from purchase items)
      let purQuery = supabase
        .from('purchase_items')
        .select('gst_rate, gst_amount, purchase:purchases!purchase_id(purchase_date, location_id, is_deleted)')
        .eq('purchase.is_deleted', false)
        .gte('purchase.purchase_date', dateFrom)
        .lte('purchase.purchase_date', dateTo);

      if (locationId) {
        purQuery = purQuery.eq('purchase.location_id', locationId);
      }

      const [invRes, purRes] = await Promise.all([invQuery, purQuery]);
      setOutputTax(invRes.data || []);
      setInputTax(purRes.data || []);
      setLoading(false);
    };
    fetchData();
  }, [locationId, dateFrom, dateTo]);

  // Aggregate output tax by rate
  const outputByRate = new Map<number, number>();
  outputTax.forEach((item: any) => {
    const rate = item.gst_rate || 0;
    outputByRate.set(rate, (outputByRate.get(rate) || 0) + (item.gst_amount || 0));
  });

  // Aggregate input tax by rate
  const inputByRate = new Map<number, number>();
  inputTax.forEach((item: any) => {
    const rate = item.gst_rate || 0;
    inputByRate.set(rate, (inputByRate.get(rate) || 0) + (item.gst_amount || 0));
  });

  const allRates = [...new Set([...outputByRate.keys(), ...inputByRate.keys()])].sort((a, b) => a - b);

  const gstData = allRates.map(rate => ({
    rate: `${rate}%`,
    outputTax: outputByRate.get(rate) || 0,
    inputTax: inputByRate.get(rate) || 0,
    netTax: (outputByRate.get(rate) || 0) - (inputByRate.get(rate) || 0),
  }));

  const totalOutput = gstData.reduce((sum, d) => sum + d.outputTax, 0);
  const totalInput = gstData.reduce((sum, d) => sum + d.inputTax, 0);
  const totalNet = totalOutput - totalInput;

  const handleExport = () => {
    exportToExcel([...gstData, { rate: 'TOTAL', outputTax: totalOutput, inputTax: totalInput, netTax: totalNet }] as Record<string, unknown>[], `GST_${dateFrom}_${dateTo}`);
  };

  if (loading) return <Card><CardContent><div className="text-center py-12 text-gray-500">Loading...</div></CardContent></Card>;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">GST Summary — {dateFrom} to {dateTo}</h2>
          <div className="flex space-x-2">
            <Button size="sm" variant="secondary" onClick={handleExport}>Export Excel</Button>
            <Button size="sm" variant="secondary" onClick={() => exportToCSV([...gstData, { rate: 'TOTAL', outputTax: totalOutput, inputTax: totalInput, netTax: totalNet }] as Record<string, unknown>[], `GST_${dateFrom}_${dateTo}`)}>Export CSV</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-green-50 rounded-lg p-4">
            <p className="text-sm text-green-600">Output Tax (Collected)</p>
            <p className="text-2xl font-bold text-green-700">₹{totalOutput.toLocaleString()}</p>
          </div>
          <div className="bg-blue-50 rounded-lg p-4">
            <p className="text-sm text-blue-600">Input Tax (Paid)</p>
            <p className="text-2xl font-bold text-blue-700">₹{totalInput.toLocaleString()}</p>
          </div>
          <div className={`rounded-lg p-4 ${totalNet >= 0 ? 'bg-orange-50' : 'bg-green-50'}`}>
            <p className={`text-sm ${totalNet >= 0 ? 'text-orange-600' : 'text-green-600'}`}>Net GST Payable</p>
            <p className={`text-2xl font-bold ${totalNet >= 0 ? 'text-orange-700' : 'text-green-700'}`}>₹{totalNet.toLocaleString()}</p>
          </div>
        </div>
        <Table
          columns={[
            { key: 'rate', header: 'GST Rate', render: (item: any) => <span className="font-medium">{item.rate}</span> },
            { key: 'outputTax', header: 'Output Tax (₹)', render: (item: any) => `₹${item.outputTax.toLocaleString()}` },
            { key: 'inputTax', header: 'Input Tax (₹)', render: (item: any) => `₹${item.inputTax.toLocaleString()}` },
            { key: 'netTax', header: 'Net (₹)', render: (item: any) => <span className={`font-medium ${item.netTax >= 0 ? 'text-orange-600' : 'text-green-600'}`}>₹{item.netTax.toLocaleString()}</span> },
          ]}
          data={gstData}
          keyExtractor={(item: any) => item.rate}
          emptyMessage="No GST data found"
        />
      </CardContent>
    </Card>
  );
}
