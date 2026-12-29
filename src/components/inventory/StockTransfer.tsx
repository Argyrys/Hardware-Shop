import { useState, useEffect, type FormEvent } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useStock } from '../../hooks/useStock';
import { getProducts, getLocations } from '../../lib/database';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Table } from '../ui/Table';
import { Badge } from '../ui/Badge';
import { Card, CardHeader, CardContent } from '../ui/Card';
import type { ProductWithStock, Location, StockTransfer } from '../../lib/types';
import toast from 'react-hot-toast';

interface StockTransferFormProps {
  onClose: () => void;
  onSave: () => void;
}

function StockTransferForm({ onClose, onSave }: StockTransferFormProps) {
  const { user, location } = useAuth();
  const { createTransfer, loading } = useStock();
  const [products, setProducts] = useState<ProductWithStock[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<string>('');
  const [toLocation, setToLocation] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(0);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    Promise.all([getProducts(location?.id), getLocations()]).then(([prods, locs]) => {
      setProducts(prods);
      setLocations(locs);
    }).catch(() => {});
  }, [location?.id]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !location?.id || !toLocation || !user?.id) return;

    try {
      await createTransfer(location.id, toLocation, selectedProduct, quantity, user.id, notes);
      onSave();
      onClose();
    } catch (err) {
      console.error('Error creating transfer:', err);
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
              {product.name} (Stock: {product.total_stock || 0})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Transfer To</label>
        <select
          value={toLocation}
          onChange={(e) => setToLocation(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          required
        >
          <option value="">Select Destination</option>
          {locations.filter(l => l.id !== location?.id).map((loc) => (
            <option key={loc.id} value={loc.id}>{loc.name}</option>
          ))}
        </select>
      </div>

      <Input
        label="Quantity"
        type="number"
        min="1"
        value={quantity}
        onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
        required
      />

      <Input
        label="Notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Optional transfer notes"
      />

      <div className="flex justify-end space-x-3 pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? 'Creating...' : 'Create Transfer'}
        </Button>
      </div>
    </form>
  );
}

export function StockTransfers() {
  const { user, location, isOwner } = useAuth();
  const { transfers, fetchTransfers, updateTransferStatus, loading } = useStock();
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    fetchTransfers(isOwner ? undefined : location?.id);
  }, [fetchTransfers, isOwner, location?.id]);

  const handleApprove = async (transferId: string) => {
    try {
      await updateTransferStatus(transferId, 'approved', user?.id);
      fetchTransfers(isOwner ? undefined : location?.id);
    } catch {
      toast.error('Failed to approve transfer');
    }
  };

  const handleComplete = async (transferId: string) => {
    try {
      await updateTransferStatus(transferId, 'completed', user?.id);
      fetchTransfers(isOwner ? undefined : location?.id);
    } catch {
      toast.error('Failed to complete transfer');
    }
  };

  const handleReject = async (transferId: string) => {
    try {
      await updateTransferStatus(transferId, 'rejected', user?.id);
      fetchTransfers(isOwner ? undefined : location?.id);
    } catch {
      toast.error('Failed to reject transfer');
    }
  };

  const columns = [
    {
      key: 'transfer_number',
      header: 'Transfer #',
      render: (item: StockTransfer) => item.transfer_number,
    },
    {
      key: 'product',
      header: 'Product',
      render: (item: StockTransfer) => item.product?.name || '-',
    },
    {
      key: 'from',
      header: 'From',
      render: (item: StockTransfer) => item.from_location?.name || '-',
    },
    {
      key: 'to',
      header: 'To',
      render: (item: StockTransfer) => item.to_location?.name || '-',
    },
    {
      key: 'quantity',
      header: 'Qty',
      render: (item: StockTransfer) => item.quantity,
    },
    {
      key: 'status',
      header: 'Status',
      render: (item: StockTransfer) => (
        <Badge variant={
          item.status === 'completed' ? 'success' :
          item.status === 'rejected' ? 'danger' :
          item.status === 'pending' ? 'warning' : 'info'
        }>
          {item.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: StockTransfer) => (
        <div className="flex space-x-2">
          {item.status === 'pending' && (
            <>
              <Button size="sm" onClick={() => handleApprove(item.id)}>
                Approve
              </Button>
              <Button size="sm" variant="danger" onClick={() => handleReject(item.id)}>
                Reject
              </Button>
            </>
          )}
          {item.status === 'approved' && (
            <Button size="sm" onClick={() => handleComplete(item.id)}>
              Complete
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stock Transfers</h1>
          <p className="text-gray-600">Transfer inventory between locations</p>
        </div>
        {isOwner && (
          <Button onClick={() => setShowForm(true)}>
            New Transfer
          </Button>
        )}
      </div>

      <Card>
        <CardContent>
          <Table
            columns={columns}
            data={transfers}
            keyExtractor={(item) => item.id}
            emptyMessage="No stock transfers found"
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title="New Stock Transfer"
        maxWidth="md"
      >
        <StockTransferForm
          onClose={() => setShowForm(false)}
          onSave={() => fetchTransfers(isOwner ? undefined : location?.id)}
        />
      </Modal>
    </div>
  );
}
