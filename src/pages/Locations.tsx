import { useState, useEffect, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getLocations, createLocation, updateLocation, deleteLocation } from '../lib/database';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Table } from '../components/ui/Table';
import { Card, CardContent } from '../components/ui/Card';
import type { Location } from '../lib/types';
import toast from 'react-hot-toast';

export function Locations() {
  const { isOwner } = useAuth();
  const [locations, setLocations] = useState<Location[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchLocations = async () => {
    const data = await getLocations();
    setLocations(data);
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setLoading(true);

    try {
      await createLocation({
        name: formData.get('name') as string,
        address: formData.get('address') as string,
        phone: formData.get('phone') as string,
      });
      setShowForm(false);
      fetchLocations();
      toast.success('Location created');
    } catch (err) {
      toast.error('Failed to create location');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingLocation) return;
    const formData = new FormData(e.currentTarget);
    setLoading(true);

    try {
      await updateLocation(editingLocation.id, {
        name: formData.get('name') as string,
        address: formData.get('address') as string,
        phone: formData.get('phone') as string,
      });
      setEditingLocation(null);
      fetchLocations();
      toast.success('Location updated');
    } catch {
      toast.error('Failed to update location');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (location: Location) => {
    if (!confirm(`Delete "${location.name}"? This cannot be undone.`)) return;
    try {
      await deleteLocation(location.id);
      fetchLocations();
      toast.success('Location deleted');
    } catch {
      toast.error('Failed to delete location');
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Location Name',
      render: (item: Location) => (
        <span className="font-medium text-gray-900">{item.name}</span>
      ),
    },
    {
      key: 'address',
      header: 'Address',
      render: (item: Location) => item.address || '-',
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (item: Location) => item.phone || '-',
    },
    {
      key: 'status',
      header: 'Status',
      render: (item: Location) => (
        <span className={`px-2 py-1 text-xs rounded-full ${item.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {item.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    ...(isOwner ? [{
      key: 'actions',
      header: '',
      render: (item: Location) => (
        <div className="flex space-x-2">
          <Button size="sm" variant="ghost" onClick={() => setEditingLocation(item)}>
            Edit
          </Button>
          <Button size="sm" variant="danger" onClick={() => handleDelete(item)}>
            Delete
          </Button>
        </div>
      ),
    }] : []),
  ];

  const formContent = (onSubmit: (e: FormEvent<HTMLFormElement>) => void, submitLabel: string) => (
    <form onSubmit={onSubmit} className="space-y-4">
      <Input label="Location Name" name="name" required defaultValue={editingLocation?.name} />
      <Input label="Address" name="address" defaultValue={editingLocation?.address || ''} />
      <Input label="Phone" name="phone" type="tel" defaultValue={editingLocation?.phone || ''} />
      <div className="flex justify-end space-x-3 pt-4">
        <Button type="button" variant="secondary" onClick={() => { setShowForm(false); setEditingLocation(null); }}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Locations</h1>
          <p className="text-gray-600">Manage your branch locations</p>
        </div>
        {isOwner && (
          <Button onClick={() => setShowForm(true)}>
            Add Location
          </Button>
        )}
      </div>

      <Card>
        <CardContent>
          <Table
            columns={columns}
            data={locations}
            keyExtractor={(item) => item.id}
            emptyMessage="No locations found"
          />
        </CardContent>
      </Card>

      {/* Create Modal */}
      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title="Add Location"
      >
        {formContent(handleCreate, 'Create Location')}
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={!!editingLocation}
        onClose={() => setEditingLocation(null)}
        title="Edit Location"
      >
        {formContent(handleUpdate, 'Save Changes')}
      </Modal>
    </div>
  );
}
