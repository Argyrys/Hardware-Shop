import { useState, useEffect, type FormEvent } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useStock } from '../../hooks/useStock';
import { getProducts, getStockAdjustments } from '../../lib/database';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Table } from '../ui/Table';
import { Card, CardContent } from '../ui/Card';
import type { ProductWithStock, StockAdjustment } from '../../lib/types';

interface StockAdjustmentFormProps {
  onClose: () => void;
  onSave: () => void;
}

function StockAdjustmentForm({ onClose, onSave }: StockAdjustmentFormProps) {
  const { user, location } = useAuth();
  const { adjustStock, loading } = useStock();
  const [products, setProducts] = useState<ProductWithStock[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<string>('');
  const [adjustmentType, setAdjustmentType] = useState<'add' | 'remove' | 'set'>('add');
  const [quantity, setQuantity] = useState<number>(0);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (location?.id) {
      getProducts(location.id).then(setProducts);
    }
  }, [location?.id]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !location?.id || !user?.id) return;

    try {
      await adjustStock(selectedProduct, location.id, adjustmentType, quantity, reason, user.id);
      onSave();
      onClose();
    } catch (err) {
      console.error('Error adjusting stock:', err);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Product</label>
        <select
          value={selectedProduct}
          onChange={(e) => setSelectedProduct(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          required
        >
          <option value="">Select Product</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name} (SKU: {product.sku})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Adjustment Type</label>
        <div className="flex space-x-4">
          {(['add', 'remove', 'set'] as const).map((type) => (
            <label key={type} className="flex items-center">
              <input
                type="radio"
                name="adjustmentType"
                value={type}
                checked={adjustmentType === type}
                onChange={(e) => setAdjustmentType(e.target.value as typeof adjustmentType)}
                className="mr-2"
              />
              <span className="text-sm capitalize">{type}</span>
            </label>
          ))}
        </div>
      </div>

      <Input
        label="Quantity"
        type="number"
        min="0"
        value={quantity}
        onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
        required
      />

      <Input
        label="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Enter reason for adjustment"
        required
      />

      <div className="flex justify-end space-x-3 pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving...' : 'Save Adjustment'}
        </Button>
      </div>
    </form>
  );
}

export function StockAdjustments() {
  const { location } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAdjustments = async () => {
    try {
      setLoading(true);
      const data = await getStockAdjustments(location?.id);
      setAdjustments(data);
    } catch (err) {
      console.error('Error fetching adjustments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdjustments();
  }, [location?.id]);

  const columns = [
    {
      key: 'product',
      header: 'Product',
      render: (item: StockAdjustment) => (
        <div>
          <p className="font-medium text-gray-900">{item.product?.name || '-'}</p>
          <p className="text-sm text-gray-500">{item.product?.sku || ''}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (item: StockAdjustment) => (
        <span className={`font-medium ${
          item.adjustment_type === 'add' ? 'text-green-600' :
          item.adjustment_type === 'remove' ? 'text-red-600' : 'text-blue-600'
        }`}>
          {item.adjustment_type === 'add' ? '+' : item.adjustment_type === 'remove' ? '-' : '='}
          {' '}{item.adjustment_type.toUpperCase()}
        </span>
      ),
    },
    {
      key: 'quantity',
      header: 'Qty Change',
      render: (item: StockAdjustment) => item.quantity,
    },
    {
      key: 'previous',
      header: 'Before',
      render: (item: StockAdjustment) => item.previous_quantity,
    },
    {
      key: 'new',
      header: 'After',
      render: (item: StockAdjustment) => (
        <span className="font-semibold">{item.new_quantity}</span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (item: StockAdjustment) => (
        <span className="text-gray-600 max-w-[200px] truncate block" title={item.reason}>
          {item.reason}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (item: StockAdjustment) => new Date(item.created_at).toLocaleDateString(),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stock Adjustments</h1>
          <p className="text-gray-600">Adjust stock levels with reason logging</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          New Adjustment
        </Button>
      </div>

      <Card>
        <CardContent>
          {loading ? (
            <div className="text-center py-12 text-gray-500">Loading...</div>
          ) : (
            <Table
              columns={columns}
              data={adjustments}
              keyExtractor={(item) => item.id}
              emptyMessage="No stock adjustments recorded yet"
            />
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title="New Stock Adjustment"
        maxWidth="md"
      >
        <StockAdjustmentForm
          onClose={() => setShowForm(false)}
          onSave={fetchAdjustments}
        />
      </Modal>
    </div>
  );
}
