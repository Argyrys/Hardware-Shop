import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useStock } from '../../hooks/useStock';
import { getLocations } from '../../lib/database';
import { Table } from '../ui/Table';
import { Badge } from '../ui/Badge';
import { Card, CardContent } from '../ui/Card';
import type { ProductWithStock, Location } from '../../lib/types';

export function LowStockAlert() {
  const { location, isOwner } = useAuth();
  const { lowStockProducts, fetchLowStock } = useStock();
  const [locations, setLocations] = useState<Location[]>([]);

  useEffect(() => {
    getLocations().then(setLocations);
  }, []);

  useEffect(() => {
    fetchLowStock(isOwner ? undefined : location?.id);
  }, [fetchLowStock, isOwner, location?.id]);

  const getLocationName = (locationId: string) => {
    return locations.find(l => l.id === locationId)?.name || locationId.slice(0, 8);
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
      key: 'stock',
      header: 'Current Stock',
      render: (item: ProductWithStock) => (
        <span className="font-semibold text-red-600">
          {item.total_stock || 0} {item.unit}
        </span>
      ),
    },
    {
      key: 'reorder',
      header: 'Reorder Level',
      render: (item: ProductWithStock) => `${item.reorder_level} ${item.unit}`,
    },
    {
      key: 'location_stock',
      header: 'Stock by Location',
      render: (item: ProductWithStock) => (
        <div className="space-y-1">
          {item.stock.map((s) => (
            <div key={s.location_id} className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">{getLocationName(s.location_id)}:</span>
              <Badge variant={s.quantity <= item.reorder_level ? 'danger' : 'success'}>
                {s.quantity}
              </Badge>
            </div>
          ))}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Low Stock Alert</h1>
        <p className="text-gray-600">
          {isOwner ? 'Products below reorder level across all locations' : 'Products below reorder level'}
        </p>
      </div>

      <Card>
        <CardContent>
          <Table
            columns={columns}
            data={lowStockProducts}
            keyExtractor={(item) => item.id}
            emptyMessage="No low stock products found"
          />
        </CardContent>
      </Card>
    </div>
  );
}
