import { useState, useEffect, type FormEvent } from 'react';
import { getSuppliers, createSupplier, updateSupplier, getSupplierBalance } from '../lib/database';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Table } from '../components/ui/Table';
import { Card, CardContent } from '../components/ui/Card';
import type { Supplier } from '../lib/types';
import toast from 'react-hot-toast';

interface SupplierFormProps {
  supplier?: Supplier | null;
  onClose: () => void;
  onSave: () => void;
}

function SupplierForm({ supplier, onClose, onSave }: SupplierFormProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: supplier?.name || '',
    contact_person: supplier?.contact_person || '',
    phone: supplier?.phone || '',
    email: supplier?.email || '',
    address: supplier?.address || '',
    gst_number: supplier?.gst_number || '',
    opening_balance: supplier?.opening_balance || 0,
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (supplier) {
        await updateSupplier(supplier.id, formData);
        toast.success('Supplier updated');
      } else {
        await createSupplier(formData);
        toast.success('Supplier created');
      }
      onSave();
      onClose();
    } catch {
      toast.error('Failed to save supplier');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input label="Supplier Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
        <Input label="Contact Person" value={formData.contact_person} onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })} />
        <Input label="Phone" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} type="tel" />
        <Input label="Email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} type="email" />
        <Input label="GST Number" value={formData.gst_number} onChange={(e) => setFormData({ ...formData, gst_number: e.target.value })} />
        <Input label="Opening Balance (₹)" type="number" step="0.01" value={formData.opening_balance} onChange={(e) => setFormData({ ...formData, opening_balance: parseFloat(e.target.value) || 0 })} />
      </div>
      <Input label="Address" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
      <div className="flex justify-end space-x-3 pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={loading}>{loading ? 'Saving...' : supplier ? 'Update' : 'Create'}</Button>
      </div>
    </form>
  );
}

export function Suppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [balances, setBalances] = useState<Record<string, number>>({});

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      const data = await getSuppliers();
      setSuppliers(data);
      const balMap: Record<string, number> = {};
      for (const s of data) {
        try {
          balMap[s.id] = await getSupplierBalance(s.id);
        } catch {
          balMap[s.id] = 0;
        }
      }
      setBalances(balMap);
    } catch {
      toast.error('Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const columns = [
    {
      key: 'name',
      header: 'Supplier',
      render: (item: Supplier) => (
        <div>
          <p className="font-medium text-gray-900">{item.name}</p>
          {item.contact_person && <p className="text-sm text-gray-500">{item.contact_person}</p>}
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (item: Supplier) => item.phone || '-',
    },
    {
      key: 'gst',
      header: 'GST',
      render: (item: Supplier) => item.gst_number || '-',
    },
    {
      key: 'balance',
      header: 'Balance',
      render: (item: Supplier) => {
        const bal = balances[item.id] || 0;
        return (
          <span className={bal > 0 ? 'text-red-600 font-medium' : 'text-gray-900'}>
            ₹{bal.toLocaleString()}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: '',
      render: (item: Supplier) => (
        <Button size="sm" variant="ghost" onClick={() => { setEditingSupplier(item); setShowForm(true); }}>
          Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Suppliers</h1>
          <p className="text-gray-600">Manage your suppliers</p>
        </div>
        <Button onClick={() => { setEditingSupplier(null); setShowForm(true); }}>Add Supplier</Button>
      </div>

      <Card>
        <CardContent>
          {loading ? (
            <div className="text-center py-12 text-gray-500">Loading...</div>
          ) : (
            <Table columns={columns} data={suppliers} keyExtractor={(item) => item.id} emptyMessage="No suppliers found" />
          )}
        </CardContent>
      </Card>

      <Modal isOpen={showForm} onClose={() => { setShowForm(false); setEditingSupplier(null); }} title={editingSupplier ? 'Edit Supplier' : 'Add Supplier'} maxWidth="lg">
        <SupplierForm supplier={editingSupplier} onClose={() => { setShowForm(false); setEditingSupplier(null); }} onSave={fetchSuppliers} />
      </Modal>
    </div>
  );
}
