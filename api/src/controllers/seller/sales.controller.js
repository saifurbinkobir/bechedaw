import { ObjectId } from "mongodb";
import { createNotification } from "../../models/user/notifications.model.js";
import {
  findSellerOrder,
  listSellerPurchases,
  listSellerSales,
  markSellerPurchaseDelivered,
  updateSellerSaleStatus,
} from "../../models/seller/sales.model.js";
import { createSellerPurchaseReview } from "../../models/seller/reviews.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function parseId(value) {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value)
    ? new ObjectId(value)
    : null;
}

export async function getSellerSales(req, res, next) {
  try {
    const orders = await listSellerSales(req.seller._id);
    return res.status(200).json({
      success: true,
      data: { orders, total: orders.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSellerSale(req, res, next) {
  try {
    const orderId = parseId(req.params.orderId);
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Invalid order id." });
    }

    const order = await findSellerOrder(req.seller._id, orderId, "seller");
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    return res.status(200).json({ success: true, data: { order } });
  } catch (error) {
    return next(error);
  }
}

export async function updateSellerSaleStatusHandler(req, res, next) {
  try {
    const orderId = parseId(req.params.orderId);
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Invalid order id." });
    }

    const status = req.body?.status;
    if (status !== "shipped" && status !== "delivered") {
      return res.status(400).json({
        success: false,
        message: "status must be shipped or delivered.",
      });
    }

    const result = await updateSellerSaleStatus(req.seller._id, orderId, status);
    if (!result.ok && result.reason === "not_found") {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    if (!result.ok) {
      return res.status(409).json({
        success: false,
        message:
          status === "shipped"
            ? "Only paid, confirmed orders can be marked as shipped."
            : "Only shipped orders can be marked as delivered.",
      });
    }

    if (result.buyerId) {
      await createNotification({
        recipientId: result.buyerId,
        type: status === "shipped" ? "order_shipped" : "order_delivered",
        title: status === "shipped" ? "Your order has shipped" : "Your order was marked delivered",
        message: status === "shipped"
          ? "The seller marked your order as shipped."
          : "The seller marked your order as delivered.",
        resourceType: "order",
        resourceId: orderId,
        context: "purchase",
      });
    }

    return res.status(200).json({
      success: true,
      data: { id: orderId.toString(), status },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSellerPurchases(req, res, next) {
  try {
    const orders = await listSellerPurchases(req.seller._id);
    return res.status(200).json({
      success: true,
      data: { orders, total: orders.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSellerPurchase(req, res, next) {
  try {
    const orderId = parseId(req.params.orderId);
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Invalid order id." });
    }

    const order = await findSellerOrder(req.seller._id, orderId, "buyer");
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    return res.status(200).json({ success: true, data: { order } });
  } catch (error) {
    return next(error);
  }
}

export async function markSellerPurchaseDeliveredHandler(req, res, next) {
  try {
    const orderId = parseId(req.params.orderId);
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Invalid order id." });
    }

    const result = await markSellerPurchaseDelivered(req.seller._id, orderId);
    if (!result.ok && result.reason === "not_found") {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    if (!result.ok) {
      return res.status(409).json({
        success: false,
        message: "Only shipped purchases can be marked as delivered.",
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

export async function createSellerPurchaseReviewHandler(req, res, next) {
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

    const result = await createSellerPurchaseReview(req.seller._id, orderId, {
      rating,
      comment,
    });
    if (!result.ok && result.reason === "order_not_reviewable") {
      return res.status(409).json({
        success: false,
        message: "Only delivered purchases can be reviewed.",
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
