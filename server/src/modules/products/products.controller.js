import * as productsService from "./products.service.js";
import { sendError, sendSuccess } from "../../utils/response.js";

export async function listProductsHandler(req, res, next) {
  try {
    const result = await productsService.listProducts(req.query, true);
    sendSuccess(res, 200, result.items, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function listBestSellingProductsHandler(_req, res, next) {
  try {
    const products = await productsService.listBestSellingProducts();
    sendSuccess(res, 200, products);
  } catch (err) {
    next(err);
  }
}

export async function listManageProductsHandler(req, res, next) {
  try {
    const result = await productsService.listProducts(req.query, false);
    sendSuccess(res, 200, result.items, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getProductHandler(req, res, next) {
  try {
    const product = await productsService.getProductById(req.params.id, true);
    if (!product) {
      return sendError(res, 404, "NOT_FOUND", "Product not found.");
    }
    sendSuccess(res, 200, product);
  } catch (err) {
    next(err);
  }
}

export async function createProductHandler(req, res, next) {
  try {
    const product = await productsService.createProduct(req.body);
    sendSuccess(res, 201, product);
  } catch (err) {
    if (err.code === "P2002") {
      return sendError(res, 409, "DUPLICATE_SKU", "A product with this SKU already exists.");
    }
    next(err);
  }
}

export async function updateProductHandler(req, res, next) {
  try {
    const product = await productsService.updateProduct(req.params.id, req.body);
    sendSuccess(res, 200, product);
  } catch (err) {
    if (err.code === "P2002") {
      return sendError(res, 409, "DUPLICATE_SKU", "A product with this SKU already exists.");
    }
    if (err.code === "P2025") {
      return sendError(res, 404, "NOT_FOUND", "Product not found.");
    }
    next(err);
  }
}

export async function deleteProductHandler(req, res, next) {
  try {
    const product = await productsService.deleteProduct(req.params.id);
    sendSuccess(res, 200, product);
  } catch (err) {
    if (err.code === "P2025") {
      return sendError(res, 404, "NOT_FOUND", "Product not found.");
    }
    if (err.code === "P2003") {
      return sendError(
        res,
        409,
        "PRODUCT_HAS_HISTORY",
        "This product has order or stock history and cannot be permanently deleted. You can deactivate it instead."
      );
    }
    next(err);
  }
}
