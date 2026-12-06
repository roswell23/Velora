import prisma from '../../utils/prisma.js';
import { parsePagination, paginationMeta } from '../../utils/response.js';

/**
 * List products with optional search, filter, sort, pagination.
 * @param {object} query
 * @param {boolean} [publicOnly] - if true, only return isActive=true products
 */
export async function listProducts(query, publicOnly = false) {
  const { search, categoryId, minPrice, maxPrice, sort, isActive, page, limit } = query;
  const { skip, limit: take } = parsePagination({ page, limit });

  const where = {};

  if (publicOnly) {
    where.isActive = true;
  } else if (isActive !== undefined) {
    where.isActive = isActive;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { sku: { contains: search, mode: 'insensitive' } },
      { brand: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (categoryId) {
    where.categoryId = categoryId;
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    where.unitPrice = {};
    if (minPrice !== undefined) where.unitPrice.gte = minPrice;
    if (maxPrice !== undefined) where.unitPrice.lte = maxPrice;
  }

  let orderBy = { createdAt: 'desc' };
  if (sort === 'price_asc') orderBy = { unitPrice: 'asc' };
  else if (sort === 'price_desc') orderBy = { unitPrice: 'desc' };
  else if (sort === 'newest') orderBy = { createdAt: 'desc' };

  const [items, total, sales] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip,
      take,
      include: { category: { select: { id: true, name: true } } },
    }),
    prisma.product.count({ where }),
    prisma.orderItem.findMany({
      where: { order: { is: { status: 'FULFILLED' } } },
      select: { productId: true, quantity: true },
    }),
  ]);

  const soldByProductId = new Map();
  for (const sale of sales) {
    soldByProductId.set(
      sale.productId,
      (soldByProductId.get(sale.productId) || 0) + sale.quantity
    );
  }
  const itemsWithSales = items.map((item) => ({
    ...item,
    soldQuantity: soldByProductId.get(item.id) || 0,
  }));

  if (sort === 'best_selling') {
    const allMatchingProducts = await prisma.product.findMany({
      where,
      select: { id: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    const defaultRank = new Map(allMatchingProducts.map((item, index) => [item.id, index]));
    const orderedIds = allMatchingProducts.map((item) => item.id).sort((a, b) => {
      const salesDifference = (soldByProductId.get(b) || 0) - (soldByProductId.get(a) || 0);
      if (salesDifference !== 0) return salesDifference;
      return defaultRank.get(a) - defaultRank.get(b);
    });
    const pageIds = orderedIds.slice(skip, skip + take);
    const bestSellingPage = await prisma.product.findMany({
      where: { id: { in: pageIds } },
      include: { category: { select: { id: true, name: true } } },
    });
    const productById = new Map(
      bestSellingPage.map((item) => [
        item.id,
        { ...item, soldQuantity: soldByProductId.get(item.id) || 0 },
      ])
    );
    return {
      items: pageIds.map((id) => productById.get(id)).filter(Boolean),
      meta: paginationMeta(page, limit, total),
    };
  }

  return { items: itemsWithSales, meta: paginationMeta(page, limit, total) };
}

/**
 * List active products ranked by units in fulfilled orders.
 * @param {number} [limit]
 */
export async function listBestSellingProducts(limit = 4) {
  const orderItems = await prisma.orderItem.findMany({
    where: {
      order: { is: { status: 'FULFILLED' } },
      product: { is: { isActive: true } },
    },
    select: { productId: true, quantity: true },
  });

  const unitsSoldByProductId = new Map();
  for (const item of orderItems) {
    unitsSoldByProductId.set(
      item.productId,
      (unitsSoldByProductId.get(item.productId) || 0) + item.quantity
    );
  }
  const sales = [...unitsSoldByProductId.entries()]
    .map(([productId, unitsSold]) => ({ productId, unitsSold }))
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, limit);

  if (sales.length === 0) return [];

  const products = await prisma.product.findMany({
    where: { id: { in: sales.map((sale) => sale.productId) }, isActive: true },
    include: { category: { select: { id: true, name: true } } },
  });
  const productsById = new Map(products.map((product) => [product.id, product]));

  return sales.flatMap((sale) => {
    const product = productsById.get(sale.productId);
    return product ? [{ ...product, unitsSold: sale.unitsSold }] : [];
  });
}

/**
 * @param {string} id
 * @param {boolean} [publicOnly]
 */
export async function getProductById(id, publicOnly = false) {
  const where = { id };
  if (publicOnly) where.isActive = true;
  return prisma.product.findFirst({
    where,
    include: { category: { select: { id: true, name: true } } },
  });
}

/**
 * @param {object} data
 */
export async function createProduct(data) {
  const { unitPrice, stock, reorderLevel, ...rest } = data;
  let sku = data.sku?.trim();

  if (!sku) {
    const category = await prisma.category.findUnique({
      where: { id: data.categoryId },
      select: { name: true },
    });
    const categoryCode = category?.name
      ?.normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4) || 'FRAG';
    const prefix = `VEL-${categoryCode}-`;
    const existingSkus = await prisma.product.findMany({
      where: { sku: { startsWith: prefix } },
      select: { sku: true },
    });
    const nextSequence = existingSkus.reduce((highest, product) => {
      const sequence = Number(product.sku.slice(prefix.length));
      return Number.isInteger(sequence) ? Math.max(highest, sequence) : highest;
    }, 0) + 1;

    for (let attempt = 0; attempt < 20; attempt += 1) {
      sku = `${prefix}${String(nextSequence + attempt).padStart(3, '0')}`;
      try {
        return await createProductRecord({
          ...rest,
          unitPrice,
          stock,
          reorderLevel,
          sku,
        });
      } catch (err) {
        if (err.code !== 'P2002') throw err;
      }
    }
    throw new Error('Could not generate a unique SKU. Please try again.');
  }

  return createProductRecord({ ...rest, unitPrice, stock, reorderLevel, sku });
}

async function createProductRecord(data) {
  return prisma.product.create({
    data: {
      ...data,
      imageAlt: data.imageAlt || `${data.name} perfume bottle`,
    },
    include: { category: { select: { id: true, name: true } } },
  });
}

/**
 * @param {string} id
 * @param {object} data
 */
export async function updateProduct(id, data) {
  return prisma.product.update({
    where: { id },
    data,
    include: { category: { select: { id: true, name: true } } },
  });
}

/** Permanently delete a product that has no order or stock-movement history. */
export async function deleteProduct(id) {
  const [orderItemCount, stockMovementCount] = await Promise.all([
    prisma.orderItem.count({ where: { productId: id } }),
    prisma.stockMovement.count({ where: { productId: id } }),
  ]);

  if (orderItemCount > 0 || stockMovementCount > 0) {
    const error = new Error(
      'This product has order or stock history and cannot be permanently deleted. You can deactivate it instead.'
    );
    error.statusCode = 409;
    error.code = 'PRODUCT_HAS_HISTORY';
    throw error;
  }

  return prisma.product.delete({ where: { id } });
}
