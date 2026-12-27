import { ObjectId } from "mongodb";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  findOrderById,
  listOrders,
  refundOrder as refundOrderRecord,
} from "../../models/admin/orders.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseId(value) {
  const id = typeof value === "string" ? value : "";
  return OBJECT_ID_PATTERN.test(id) ? new ObjectId(id) : null;
}

// Parses a YYYY-MM-DD string into a UTC date boundary, or null when invalid.
function parseDateBoundary(value, endOfDay) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    return null;
  }

  const suffix = endOfDay ? "T23:59:59.999Z" : "T00:00:00.000Z";
  const date = new Date(`${value}${suffix}`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return date;
}

// Handles GET /api/admin/orders?search=&status=&paymentStatus=&from=&to=
export async function getOrders(req, res, next) {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : "";
    const status =
      typeof req.query.status === "string" ? req.query.status.trim() : "";
    const paymentStatus =
      typeof req.query.paymentStatus === "string"
        ? req.query.paymentStatus.trim()
        : "";
    const fromInput =
      typeof req.query.from === "string" ? req.query.from.trim() : "";
    const toInput =
      typeof req.query.to === "string" ? req.query.to.trim() : "";

    if (status && !ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status filter.",
      });
    }

    if (paymentStatus && !PAYMENT_STATUSES.includes(paymentStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status filter.",
      });
    }

    const from = fromInput ? parseDateBoundary(fromInput, false) : null;
    if (fromInput && !from) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid from date." });
    }

    const to = toInput ? parseDateBoundary(toInput, true) : null;
    if (toInput && !to) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid to date." });
    }

    if (from && to && from > to) {
      return res.status(400).json({
        success: false,
        message: "The from date must be on or before the to date.",
      });
    }

    const orders = await listOrders({
      search,
      status,
      paymentStatus,
      from,
      to,
    });

    return res.status(200).json({
      success: true,
      data: { orders, total: orders.length },
    });
  } catch (error) {
    return next(error);
  }
}

// Handles GET /api/admin/orders/:id
export async function getOrderDetails(req, res, next) {
  try {
    const orderId = parseId(req.params.id);
    if (!orderId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid order id." });
    }

    const order = await findOrderById(orderId);
    if (!order) {
      return res
        .status(404)
        .json({ success: false, message: "Order not found." });
    }

    return res.status(200).json({ success: true, data: { order } });
  } catch (error) {
    return next(error);
  }
}

// Handles PATCH /api/admin/orders/:id/refund
export async function refundOrder(req, res, next) {
  try {
    const orderId = parseId(req.params.id);
    if (!orderId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid order id." });
    }

    const result = await refundOrderRecord(orderId);
    if (!result.ok && result.reason === "not_found") {
      return res
        .status(404)
        .json({ success: false, message: "Order not found." });
    }
    if (!result.ok) {
      return res.status(409).json({
        success: false,
        message: "Only paid orders can be refunded.",
      });
    }

    return res.status(200).json({
      success: true,
      data: { id: orderId, status: "refunded", paymentStatus: "refunded" },
    });
  } catch (error) {
    return next(error);
  }
}
