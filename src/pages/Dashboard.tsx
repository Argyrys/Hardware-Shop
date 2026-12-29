import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useStock } from '../hooks/useStock';
import { getProducts, getLocations } from '../lib/database';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Table } from '../components/ui/Table';
import type { ProductWithStock, Location } from '../lib/types';

export function Dashboard() {
  const { user, location, isOwner } = useAuth();
  const { lowStockProducts, fetchLowStock } = useStock();
  const [locations, setLocations] = useState<Location[]>([]);
  const [filterLocation, setFilterLocation] = useState<string>(isOwner ? '' : location?.id || '');
  const [todaySales, setTodaySales] = useState(0);
  const [todayInvoices, setTodayInvoices] = useState(0);
  const [monthSales, setMonthSales] = useState(0);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalStockValue, setTotalStockValue] = useState(0);
  const [topProducts, setTopProducts] = useState<Array<{ name: string; sku: string; qty: number; revenue: number }>>([]);
  const [recentInvoices, setRecentInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLocations().then(setLocations).catch(() => {});
  }, []);

  useEffect(() => {
    fetchLowStock(filterLocation || undefined);
  }, [fetchLowStock, filterLocation]);

  useEffect(() => {
    const fetchDashboard = async () => {
      if (!supabase) return;
      setLoading(true);

      try {
        const today = new Date().toISOString().split('T')[0];
        const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];

        // Today's invoices
        let todayQuery = supabase
          .from('invoices')
          .select('total_amount, id')
          .eq('is_deleted', false)
          .eq('invoice_date', today);

        // Month invoices
        let monthQuery = supabase
          .from('invoices')
          .select('total_amount')
          .eq('is_deleted', false)
          .gte('invoice_date', monthStart);

        // Recent invoices
        let recentQuery = supabase
          .from('invoices')
          .select('*, customer:customers(*), location:locations(*)')
          .eq('is_deleted', false)
          .order('created_at', { ascending: false })
          .limit(10);

        // Top selling products this month
        let topQuery = supabase
          .from('invoice_items')
          .select('quantity, total, product:products(name, sku), invoice:invoices!invoice_id(invoice_date, location_id, is_deleted)')
          .eq('invoice.is_deleted', false)
          .gte('invoice.invoice_date', monthStart);

        if (filterLocation) {
          todayQuery = todayQuery.eq('location_id', filterLocation);
          monthQuery = monthQuery.eq('location_id', filterLocation);
          recentQuery = recentQuery.eq('location_id', filterLocation);
          topQuery = topQuery.eq('invoice.location_id', filterLocation);
        }

        const [todayRes, monthRes, recentRes, topRes] = await Promise.all([
          todayQuery, monthQuery, recentQuery, topQuery,
        ]);

        // Today's totals
        const todayData = todayRes.data || [];
        setTodaySales(todayData.reduce((sum: number, i: any) => sum + (i.total_amount || 0), 0));
        setTodayInvoices(todayData.length);

        // Month totals
        const monthData = monthRes.data || [];
        setMonthSales(monthData.reduce((sum: number, i: any) => sum + (i.total_amount || 0), 0));

        // Recent invoices
        setRecentInvoices(recentRes.data || []);

        // Top products
        const productMap = new Map<string, { name: string; sku: string; qty: number; revenue: number }>();
        (topRes.data || []).forEach((item: any) => {
          const key = item.product?.name || 'unknown';
          const existing = productMap.get(key) || { name: item.product?.name || '-', sku: item.product?.sku || '-', qty: 0, revenue: 0 };
          existing.qty += item.quantity;
          existing.revenue += item.total;
          productMap.set(key, existing);
        });
        setTopProducts(Array.from(productMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5));
      } catch (err) {
        console.error('Dashboard fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [filterLocation]);

  // Products & stock value
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const prods = await getProducts(filterLocation || undefined);
        setTotalProducts(prods.length);
        setTotalStockValue(prods.reduce((sum, p) => sum + (p.total_stock || 0) * p.selling_price, 0));
      } catch (err) {
        console.error('Products fetch error:', err);
      }
    };
    fetchProducts();
  }, [filterLocation]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600">
            Welcome back, {user?.full_name}
            {isOwner ? ' — All Locations' : location ? ` — ${location.name}` : ''}
          </p>
        </div>
        {isOwner && (
          <select
            value={filterLocation}
            onChange={(e) => setFilterLocation(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Locations</option>
            {locations.map(l => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent>
            <div className="flex items-center">
              <div className="p-3 bg-green-100 rounded-lg">
                <svg className="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-xs font-medium text-gray-500">Today's Sales</p>
                <p className="text-lg font-bold text-gray-900">₹{todaySales.toLocaleString()}</p>
                <p className="text-xs text-gray-500">{todayInvoices} invoices</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <div className="flex items-center">
              <div className="p-3 bg-blue-100 rounded-lg">
                <svg className="w-6 h-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-xs font-medium text-gray-500">This Month</p>
                <p className="text-lg font-bold text-gray-900">₹{monthSales.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <div className="flex items-center">
              <div className="p-3 bg-purple-100 rounded-lg">
                <svg className="w-6 h-6 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-xs font-medium text-gray-500">Products</p>
                <p className="text-lg font-bold text-gray-900">{totalProducts}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <div className="flex items-center">
              <div className="p-3 bg-indigo-100 rounded-lg">
                <svg className="w-6 h-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-xs font-medium text-gray-500">Stock Value</p>
                <p className="text-lg font-bold text-gray-900">₹{totalStockValue.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <div className="flex items-center">
              <div className={`p-3 rounded-lg ${lowStockProducts.length > 0 ? 'bg-yellow-100' : 'bg-green-100'}`}>
                <svg className={`w-6 h-6 ${lowStockProducts.length > 0 ? 'text-yellow-600' : 'text-green-600'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-xs font-medium text-gray-500">Low Stock</p>
                <p className="text-lg font-bold text-gray-900">{lowStockProducts.length} items</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Selling Products */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-gray-900">Top Selling Products (This Month)</h2>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-gray-500">Loading...</div>
            ) : topProducts.length === 0 ? (
              <div className="text-center py-8 text-gray-500">No sales data this month</div>
            ) : (
              <div className="space-y-3">
                {topProducts.map((product, index) => (
                  <div key={product.sku} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center">
                      <span className="w-6 h-6 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center text-xs font-bold mr-3">
                        {index + 1}
                      </span>
                      <div>
                        <p className="font-medium text-gray-900">{product.name}</p>
                        <p className="text-xs text-gray-500">{product.sku} — {product.qty} units</p>
                      </div>
                    </div>
                    <span className="font-semibold text-gray-900">₹{product.revenue.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Low Stock Items */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-gray-900">Low Stock Alert</h2>
          </CardHeader>
          <CardContent>
            {lowStockProducts.length === 0 ? (
              <div className="text-center py-8 text-green-600">
                <svg className="w-12 h-12 mx-auto mb-2 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                All products are well stocked
              </div>
            ) : (
              <div className="space-y-3">
                {lowStockProducts.slice(0, 6).map((product) => (
                  <div key={product.id} className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900">{product.name}</p>
                      <p className="text-xs text-gray-500">SKU: {product.sku}</p>
                    </div>
                    <Badge variant="warning">
                      {product.total_stock || 0} / {product.reorder_level}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-gray-900">Recent Transactions</h2>
        </CardHeader>
        <CardContent>
          {recentInvoices.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No recent transactions</div>
          ) : (
            <Table
              columns={[
                {
                  key: 'invoice_number',
                  header: 'Invoice #',
                  render: (item: any) => <span className="font-medium text-blue-600">{item.invoice_number}</span>,
                },
                {
                  key: 'date',
                  header: 'Date',
                  render: (item: any) => new Date(item.invoice_date).toLocaleDateString(),
                },
                {
                  key: 'customer',
                  header: 'Customer',
                  render: (item: any) => item.customer?.name || 'Walk-in',
                },
                {
                  key: 'location',
                  header: 'Location',
                  render: (item: any) => item.location?.name || '-',
                },
                {
                  key: 'total',
                  header: 'Amount',
                  render: (item: any) => `₹${item.total_amount.toFixed(2)}`,
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (item: any) => (
                    <Badge variant={
                      item.payment_status === 'paid' ? 'success' :
                      item.payment_status === 'partial' ? 'warning' :
                      item.payment_status === 'credit' ? 'danger' : 'info'
                    }>
                      {item.payment_status}
                    </Badge>
                  ),
                },
              ]}
              data={recentInvoices}
              keyExtractor={(item: any) => item.id}
              emptyMessage=""
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
