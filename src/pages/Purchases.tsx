import { useState, useEffect, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getProducts, getSuppliers, createPurchase, getPurchases, getPurchaseById } from '../lib/database';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Table } from '../components/ui/Table';
import { Badge } from '../components/ui/Badge';
import { Card, CardContent } from '../components/ui/Card';
import type { ProductWithStock, Supplier, Purchase } from '../lib/types';
import toast from 'react-hot-toast';

interface PurchaseLine {
  product: ProductWithStock;
  quantity: number;
  unit_cost: number;
  gst_rate: number;
  gst_amount: number;
  total: number;
}

function PurchaseForm({ onClose, onSave }: { onClose: () => void; onSave: () => void }) {
  const { user, location } = useAuth();
  const [products, setProducts] = useState<ProductWithStock[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState<string>('');
  const [productSearch, setProductSearch] = useState('');
  const [searchResults, setSearchResults] = useState<ProductWithStock[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [lines, setLines] = useState<PurchaseLine[]>([]);
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'partial' | 'pending'>('paid');
  const [paidAmount, setPaidAmount] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      location?.id ? getProducts(location.id) : getProducts(),
      getSuppliers(),
    ]).then(([prods, sups]) => {
      setProducts(prods);
      setSuppliers(sups);
    });
  }, [location?.id]);

  const handleSearchChange = (value: string) => {
    setProductSearch(value);
    if (value.length < 1) {
      setSearchResults([]);
      setShowSearch(false);
      return;
    }
    const query = value.toLowerCase();
    const filtered = products.filter(p =>
      p.name.toLowerCase().includes(query) || p.sku.toLowerCase().includes(query)
    );
    setSearchResults(filtered.slice(0, 10));
    setShowSearch(true);
  };

  const addProduct = (product: ProductWithStock) => {
    const existingIndex = lines.findIndex(l => l.product.id === product.id);
    if (existingIndex >= 0) {
      const updated = [...lines];
      updated[existingIndex].quantity += 1;
      const line = updated[existingIndex];
      line.gst_amount = (line.unit_cost * line.quantity * line.gst_rate) / 100;
      line.total = (line.unit_cost * line.quantity) + line.gst_amount;
      setLines(updated);
    } else {
      setLines([...lines, {
        product,
        quantity: 1,
        unit_cost: product.purchase_price || 0,
        gst_rate: product.gst_rate,
        gst_amount: 0,
        total: 0,
      }]);
    }
    setProductSearch('');
    setShowSearch(false);
  };

  const updateLine = (index: number, field: keyof PurchaseLine, value: number) => {
    const updated = [...lines];
    const line = updated[index];
    (line as any)[field] = value;
    line.gst_amount = (line.unit_cost * line.quantity * line.gst_rate) / 100;
    line.total = (line.unit_cost * line.quantity) + line.gst_amount;
    setLines(updated);
  };

  const removeLine = (index: number) => {
    setLines(lines.filter((_, i) => i !== index));
  };

  const subtotal = lines.reduce((sum, l) => sum + (l.unit_cost * l.quantity), 0);
  const totalGST = lines.reduce((sum, l) => sum + l.gst_amount, 0);
  const totalAmount = subtotal + totalGST;

  useEffect(() => {
    if (paymentStatus === 'paid') setPaidAmount(totalAmount);
  }, [totalAmount, paymentStatus]);

  const handleSave = async () => {
    if (lines.length === 0) { toast.error('Add at least one product'); return; }
    if (!selectedSupplier) { toast.error('Select a supplier'); return; }
    if (!user?.id || !location?.id) return;

    setSaving(true);
    try {
      await createPurchase(
        {
          location_id: location.id,
          supplier_id: selectedSupplier,
          user_id: user.id,
          purchase_date: new Date().toISOString().split('T')[0],
          subtotal,
          tax_amount: totalGST,
          total_amount: totalAmount,
          paid_amount: paidAmount,
          payment_status: paymentStatus,
          notes: notes || undefined,
        },
        lines.map(l => ({
          product_id: l.product.id,
          quantity: l.quantity,
          unit_cost: l.unit_cost,
          gst_rate: l.gst_rate,
          gst_amount: l.gst_amount,
          total: l.total,
        }))
      );
      toast.success('Purchase recorded!');
      onSave();
      onClose();
    } catch {
      toast.error('Failed to save purchase');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 max-h-[70vh] overflow-y-auto p-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Supplier</label>
          <select
            value={selectedSupplier}
            onChange={(e) => setSelectedSupplier(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          >
            <option value="">Select Supplier</option>
            {suppliers.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <Input
          label="Search Product"
          value={productSearch}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Type product name or SKU..."
        />
      </div>

      {showSearch && searchResults.length > 0 && (
        <div className="border border-gray-200 rounded-lg bg-white shadow-lg max-h-48 overflow-y-auto">
          {searchResults.map(product => (
            <div
              key={product.id}
              className="flex items-center justify-between px-4 py-2 hover:bg-gray-50 cursor-pointer"
              onClick={() => addProduct(product)}
            >
              <div>
                <p className="font-medium text-gray-900">{product.name}</p>
                <p className="text-sm text-gray-500">SKU: {product.sku} | Current cost: ₹{product.purchase_price}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {lines.length > 0 && (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">#</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Qty</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Unit Cost (₹)</th>
                <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase">GST%</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">GST Amt</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {lines.map((line, index) => (
                <tr key={line.product.id}>
                  <td className="px-3 py-2 text-sm text-gray-500">{index + 1}</td>
                  <td className="px-3 py-2">
                    <p className="text-sm font-medium text-gray-900">{line.product.name}</p>
                    <p className="text-xs text-gray-500">{line.product.sku}</p>
                  </td>
                  <td className="px-3 py-2">
                    <input type="number" min="1" value={line.quantity}
                      onChange={(e) => updateLine(index, 'quantity', parseInt(e.target.value) || 1)}
                      className="w-20 px-2 py-2 text-base text-center border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500" />
                  </td>
                  <td className="px-3 py-2">
                    <input type="number" min="0" step="0.01" value={line.unit_cost}
                      onChange={(e) => updateLine(index, 'unit_cost', parseFloat(e.target.value) || 0)}
                      className="w-24 px-2 py-2 text-base text-right border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500" />
                  </td>
                  <td className="px-3 py-2 text-sm text-center">{line.gst_rate}%</td>
                  <td className="px-3 py-2 text-sm text-right text-gray-600">₹{line.gst_amount.toFixed(2)}</td>
                  <td className="px-3 py-2 text-sm text-right font-medium">₹{line.total.toFixed(2)}</td>
                  <td className="px-3 py-2">
                    <button onClick={() => removeLine(index)} className="text-red-500 hover:text-red-700 p-2 rounded-lg hover:bg-red-50 min-w-[44px] min-h-[44px] flex items-center justify-center">✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t">
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Status</label>
            <div className="flex space-x-2">
              {(['paid', 'partial', 'pending'] as const).map(status => (
                <button key={status} onClick={() => setPaymentStatus(status)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-lg border transition-colors ${
                    paymentStatus === status ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              ))}
            </div>
          </div>
          {paymentStatus !== 'pending' && (
            <Input label="Paid Amount (₹)" type="number" step="0.01" value={paidAmount}
              onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)} />
          )}
          <Input label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes" />
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-gray-600">Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
          <div className="flex justify-between"><span className="text-gray-600">GST</span><span>₹{totalGST.toFixed(2)}</span></div>
          <div className="border-t pt-2 flex justify-between font-bold text-lg"><span>Total</span><span>₹{totalAmount.toFixed(2)}</span></div>
          {paymentStatus !== 'paid' && (
            <div className="flex justify-between text-red-600"><span>Due</span><span>₹{(totalAmount - paidAmount).toFixed(2)}</span></div>
          )}
          <Button className="w-full mt-4" size="lg" onClick={handleSave} disabled={saving || lines.length === 0}>
            {saving ? 'Saving...' : `Save Purchase — ₹${totalAmount.toFixed(2)}`}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Purchases() {
  const { location, isOwner } = useAuth();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState<Purchase | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const fetchPurchases = async () => {
    try {
      setLoading(true);
      const data = await getPurchases(isOwner ? undefined : location?.id);
      setPurchases(data);
    } catch {
      toast.error('Failed to load purchases');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPurchases(); }, [location?.id, isOwner]);

  const columns = [
    {
      key: 'purchase_number',
      header: 'Purchase #',
      render: (item: Purchase) => <span className="font-medium text-blue-600">{item.purchase_number}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      render: (item: Purchase) => new Date(item.purchase_date).toLocaleDateString(),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      render: (item: Purchase) => (item as any).supplier?.name || '-',
    },
    {
      key: 'total',
      header: 'Amount',
      render: (item: Purchase) => `₹${item.total_amount.toFixed(2)}`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (item: Purchase) => (
        <Badge variant={item.payment_status === 'paid' ? 'success' : item.payment_status === 'partial' ? 'warning' : 'danger'}>
          {item.payment_status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (item: Purchase) => (
        <Button size="sm" variant="ghost" onClick={() => { setSelectedPurchase(item); setShowDetail(true); }}>View</Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Purchases</h1>
          <p className="text-gray-600">Record purchases from suppliers</p>
        </div>
        <Button onClick={() => setShowForm(true)}>New Purchase</Button>
      </div>

      <Card>
        <CardContent>
          {loading ? (
            <div className="text-center py-12 text-gray-500">Loading...</div>
          ) : (
            <Table columns={columns} data={purchases} keyExtractor={(item) => item.id} emptyMessage="No purchases found" />
          )}
        </CardContent>
      </Card>

      <Modal isOpen={showForm} onClose={() => setShowForm(false)} title="New Purchase" maxWidth="xl">
        <PurchaseForm onClose={() => setShowForm(false)} onSave={fetchPurchases} />
      </Modal>

      <Modal isOpen={showDetail} onClose={() => { setShowDetail(false); setSelectedPurchase(null); }} title={`Purchase ${selectedPurchase?.purchase_number || ''}`} maxWidth="lg">
        {selectedPurchase && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-600">Date: <span className="font-medium text-gray-900">{selectedPurchase.purchase_date}</span></p>
                <p className="text-gray-600">Supplier: <span className="font-medium text-gray-900">{(selectedPurchase as any).supplier?.name || '-'}</span></p>
              </div>
              <div>
                <p className="text-gray-600">Subtotal: ₹{selectedPurchase.subtotal.toFixed(2)}</p>
                <p className="text-gray-600">GST: ₹{selectedPurchase.tax_amount.toFixed(2)}</p>
                <p className="text-gray-900 font-bold">Total: ₹{selectedPurchase.total_amount.toFixed(2)}</p>
                <p className="text-gray-600">Paid: ₹{selectedPurchase.paid_amount.toFixed(2)}</p>
                {selectedPurchase.total_amount > selectedPurchase.paid_amount && (
                  <p className="text-red-600">Due: ₹{(selectedPurchase.total_amount - selectedPurchase.paid_amount).toFixed(2)}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
