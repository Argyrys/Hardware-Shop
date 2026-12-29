import { useState, useCallback } from 'react';
import { adjustStock, getStockTransfers, createStockTransfer, updateStockTransferStatus, getLowStockProducts } from '../lib/database';
import type { StockTransfer, ProductWithStock } from '../lib/types';

export function useStock() {
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [lowStockProducts, setLowStockProducts] = useState<ProductWithStock[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doAdjustStock = useCallback(async (
    productId: string,
    locationId: string,
    adjustmentType: 'add' | 'remove' | 'set',
    quantity: number,
    reason: string,
    userId: string
  ) => {
    try {
      setLoading(true);
      setError(null);
      await adjustStock(productId, locationId, adjustmentType, quantity, reason, userId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to adjust stock');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTransfers = useCallback(async (locationId?: string) => {
    try {
      setLoading(true);
      const data = await getStockTransfers(locationId);
      setTransfers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch transfers');
    } finally {
      setLoading(false);
    }
  }, []);

  const doCreateTransfer = useCallback(async (
    fromLocationId: string,
    toLocationId: string,
    productId: string,
    quantity: number,
    userId: string,
    notes?: string
  ) => {
    try {
      setLoading(true);
      setError(null);
      const transfer = await createStockTransfer(fromLocationId, toLocationId, productId, quantity, userId, notes);
      setTransfers(prev => [transfer, ...prev]);
      return transfer;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create transfer');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const doUpdateTransferStatus = useCallback(async (
    transferId: string,
    status: StockTransfer['status'],
    approvedBy?: string
  ) => {
    try {
      setLoading(true);
      setError(null);
      await updateStockTransferStatus(transferId, status, approvedBy);
      setTransfers(prev => prev.map(t => t.id === transferId ? { ...t, status } : t));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update transfer');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLowStock = useCallback(async (locationId?: string) => {
    try {
      const data = await getLowStockProducts(locationId);
      setLowStockProducts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch low stock');
    }
  }, []);

  return {
    transfers,
    lowStockProducts,
    loading,
    error,
    adjustStock: doAdjustStock,
    fetchTransfers,
    createTransfer: doCreateTransfer,
    updateTransferStatus: doUpdateTransferStatus,
    fetchLowStock,
  };
}
