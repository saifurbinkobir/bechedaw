import { ObjectId } from "mongodb";
import { createNotification } from "../../models/user/notifications.model.js";
import {
  createUserReview,
  findUserOrder,
  getUserOverview,
  listUserOrders,
  listUserReviews,
  markUserOrderDelivered,
} from "../../models/user/dashboard.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function parseId(value) {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value)
    ? new ObjectId(value)
    : null;
}

export async function getUserDashboardHandler(req, res, next) {
  try {
    const overview = await getUserOverview(req.userAccount._id);
    return res.status(200).json({ success: true, data: overview });
  } catch (error) {
    return next(error);
  }
}

export async function getUserOrdersHandler(req, res, next) {
  try {
    const orders = await listUserOrders(req.userAccount._id);
    return res.status(200).json({ success: true, data: { orders, total: orders.length } });
  } catch (error) {
    return next(error);
  }
}

export async function getUserOrderHandler(req, res, next) {
  try {
    const orderId = parseId(req.params.orderId);
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Invalid order id." });
    }
    const order = await findUserOrder(req.userAccount._id, orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    return res.status(200).json({ success: true, data: { order } });
  } catch (error) {
    return next(error);
  }
}

export async function markUserOrderDeliveredHandler(req, res, next) {
  try {
    const orderId = parseId(req.params.orderId);
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Invalid order id." });
    }
    const result = await markUserOrderDelivered(req.userAccount._id, orderId);
    if (!result.ok && result.reason === "not_found") {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    if (!result.ok) {
      return res.status(409).json({
        success: false,
        message: "Only shipped orders can be marked as delivered.",
      });
    }
    if (result.sellerId) {
      await createNotification({
        recipientId: result.sellerId,
        type: "order_delivered",
        title: "Buyer confirmed delivery",
        message: "The buyer marked this order as delivered.",
        resourceType: "order",
        resourceId: orderId,
        context: "sale",
      });
    }
    return res.status(200).json({
      success: true,
      data: { id: orderId.toString(), status: "delivered" },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getUserReviewsHandler(req, res, next) {
  try {
    const reviews = await listUserReviews(req.userAccount._id);
    return res.status(200).json({ success: true, data: { reviews, total: reviews.length } });
  } catch (error) {
    return next(error);
  }
}

export async function createUserReviewHandler(req, res, next) {
  try {
    const orderId = parseId(req.params.orderId);
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Invalid order id." });
    }

    const rating = req.body?.rating;
    const comment = typeof req.body?.comment === "string" ? req.body.comment.trim() : "";
    const errors = {};
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      errors.rating = "Rating must be a whole number from 1 to 5.";
    }
    if (comment.length > 1000) {
      errors.comment = "Review comment must be 1000 characters or fewer.";
    }
    if (Object.keys(errors).length) {
      return res.status(400).json({
        success: false,
        message: Object.values(errors)[0],
        errors,
      });
    }

    const result = await createUserReview(req.userAccount._id, orderId, { rating, comment });
    if (!result.ok && result.reason === "order_not_reviewable") {
      return res.status(409).json({
        success: false,
        message: "Only delivered orders can be reviewed.",
      });
    }
    if (!result.ok) {
      return res.status(409).json({
        success: false,
        message: "A review has already been submitted for this order.",
      });
    }
    return res.status(201).json({ success: true, data: { review: result.review } });
  } catch (error) {
    return next(error);
  }
}
