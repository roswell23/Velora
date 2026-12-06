import * as financeService from "./finance.service.js";
import { sendSuccess } from "../../utils/response.js";

export async function dashboardHandler(_req, res, next) {
  try {
    const summary = await financeService.getDashboardSummary();
    sendSuccess(res, 200, summary);
  } catch (err) {
    next(err);
  }
}

export async function activityHandler(req, res, next) {
  try {
    const activity = await financeService.getActivitySummary(req.query.range);
    sendSuccess(res, 200, activity);
  } catch (err) {
    next(err);
  }
}
