import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/requireRole.js";
import { ROLES } from "../../config/permissions.js";
import { validate, validateParams, validateQuery } from "../../middleware/validate.js";
import {
  createProductSchema,
  productIdParamSchema,
  productQuerySchema,
  updateProductSchema,
} from "./products.schemas.js";
import {
  createProductHandler,
  deleteProductHandler,
  getProductHandler,
  listBestSellingProductsHandler,
  listManageProductsHandler,
  listProductsHandler,
  updateProductHandler,
} from "./products.controller.js";

const router = Router();

router.get("/", validateQuery(productQuerySchema), listProductsHandler);
router.get("/best-sellers", listBestSellingProductsHandler);
router.get(
  "/manage",
  authenticate,
  requireRole(ROLES.ADMIN, ROLES.INVENTORY),
  validateQuery(productQuerySchema),
  listManageProductsHandler
);
router.post(
  "/",
  authenticate,
  requireRole(ROLES.ADMIN, ROLES.INVENTORY),
  validate(createProductSchema),
  createProductHandler
);
router.get("/:id", validateParams(productIdParamSchema), getProductHandler);
router.put(
  "/:id",
  authenticate,
  requireRole(ROLES.ADMIN, ROLES.INVENTORY),
  validateParams(productIdParamSchema),
  validate(updateProductSchema),
  updateProductHandler
);
router.delete(
  "/:id",
  authenticate,
  requireRole(ROLES.ADMIN, ROLES.INVENTORY),
  validateParams(productIdParamSchema),
  deleteProductHandler
);

export default router;
