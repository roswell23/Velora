import { z } from 'zod';

export const createProductSchema = z.object({
  name: z.string().trim().min(1).max(150),
  sku: z.string().trim().min(1).max(50).optional(),
  brand: z.string().trim().min(1).max(100),
  description: z.string().max(2000),
  imageUrl: z.string().url().max(500).refine((value) => /^https?:\/\//i.test(value), "Image URL must use HTTP or HTTPS."),
  imageAlt: z.string().trim().max(255).optional(),
  size: z.string().trim().min(1).max(30),
  unitPrice: z.number().positive(),
  stock: z.number().int().nonnegative().default(0),
  reorderLevel: z.number().int().nonnegative().default(5),
  categoryId: z.coerce.number().int().positive(),
});

export const updateProductSchema = z.object({
  sku: z.string().trim().min(1).max(50).optional(),
  name: z.string().trim().min(1).max(150).optional(),
  brand: z.string().trim().min(1).max(100).optional(),
  description: z.string().max(2000).optional(),
  imageUrl: z
    .string()
    .url()
    .max(500)
    .refine((value) => /^https?:\/\//i.test(value), "Image URL must use HTTP or HTTPS.")
    .optional()
    .or(z.literal('')),
  imageAlt: z.string().trim().max(255).optional(),
  size: z.string().trim().min(1).max(30).optional(),
  unitPrice: z.number().positive().optional(),
  reorderLevel: z.number().int().nonnegative().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  isActive: z.boolean().optional(),
});

export const productIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const productQuerySchema = z.object({
  search: z.string().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  sort: z.enum(['price_asc', 'price_desc', 'newest', 'best_selling']).optional(),
  isActive: z
    .string()
    .optional()
    .transform((v) => (v === 'false' ? false : v === 'true' ? true : undefined)),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
