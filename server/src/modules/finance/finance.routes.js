import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/requireRole.js";
import { ROLES, STAFF_ROLES } from "../../config/permissions.js";
import { validateQuery } from "../../middleware/validate.js";
import { activityHandler, dashboardHandler } from "./finance.controller.js";
import { activityQuerySchema } from "./finance.schemas.js";

const router = Router();

router.use(authenticate);
router.get("/dashboard", requireRole(ROLES.ADMIN, ROLES.FINANCE), dashboardHandler);
router.get("/activity", requireRole(...STAFF_ROLES), validateQuery(activityQuerySchema), activityHandler);

export default router;
