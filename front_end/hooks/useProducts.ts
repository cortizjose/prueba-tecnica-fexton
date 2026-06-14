import { useState, useEffect, useCallback, useRef } from 'react';
import {
  CreateProductPayload,
  Product,
  ProductFilters,
  UpdateProductPayload,
} from '../types/product';
import * as productService from '../services/productService';

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function useProducts(initialFilters?: ProductFilters) {
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentFiltersRef = useRef<ProductFilters | undefined>(initialFilters);

  const fetchProducts = useCallback(async (filters?: ProductFilters) => {
    currentFiltersRef.current = filters;
    setLoading(true);
    setError(null);
    try {
      const response = await productService.getProducts(filters);
      setProducts(response.data);
      setTotal(response.total);
    } catch (err) {
      setError(getErrorMessage(err, 'Error al cargar los productos'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadProducts = async () => {
      await fetchProducts(initialFilters);
    };

    void loadProducts();
  }, [fetchProducts, initialFilters]);

  const deleteProduct = async (id: string) => {
    try {
      await productService.deleteProduct(id);
      await fetchProducts(currentFiltersRef.current);
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Error al eliminar'));
    }
  };

  const createProduct = async (product: CreateProductPayload) => {
    try {
      const response = await productService.createProduct(product);
      await fetchProducts(currentFiltersRef.current);
      return response.data;
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Error al crear'));
    }
  };

  const updateProduct = async (id: string, product: UpdateProductPayload) => {
    try {
      const response = await productService.updateProduct(id, product);
      await fetchProducts(currentFiltersRef.current);
      return response.data;
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Error al actualizar'));
    }
  };

  return {
    products,
    total,
    loading,
    error,
    refetch: fetchProducts,
    createProduct,
    updateProduct,
    deleteProduct,
  };
}
