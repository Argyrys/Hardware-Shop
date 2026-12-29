import { useState, useEffect, useCallback } from 'react';
import { getProducts, getProductByBarcode } from '../lib/database';
import type { ProductWithStock } from '../lib/types';

export function useProducts(locationId?: string) {
  const [products, setProducts] = useState<ProductWithStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getProducts(locationId);
      setProducts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch products');
    } finally {
      setLoading(false);
    }
  }, [locationId]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const searchByBarcode = async (barcode: string): Promise<ProductWithStock | null> => {
    try {
      return await getProductByBarcode(barcode);
    } catch {
      return null;
    }
  };

  return { products, loading, error, refresh: fetchProducts, searchByBarcode };
}
