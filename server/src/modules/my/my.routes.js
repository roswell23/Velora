import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/requireRole.js";
import { validate, validateParams, validateQuery } from "../../middleware/validate.js";
import {
  cancelMyOrderHandler,
  createOrderHandler,
  getMyOrderHandler,
  getProfileHandler,
  listMyOrdersHandler,
  updateProfileHandler,
} from "./my.controller.js";
import {
  createOnlineOrderSchema,
  myOrderIdParamSchema,
  myOrdersQuerySchema,
  updateCustomerProfileSchema,
} from "./my.schemas.js";

const router = Router();

router.use(authenticate, requireRole("CUSTOMER"));
router.get("/profile", getProfileHandler);
router.put("/profile", validate(updateCustomerProfileSchema), updateProfileHandler);
router.get("/orders", validateQuery(myOrdersQuerySchema), listMyOrdersHandler);
router.post("/orders", validate(createOnlineOrderSchema), createOrderHandler);
router.get("/orders/:id", validateParams(myOrderIdParamSchema), getMyOrderHandler);
router.post("/orders/:id/cancel", validateParams(myOrderIdParamSchema), cancelMyOrderHandler);

export default router;
