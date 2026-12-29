import { useState, useEffect, type FormEvent } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { createProduct, updateProduct, deleteProduct, getCategories } from '../../lib/database';
import { useProducts } from '../../hooks/useProducts';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Table } from '../ui/Table';
import { Badge } from '../ui/Badge';
import type { Product, ProductWithStock, Category } from '../../lib/types';

interface ProductFormProps {
  product?: Product | null;
  onClose: () => void;
  onSave: () => void;
}

function ProductForm({ product, onClose, onSave }: ProductFormProps) {
  const { user, location } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: product?.name || '',
    sku: product?.sku || '',
    barcode: product?.barcode || '',
    category_id: product?.category_id || '',
    unit: product?.unit || 'pcs',
    purchase_price: product?.purchase_price || 0,
    selling_price: product?.selling_price || 0,
    gst_rate: product?.gst_rate || 0,
    reorder_level: product?.reorder_level || 10,
    description: product?.description || '',
  });

  useEffect(() => {
    getCategories().then(setCategories);
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (product) {
        await updateProduct(product.id, formData, user?.id, location?.id);
      } else {
        await createProduct(formData, user?.id, location?.id);
      }
      onSave();
      onClose();
    } catch (err) {
      console.error('Error saving product:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Product Name"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          required
        />
        <Input
          label="SKU"
          value={formData.sku}
          onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
          required
        />
        <Input
          label="Barcode"
          value={formData.barcode}
          onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
          placeholder="Scan or enter barcode"
        />
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
          <select
            value={formData.category_id}
            onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select Category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
        </div>
        <Input
          label="Unit"
          value={formData.unit}
          onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
          placeholder="pcs, kg, m, etc."
        />
        <Input
          label="Reorder Level"
          type="number"
          value={formData.reorder_level}
          onChange={(e) => setFormData({ ...formData, reorder_level: parseInt(e.target.value) || 0 })}
        />
        <Input
          label="Purchase Price (₹)"
          type="number"
          step="0.01"
          value={formData.purchase_price}
          onChange={(e) => setFormData({ ...formData, purchase_price: parseFloat(e.target.value) || 0 })}
        />
        <Input
          label="Selling Price (₹)"
          type="number"
          step="0.01"
          value={formData.selling_price}
          onChange={(e) => setFormData({ ...formData, selling_price: parseFloat(e.target.value) || 0 })}
        />
        <Input
          label="GST Rate (%)"
          type="number"
          step="0.01"
          value={formData.gst_rate}
          onChange={(e) => setFormData({ ...formData, gst_rate: parseFloat(e.target.value) || 0 })}
        />
      </div>
      <Input
        label="Description"
        value={formData.description}
        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
      />
      <div className="flex justify-end space-x-3 pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving...' : product ? 'Update Product' : 'Add Product'}
        </Button>
      </div>
    </form>
  );
}

export function ProductList() {
  const { user, location } = useAuth();
  const { products, loading, refresh } = useProducts(location?.id);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.barcode?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDelete = async (product: ProductWithStock) => {
    if (window.confirm(`Are you sure you want to delete ${product.name}?`)) {
      await deleteProduct(product.id, user?.id, location?.id);
      refresh();
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Product',
      render: (item: ProductWithStock) => (
        <div>
          <p className="font-medium text-gray-900">{item.name}</p>
          <p className="text-sm text-gray-500">SKU: {item.sku}</p>
        </div>
      ),
    },
    {
      key: 'barcode',
      header: 'Barcode',
      render: (item: ProductWithStock) => item.barcode || '-',
    },
    {
      key: 'category',
      header: 'Category',
      render: (item: ProductWithStock) => item.category?.name || '-',
    },
    {
      key: 'stock',
      header: 'Stock',
      render: (item: ProductWithStock) => (
        <Badge variant={(item.total_stock || 0) <= item.reorder_level ? 'warning' : 'success'}>
          {item.total_stock || 0} {item.unit}
        </Badge>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      render: (item: ProductWithStock) => `₹${item.selling_price.toLocaleString()}`,
    },
    {
      key: 'gst',
      header: 'GST',
      render: (item: ProductWithStock) => `${item.gst_rate}%`,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: ProductWithStock) => (
        <div className="flex space-x-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              setEditingProduct(item);
              setShowForm(true);
            }}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={(e) => {
              e.stopPropagation();
              handleDelete(item);
            }}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products</h1>
          <p className="text-gray-600">Manage your product inventory</p>
        </div>
        <Button onClick={() => { setEditingProduct(null); setShowForm(true); }}>
          Add Product
        </Button>
      </div>

      <div className="flex items-center space-x-4">
        <div className="flex-1 max-w-md">
          <Input
            placeholder="Search by name, SKU, or barcode..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <Table
          columns={columns}
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          emptyMessage="No products found"
        />
      </div>

      <Modal
        isOpen={showForm}
        onClose={() => { setShowForm(false); setEditingProduct(null); }}
        title={editingProduct ? 'Edit Product' : 'Add Product'}
        maxWidth="lg"
      >
        <ProductForm
          product={editingProduct}
          onClose={() => { setShowForm(false); setEditingProduct(null); }}
          onSave={refresh}
        />
      </Modal>
    </div>
  );
}
