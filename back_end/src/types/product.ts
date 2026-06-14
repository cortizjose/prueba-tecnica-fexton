export interface Product {
  id: number;
  name: string;
  price: number;
  categoria: string;
  active: boolean;
  createdAt: Date;
}

export interface ProductResponse {
  data: Product[];
  total: number;
  page: number;
  limit: number;
}