import {
  CreateProductPayload,
  Product,
  ProductFilters,
  ProductListResponse,
  UpdateProductPayload,
} from '../types/product';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const API_KEY = process.env.NEXT_PUBLIC_API_KEY || '';

const headers: HeadersInit = {
  'Content-Type': 'application/json',
  'X-Api-Key': API_KEY,
};

function buildProductQuery(filters?: ProductFilters) {
  const params = new URLSearchParams();

  if (filters?.categoria) params.set('categoria', filters.categoria);
  if (filters?.search) params.set('search', filters.search);
  if (filters?.page !== undefined) params.set('page', String(filters.page));
  if (filters?.limit !== undefined) params.set('limit', String(filters.limit));

  return params.toString();
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    throw new Error(await res.text());
  }

  return res.json();
}

/**
 * Obtiene todos los productos del catalogo.
 */
export async function getProducts(
  filters?: ProductFilters
): Promise<ProductListResponse> {
  const query = buildProductQuery(filters);
  const url = query
    ? `${API_BASE}/api/products?${query}`
    : `${API_BASE}/api/products`;

  const res = await fetch(url, { headers });
  return handleResponse<ProductListResponse>(res);
}


export async function getProductById(id: string): Promise<{ data: Product }> {
  const res = await fetch(`${API_BASE}/api/products/${id}`, { headers });
  return handleResponse<{ data: Product }>(res);
}


export async function createProduct(
  product: CreateProductPayload
): Promise<{ data: Product }> {
  const res = await fetch(`${API_BASE}/api/products`, {
    method: 'POST',
    headers,
    body: JSON.stringify(product),
  });

  return handleResponse<{ data: Product }>(res);
}


export async function updateProduct(
  id: string,
  product: UpdateProductPayload
): Promise<{ data: Product }> {
  const res = await fetch(`${API_BASE}/api/products/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(product),
  });

  return handleResponse<{ data: Product }>(res);
}


export async function deleteProduct(
  id: string
): Promise<{ data: { success: boolean } }> {
  const res = await fetch(`${API_BASE}/api/products/${id}`, {
    method: 'DELETE',
    headers,
  });

  return handleResponse<{ data: { success: boolean } }>(res);
}
