import * as myService from "./my.service.js";
import { sendSuccess } from "../../utils/response.js";

export async function getProfileHandler(req, res, next) {
  try {
    const profile = await myService.getCustomerProfile(req.user.id);
    sendSuccess(res, 200, profile);
  } catch (err) {
    next(err);
  }
}

export async function updateProfileHandler(req, res, next) {
  try {
    const profile = await myService.updateCustomerProfile(req.user.id, req.body);
    sendSuccess(res, 200, profile);
  } catch (err) {
    next(err);
  }
}

export async function listMyOrdersHandler(req, res, next) {
  try {
    const result = await myService.listCustomerOrders(req.user.id, req.query);
    sendSuccess(res, 200, result.items, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getMyOrderHandler(req, res, next) {
  try {
    const order = await myService.getCustomerOrder(req.user.id, Number(req.params.id));
    sendSuccess(res, 200, order);
  } catch (err) {
    next(err);
  }
}

export async function cancelMyOrderHandler(req, res, next) {
  try {
    const order = await myService.cancelCustomerOrder(req.user.id, Number(req.params.id));
    sendSuccess(res, 200, order);
  } catch (err) {
    next(err);
  }
}

export async function createOrderHandler(req, res, next) {
  try {
    const order = await myService.createOnlineOrder(req.user.id, req.body);
    sendSuccess(res, 201, order);
  } catch (err) {
    next(err);
  }
}
