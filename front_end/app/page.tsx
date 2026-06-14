'use client';

import { FormEvent, useMemo, useState } from 'react';
import { useProducts } from '../hooks/useProducts';
import {
  CreateProductPayload,
  Product,
  ProductFilters,
} from '../types/product';

const emptyForm: CreateProductPayload = {
  nombre: '',
  descripcion: '',
  precio: 0,
  categoria: '',
  stock: 0,
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Ocurrio un error inesperado';
}

export default function Home() {
  const [filters, setFilters] = useState<ProductFilters>({ page: 1, limit: 10 });
  const [form, setForm] = useState<CreateProductPayload>(emptyForm);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const {
    products,
    total,
    loading,
    error,
    refetch,
    createProduct,
    updateProduct,
    deleteProduct,
  } = useProducts(filters);

  const totalPages = Math.max(1, Math.ceil(total / (filters.limit || 10)));

  const categories = useMemo(() => {
    const uniqueCategories = products
      .map((product) => product.categoria)
      .filter(Boolean);

    return Array.from(new Set(uniqueCategories)).sort();
  }, [products]);

  const handleFilterChange = (nextFilters: ProductFilters) => {
    const updatedFilters = {
      ...filters,
      ...nextFilters,
      page: nextFilters.page ?? 1,
    };

    setFilters(updatedFilters);
    void refetch(updatedFilters);
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingProduct(null);
    setFormError(null);
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setForm({
      nombre: product.nombre,
      descripcion: product.descripcion || '',
      precio: product.precio,
      categoria: product.categoria,
      stock: product.stock,
    });
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      const payload = {
        ...form,
        nombre: form.nombre.trim(),
        descripcion: form.descripcion?.trim() || null,
        categoria: form.categoria.trim(),
        precio: Number(form.precio),
        stock: Number(form.stock),
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
      } else {
        await createProduct(payload);
      }

      resetForm();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    const confirmed = window.confirm(`Eliminar "${product.nombre}"?`);

    if (!confirmed) return;

    try {
      await deleteProduct(product.id);
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  const goToPage = (page: number) => {
    const nextPage = Math.min(Math.max(page, 1), totalPages);
    handleFilterChange({ page: nextPage });
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-2 border-b border-slate-200 pb-5">
          <p className="text-sm font-medium text-teal-700">Prueba tecnica CRUD</p>
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div>
              <h1 className="text-3xl font-semibold tracking-normal text-slate-950">
                Gestion de productos
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-600">
                Administra el catalogo usando el hook reutilizable conectado al
                servicio de productos.
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-white px-4 py-3">
              <span className="block text-xs text-slate-500">Total activos</span>
              <strong className="text-2xl font-semibold text-slate-950">
                {total}
              </strong>
            </div>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[minmax(280px,380px)_1fr]">
          <form
            onSubmit={handleSubmit}
            className="h-fit rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">
                  {editingProduct ? 'Editar producto' : 'Nuevo producto'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Los campos nombre, precio, categoria y stock son requeridos.
                </p>
              </div>
              {editingProduct && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Cancelar
                </button>
              )}
            </div>

            <div className="grid gap-4">
              <label className="grid gap-1 text-sm font-medium text-slate-700">
                Nombre
                <input
                  value={form.nombre}
                  onChange={(event) =>
                    setForm({ ...form, nombre: event.target.value })
                  }
                  className="h-11 rounded-md border border-slate-300 px-3 text-slate-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  minLength={3}
                  required
                />
              </label>

              <label className="grid gap-1 text-sm font-medium text-slate-700">
                Descripcion
                <textarea
                  value={form.descripcion || ''}
                  onChange={(event) =>
                    setForm({ ...form, descripcion: event.target.value })
                  }
                  className="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-slate-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                  Precio
                  <input
                    value={form.precio}
                    onChange={(event) =>
                      setForm({ ...form, precio: Number(event.target.value) })
                    }
                    className="h-11 rounded-md border border-slate-300 px-3 text-slate-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    min={1}
                    type="number"
                    required
                  />
                </label>

                <label className="grid gap-1 text-sm font-medium text-slate-700">
                  Stock
                  <input
                    value={form.stock}
                    onChange={(event) =>
                      setForm({ ...form, stock: Number(event.target.value) })
                    }
                    className="h-11 rounded-md border border-slate-300 px-3 text-slate-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    min={0}
                    type="number"
                    required
                  />
                </label>
              </div>

              <label className="grid gap-1 text-sm font-medium text-slate-700">
                Categoria
                <input
                  value={form.categoria}
                  onChange={(event) =>
                    setForm({ ...form, categoria: event.target.value })
                  }
                  className="h-11 rounded-md border border-slate-300 px-3 text-slate-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  required
                />
              </label>
            </div>

            {formError && (
              <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="mt-5 h-11 w-full rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {saving
                ? 'Guardando...'
                : editingProduct
                  ? 'Actualizar producto'
                  : 'Crear producto'}
            </button>
          </form>

          <section className="flex min-w-0 flex-col gap-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <div className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                  Buscar
                  <input
                    value={filters.search || ''}
                    onChange={(event) =>
                      handleFilterChange({ search: event.target.value || undefined })
                    }
                    className="h-11 rounded-md border border-slate-300 px-3 text-slate-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    placeholder="Nombre o descripcion"
                  />
                </label>

                <label className="grid gap-1 text-sm font-medium text-slate-700">
                  Categoria
                  <select
                    value={filters.categoria || ''}
                    onChange={(event) =>
                      handleFilterChange({
                        categoria: event.target.value || undefined,
                      })
                    }
                    className="h-11 rounded-md border border-slate-300 px-3 text-slate-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  >
                    <option value="">Todas</option>
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    const resetFilters = { page: 1, limit: filters.limit };
                    setFilters(resetFilters);
                    void refetch(resetFilters);
                  }}
                  className="h-11 self-end rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Limpiar
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <h2 className="text-lg font-semibold text-slate-950">
                  Productos
                </h2>
                {loading && (
                  <span className="text-sm font-medium text-teal-700">
                    Cargando...
                  </span>
                )}
              </div>

              {error && (
                <p className="m-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </p>
              )}

              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead className="bg-slate-100 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Producto</th>
                      <th className="px-4 py-3 font-semibold">Categoria</th>
                      <th className="px-4 py-3 font-semibold">Precio</th>
                      <th className="px-4 py-3 font-semibold">Stock</th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {products.map((product) => (
                      <tr key={product.id} className="hover:bg-slate-50">
                        <td className="px-4 py-4">
                          <div className="font-medium text-slate-950">
                            {product.nombre}
                          </div>
                          <div className="mt-1 max-w-md truncate text-slate-500">
                            {product.descripcion || 'Sin descripcion'}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-slate-700">
                          {product.categoria}
                        </td>
                        <td className="px-4 py-4 font-medium text-slate-950">
                          {formatCurrency(product.precio)}
                        </td>
                        <td className="px-4 py-4">
                          <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
                            {product.stock}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleEdit(product)}
                              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(product)}
                              className="rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {!loading && products.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-10 text-center text-slate-500"
                        >
                          No hay productos para mostrar.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm text-slate-500">
                  Pagina {filters.page || 1} de {totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => goToPage((filters.page || 1) - 1)}
                    disabled={(filters.page || 1) <= 1}
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() => goToPage((filters.page || 1) + 1)}
                    disabled={(filters.page || 1) >= totalPages}
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}
