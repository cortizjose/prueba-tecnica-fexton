import { z } from "zod";

export const productSchema = z.object({
  nombre: z.string().min(3, "El nombre debe tener al menos 3 caracteres").max(120),
  descripcion: z.string().max(500).optional(),
  precio: z.number().positive("El precio debe ser mayor a 0"),
  categoria: z.string().min(1, "La categoría es requerida"),
  stock: z.number().int().nonnegative("El stock debe ser mayor o igual a 0"),
  activo: z.boolean().optional().default(true)
});