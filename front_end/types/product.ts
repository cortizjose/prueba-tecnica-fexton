
export interface Product {
  id: string;
  nombre: string;
  descripcion?: string | null;
  precio: number;
  categoria: string;
  stock: number;
  activo: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
}