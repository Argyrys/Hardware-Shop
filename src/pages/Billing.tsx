import { useState, useEffect, useRef, type KeyboardEvent, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  getProducts, getProductByBarcode, getCustomers,
  getOrCreateWalkInCustomer, createInvoice, createProduct
} from '../lib/database';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import type { ProductWithStock, Customer, Product } from '../lib/types';
import toast from 'react-hot-toast';
import { Html5Qrcode } from 'html5-qrcode';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';

interface InvoiceLine {
  product: ProductWithStock;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  gst_rate: number;
  gst_amount: number;
  total: number;
}

function QuickProductForm({ initialName, onCreated, onCancel }: {
  initialName: string;
  onCreated: (product: ProductWithStock) => void;
  onCancel: () => void;
}) {
  const { user, location } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: initialName,
    sku: '',
    selling_price: 0,
    purchase_price: 0,
    gst_rate: 0,
    unit: 'pcs',
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.sku || !formData.selling_price) {
      toast.error('Name, SKU and price are required');
      return;
    }
    setLoading(true);
    try {
      const product = await createProduct({
        name: formData.name,
        sku: formData.sku,
        selling_price: formData.selling_price,
        purchase_price: formData.purchase_price,
        gst_rate: formData.gst_rate,
        unit: formData.unit,
      }, user?.id, location?.id);

      // Fetch with stock info
      const productWithStock: ProductWithStock = {
        ...product,
        stock: [],
        total_stock: 0,
      };

      toast.success(`Product "${product.name}" created`);
      onCreated(productWithStock);
    } catch {
      toast.error('Failed to create product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <input
        type="text"
        value={formData.name}
        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
        className="w-full px-3 py-1.5 text-base border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
        placeholder="Product name"
        autoFocus
      />
      <div className="grid grid-cols-2 gap-2">
        <input
          type="text"
          value={formData.sku}
          onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
          className="px-3 py-1.5 text-base border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          placeholder="SKU"
          required
        />
        <input
          type="number"
          value={formData.selling_price || ''}
          onChange={(e) => setFormData({ ...formData, selling_price: parseFloat(e.target.value) || 0 })}
          className="px-3 py-1.5 text-base border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          placeholder="Selling Price"
          required
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input
          type="number"
          value={formData.purchase_price || ''}
          onChange={(e) => setFormData({ ...formData, purchase_price: parseFloat(e.target.value) || 0 })}
          className="px-3 py-1.5 text-base border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          placeholder="Cost Price"
        />
        <input
          type="number"
          value={formData.gst_rate || ''}
          onChange={(e) => setFormData({ ...formData, gst_rate: parseFloat(e.target.value) || 0 })}
          className="px-3 py-1.5 text-base border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          placeholder="GST %"
        />
      </div>
      <div className="flex space-x-2">
        <button type="submit" disabled={loading}
          className="px-3 py-1.5 text-base font-medium text-white bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50">
          {loading ? 'Creating...' : 'Create & Add'}
        </button>
        <button type="button" onClick={onCancel}
          className="px-3 py-1.5 text-base font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200">
          Cancel
        </button>
      </div>
    </form>
  );
}

export function Billing() {
  const { user, location } = useAuth();
  const barcodeRef = useRef<HTMLInputElement>(null);
  const quantityRef = useRef<HTMLInputElement>(null);

  const [barcodeInput, setBarcodeInput] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [products, setProducts] = useState<ProductWithStock[]>([]);
  const [searchResults, setSearchResults] = useState<ProductWithStock[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [lines, setLines] = useState<InvoiceLine[]>([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'card' | 'credit'>('cash');
  const [paidAmount, setPaidAmount] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const qrScannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    if (location?.id) {
      getProducts(location.id).then(setProducts).catch(() => {});
    }
    getCustomers().then(setCustomers).catch(() => {});
    if (location?.id) {
      getOrCreateWalkInCustomer(location.id).then(setSelectedCustomer).catch(() => {});
    }
  }, [location?.id]);

  // Auto-focus barcode input
  useEffect(() => {
    barcodeRef.current?.focus();
  }, []);

  // QR Scanner functions
  const startQRScanner = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const status = await Camera.checkPermissions();
        if (status.camera !== 'granted') {
          const result = await Camera.requestPermissions();
          if (result.camera !== 'granted') {
            toast.error('Camera permission denied. Please enable it in Settings.');
            return;
          }
        }
      } catch {
        toast.error('Could not request camera permission.');
        return;
      }
    }

    setShowQRScanner(true);
    try {
      const scanner = new Html5Qrcode('qr-reader');
      qrScannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        async (decodedText) => {
          await stopQRScanner();
          handleBarcodeScan(decodedText);
        },
        () => {}
      );
    } catch (err) {
      toast.error('Could not access camera. Please check permissions.');
      setShowQRScanner(false);
    }
  };

  const stopQRScanner = async () => {
    if (qrScannerRef.current) {
      try {
        await qrScannerRef.current.stop();
        qrScannerRef.current.clear();
      } catch {}
      qrScannerRef.current = null;
    }
    setShowQRScanner(false);
  };

  // Cleanup scanner on unmount
  useEffect(() => {
    return () => {
      if (qrScannerRef.current) {
        qrScannerRef.current.stop().catch(() => {});
        qrScannerRef.current.clear();
      }
    };
  }, []);

  const addProduct = (product: ProductWithStock) => {
    if (!location?.id) return;

    const existingIndex = lines.findIndex(l => l.product.id === product.id);
    if (existingIndex >= 0) {
      const updated = [...lines];
      const line = updated[existingIndex];
      line.quantity += 1;
      line.gst_amount = (line.unit_price * line.quantity * line.gst_rate) / 100;
      line.total = (line.unit_price * line.quantity) - ((line.unit_price * line.quantity * line.discount_percent) / 100) + line.gst_amount;
      setLines(updated);
    } else {
      const gstAmount = (product.selling_price * product.gst_rate) / 100;
      const total = product.selling_price + gstAmount;
      setLines([...lines, {
        product,
        quantity: 1,
        unit_price: product.selling_price,
        discount_percent: 0,
        gst_rate: product.gst_rate,
        gst_amount: gstAmount,
        total,
      }]);
    }

    setBarcodeInput('');
    setProductSearch('');
    setShowSearch(false);
    barcodeRef.current?.focus();
    toast.success(`Added ${product.name}`);
  };

  const handleBarcodeScan = async (value: string) => {
    if (!value.trim()) return;
    const product = await getProductByBarcode(value.trim());
    if (product) {
      addProduct(product);
    } else {
      toast.error('Product not found');
      setBarcodeInput('');
    }
  };

  const handleBarcodeKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleBarcodeScan(barcodeInput);
    }
  };

  const handleSearchChange = (value: string) => {
    setProductSearch(value);
    if (value.length < 1) {
      setSearchResults([]);
      setShowSearch(false);
      return;
    }
    const query = value.toLowerCase();
    const filtered = products.filter(p =>
      p.name.toLowerCase().includes(query) ||
      p.sku.toLowerCase().includes(query) ||
      p.barcode?.toLowerCase().includes(query)
    );
    setSearchResults(filtered.slice(0, 10));
    setShowSearch(true);
  };

  const updateLineQuantity = (index: number, qty: number) => {
    if (!location?.id) return;
    const updated = [...lines];
    const line = updated[index];
    line.quantity = Math.max(1, qty);
    line.gst_amount = (line.unit_price * line.quantity * line.gst_rate) / 100;
    line.total = (line.unit_price * line.quantity) - ((line.unit_price * line.quantity * line.discount_percent) / 100) + line.gst_amount;
    setLines(updated);
  };

  const updateLineDiscount = (index: number, discount: number) => {
    const updated = [...lines];
    const line = updated[index];
    line.discount_percent = Math.max(0, Math.min(100, discount));
    line.gst_amount = (line.unit_price * line.quantity * line.gst_rate) / 100;
    line.total = (line.unit_price * line.quantity) - ((line.unit_price * line.quantity * line.discount_percent) / 100) + line.gst_amount;
    setLines(updated);
  };

  const removeLine = (index: number) => {
    setLines(lines.filter((_, i) => i !== index));
  };

  const subtotal = lines.reduce((sum, l) => sum + (l.unit_price * l.quantity), 0);
  const totalDiscount = lines.reduce((sum, l) => sum + ((l.unit_price * l.quantity * l.discount_percent) / 100), 0);
  const totalGST = lines.reduce((sum, l) => sum + l.gst_amount, 0);
  const totalAmount = subtotal - totalDiscount + totalGST - discountAmount;
  const dueAmount = totalAmount - paidAmount;

  useEffect(() => {
    if (paymentMode !== 'credit') {
      setPaidAmount(totalAmount);
    }
  }, [totalAmount, paymentMode]);

  const handleSave = async () => {
    if (lines.length === 0) {
      toast.error('Add at least one product');
      return;
    }
    if (!user?.id || !location?.id) return;

    setSaving(true);
    try {
      const paymentStatus = dueAmount <= 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'credit';

      await createInvoice(
        {
          location_id: location.id,
          customer_id: selectedCustomer?.id || null,
          user_id: user.id,
          invoice_date: new Date().toISOString().split('T')[0],
          subtotal,
          discount_amount: totalDiscount + discountAmount,
          tax_amount: totalGST,
          total_amount: totalAmount,
          paid_amount: paidAmount,
          payment_status: paymentStatus,
          payment_mode: paymentMode === 'credit' ? 'credit' : paymentMode,
          notes: notes || undefined,
        },
        lines.map(l => ({
          product_id: l.product.id,
          quantity: l.quantity,
          unit_price: l.unit_price,
          discount_percent: l.discount_percent,
          gst_rate: l.gst_rate,
          gst_amount: l.gst_amount,
          total: l.total,
        }))
      );

      toast.success('Invoice created!');
      setLines([]);
      setDiscountAmount(0);
      setPaidAmount(0);
      setNotes('');
      setPaymentMode('cash');

      // Refresh products to get updated stock
      if (location?.id) {
        getProducts(location.id).then(setProducts);
      }
    } catch (err) {
      toast.error('Failed to create invoice');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Billing</h1>
        <p className="text-gray-600">Create invoices and process sales</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Product Input & Invoice Lines */}
        <div className="lg:col-span-2 space-y-4">
          {/* Barcode Input */}
          <Card>
            <CardContent>
              <div className="flex space-x-3">
                <div className="flex-1">
                  <Input
                    ref={barcodeRef}
                    label="Scan Barcode or Search Product"
                    value={barcodeInput || productSearch}
                    onChange={(e) => {
                      setBarcodeInput(e.target.value);
                      handleSearchChange(e.target.value);
                    }}
                    onKeyDown={handleBarcodeKeyDown}
                    placeholder="Scan barcode or type product name..."
                    autoFocus
                  />
                </div>
                {barcodeInput && (
                  <div className="flex items-end">
                    <Button onClick={() => handleBarcodeScan(barcodeInput)}>
                      Add
                    </Button>
                  </div>
                )}
                <div className="flex items-end">
                  <Button variant="secondary" onClick={startQRScanner}>
                    📷 Scan QR
                  </Button>
                </div>
              </div>

              {/* Search Results Dropdown */}
              {showSearch && (
                <div className="mt-2 border border-gray-200 rounded-lg bg-white shadow-lg max-h-60 overflow-y-auto">
                  {searchResults.length > 0 ? (
                    searchResults.map((product) => {
                      const stockQty = product.stock.find(s => s.location_id === location?.id)?.quantity || 0;
                      return (
                        <div
                          key={product.id}
                          className="flex items-center justify-between px-4 py-2 hover:bg-gray-50 cursor-pointer"
                          onClick={() => addProduct(product)}
                        >
                          <div>
                            <p className="font-medium text-gray-900">{product.name}</p>
                            <p className="text-base text-gray-500">SKU: {product.sku} | ₹{product.selling_price}</p>
                          </div>
                          <span className={`text-base font-medium ${stockQty <= 0 ? 'text-red-600' : 'text-green-600'}`}>
                            Stock: {stockQty}
                          </span>
                        </div>
                      );
                    })
                  ) : productSearch.length > 0 && (
                    <div className="p-4">
                      <p className="text-base text-gray-500 mb-3">No products found. Create a new one?</p>
                      <QuickProductForm
                        initialName={productSearch}
                        onCreated={(product) => {
                          addProduct(product);
                          setProducts(prev => [...prev, product]);
                          setProductSearch('');
                          setShowSearch(false);
                        }}
                        onCancel={() => setShowSearch(false)}
                      />
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Invoice Lines */}
          <Card>
            <CardContent>
              {lines.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <p className="text-lg">No items added yet</p>
                  <p className="text-base mt-1">Scan a barcode or search for a product above</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">#</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Price</th>
                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-20">Qty</th>
                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-20">Disc%</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">GST</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                        <th className="px-3 py-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {lines.map((line, index) => (
                        <tr key={line.product.id}>
                          <td className="px-3 py-2 text-base text-gray-500">{index + 1}</td>
                          <td className="px-3 py-2">
                            <p className="text-base font-medium text-gray-900">{line.product.name}</p>
                            <p className="text-xs text-gray-500">{line.product.sku}</p>
                          </td>
                          <td className="px-3 py-2 text-base text-right">₹{line.unit_price.toFixed(2)}</td>
                          <td className="px-3 py-2">
                            <input
                              ref={index === lines.length - 1 ? quantityRef : undefined}
                              type="number"
                              min="1"
                              value={line.quantity}
                              onChange={(e) => updateLineQuantity(index, parseInt(e.target.value) || 1)}
                              className="w-16 px-2 py-1 text-base text-center border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={line.discount_percent}
                              onChange={(e) => updateLineDiscount(index, parseFloat(e.target.value) || 0)}
                              className="w-16 px-2 py-1 text-base text-center border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                          </td>
                          <td className="px-3 py-2 text-base text-right text-gray-600">₹{line.gst_amount.toFixed(2)}</td>
                          <td className="px-3 py-2 text-base text-right font-medium">₹{line.total.toFixed(2)}</td>
                          <td className="px-3 py-2">
                            <button
                              onClick={() => removeLine(index)}
                              className="text-red-500 hover:text-red-700 p-2 rounded-lg hover:bg-red-50 min-w-[44px] min-h-[44px] flex items-center justify-center"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Payment Summary */}
        <div className="space-y-4">
          {/* Customer Selection */}
          <Card>
            <CardContent>
              <div>
                <label className="block text-base font-medium text-gray-700 mb-1">Customer</label>
                <select
                  value={selectedCustomer?.id || ''}
                  onChange={(e) => {
                    const customer = customers.find(c => c.id === e.target.value);
                    setSelectedCustomer(customer || null);
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.is_walk_in ? '(Walk-in)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </CardContent>
          </Card>

          {/* Payment Summary */}
          <Card>
            <CardContent className="space-y-3">
              <h3 className="font-semibold text-gray-900">Payment Summary</h3>

              <div className="space-y-2 text-base">
                <div className="flex justify-between">
                  <span className="text-gray-600">Subtotal</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Discount</span>
                  <span className="text-red-600">-₹{totalDiscount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">GST</span>
                  <span>₹{totalGST.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Extra Discount</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(parseFloat(e.target.value) || 0)}
                    className="w-24 px-2 py-1 text-base text-right border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="border-t pt-2 flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span>₹{totalAmount.toFixed(2)}</span>
                </div>
              </div>

              {/* Payment Mode */}
              <div className="space-y-2">
                <label className="block text-base font-medium text-gray-700">Payment Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['cash', 'upi', 'card', 'credit'] as const).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => setPaymentMode(mode)}
                      className={`px-4 py-3 text-base font-medium rounded-lg border transition-colors min-h-[44px] ${
                        paymentMode === mode
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {mode.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Paid Amount */}
              {paymentMode !== 'credit' && (
                <Input
                  label="Paid Amount (₹)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                />
              )}

              {paymentMode === 'credit' && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <p className="text-base text-yellow-800">
                    Credit sale — ₹{totalAmount.toFixed(2)} will be added to customer's balance
                  </p>
                </div>
              )}

              {dueAmount > 0 && paymentMode !== 'credit' && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                  <p className="text-base text-orange-800">
                    Due: ₹{dueAmount.toFixed(2)}
                  </p>
                </div>
              )}

              {/* Notes */}
              <Input
                label="Notes (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add notes..."
              />

              {/* Save Button */}
              <Button
                className="w-full"
                size="lg"
                onClick={handleSave}
                disabled={saving || lines.length === 0}
              >
                {saving ? 'Saving...' : `Save Invoice — ₹${totalAmount.toFixed(2)}`}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* QR Scanner Modal */}
      <Modal
        isOpen={showQRScanner}
        onClose={stopQRScanner}
        title="Scan QR Code / Barcode"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div id="qr-reader" className="w-full rounded-lg overflow-hidden" />
          <p className="text-base text-gray-500 text-center">
            Point your camera at a QR code or barcode
          </p>
          <Button variant="secondary" className="w-full" onClick={stopQRScanner}>
            Cancel
          </Button>
        </div>
      </Modal>
    </div>
  );
}
