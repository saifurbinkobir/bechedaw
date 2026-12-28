import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const MAX_SEARCH_LENGTH = 100;
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
];

export const PAYMENT_STATUSES = ["unpaid", "paid", "failed", "refunded"];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Lists orders with buyer and seller info. `search` matches a full order id
// or the buyer/seller name or email. `from` and `to` are Date boundaries.
export async function listOrders({
  search,
  status,
  paymentStatus,
  from,
  to,
} = {}) {
  const match = {};

  if (ORDER_STATUSES.includes(status)) {
    match.status = status;
  }

  if (PAYMENT_STATUSES.includes(paymentStatus)) {
    match.paymentStatus = paymentStatus;
  }

  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = from;
    if (to) match.createdAt.$lte = to;
  }

  const term =
    typeof search === "string" ? search.trim().slice(0, MAX_SEARCH_LENGTH) : "";

  if (term) {
    const pattern = new RegExp(escapeRegex(term), "i");
    const conditions = [
      { "buyer.name": pattern },
      { "buyer.email": pattern },
      { "seller.name": pattern },
      { "seller.email": pattern },
    ];

    if (OBJECT_ID_PATTERN.test(term)) {
      conditions.push({ _id: new ObjectId(term) });
    }

    match.$or = conditions;
  }

  const pipeline = [
    {
      $lookup: {
        from: "listings",
        localField: "listingId",
        foreignField: "_id",
        as: "listing",
      },
    },
    {
      $lookup: {
        from: "user",
        localField: "buyerId",
        foreignField: "_id",
        as: "buyer",
      },
    },
    {
      $lookup: {
        from: "user",
        localField: "sellerId",
        foreignField: "_id",
        as: "seller",
      },
    },
  ];

  if (Object.keys(match).length > 0) {
    pipeline.push({ $match: match });
  }

  pipeline.push(
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $project: {
        _id: 0,
        id: { $toString: "$_id" },
        listingTitle: {
          $ifNull: [{ $arrayElemAt: ["$listing.title", 0] }, null],
        },
        buyerName: { $ifNull: [{ $arrayElemAt: ["$buyer.name", 0] }, null] },
        buyerEmail: { $ifNull: [{ $arrayElemAt: ["$buyer.email", 0] }, null] },
        sellerName: { $ifNull: [{ $arrayElemAt: ["$seller.name", 0] }, null] },
        sellerEmail: {
          $ifNull: [{ $arrayElemAt: ["$seller.email", 0] }, null],
        },
        amount: { $ifNull: ["$amount", 0] },
        status: { $ifNull: ["$status", "pending"] },
        paymentStatus: { $ifNull: ["$paymentStatus", "unpaid"] },
        createdAt: 1,
        updatedAt: 1,
      },
    }
  );

  return getDB().collection("orders").aggregate(pipeline).toArray();
}

// Full details for one order, including buyer, seller, and latest payment.
export async function findOrderById(orderId) {
  const db = getDB();
  const [order] = await db
    .collection("orders")
    .aggregate([
      { $match: { _id: orderId } },
      {
        $lookup: {
          from: "listings",
          localField: "listingId",
          foreignField: "_id",
          as: "listing",
        },
      },
      {
        $lookup: {
          from: "user",
          localField: "buyerId",
          foreignField: "_id",
          as: "buyer",
        },
      },
      {
        $lookup: {
          from: "user",
          localField: "sellerId",
          foreignField: "_id",
          as: "seller",
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: "$_id" },
          listingTitle: {
            $ifNull: [{ $arrayElemAt: ["$listing.title", 0] }, null],
          },
          amount: { $ifNull: ["$amount", 0] },
          status: { $ifNull: ["$status", "pending"] },
          paymentStatus: { $ifNull: ["$paymentStatus", "unpaid"] },
          shippingAddress: { $ifNull: ["$shippingAddress", ""] },
          buyerName: { $ifNull: [{ $arrayElemAt: ["$buyer.name", 0] }, null] },
          buyerEmail: {
            $ifNull: [{ $arrayElemAt: ["$buyer.email", 0] }, null],
          },
          buyerPhone: {
            $ifNull: [{ $arrayElemAt: ["$buyer.phone", 0] }, null],
          },
          sellerName: {
            $ifNull: [{ $arrayElemAt: ["$seller.name", 0] }, null],
          },
          sellerEmail: {
            $ifNull: [{ $arrayElemAt: ["$seller.email", 0] }, null],
          },
          sellerPhone: {
            $ifNull: [{ $arrayElemAt: ["$seller.phone", 0] }, null],
          },
          createdAt: 1,
          updatedAt: 1,
        },
      },
    ])
    .toArray();

  if (!order) {
    return null;
  }

  const payment = await db.collection("payments").findOne(
    { orderId },
    {
      sort: { createdAt: -1, _id: -1 },
      projection: {
        _id: 0,
        transactionId: 1,
        amount: 1,
        method: 1,
        status: 1,
        createdAt: 1,
      },
    }
  );

  return {
    ...order,
    payment: payment
      ? {
          transactionId: payment.transactionId ?? "",
          amount: payment.amount ?? 0,
          method: payment.method ?? null,
          status: payment.status ?? "pending",
          createdAt: payment.createdAt ?? null,
        }
      : null,
  };
}

// Loads the paid order and its latest payment for a Stripe refund request.
export async function getRefundContext(orderId) {
  const db = getDB();
  const order = await db
    .collection("orders")
    .findOne(
      { _id: orderId },
      { projection: { paymentStatus: 1, status: 1 } }
    );

  if (!order) {
    return { ok: false, reason: "not_found" };
  }

  if (order.paymentStatus !== "paid" && order.paymentStatus !== "refunded") {
    return { ok: false, reason: "not_paid" };
  }

  const payment = await db.collection("payments").findOne(
    { orderId, status: { $in: ["paid", "refunded"] } },
    {
      sort: { createdAt: -1, _id: -1 },
      projection: {
        _id: 1,
        status: 1,
        stripeSessionId: 1,
        gatewayResponse: 1,
      },
    }
  );

  if (!payment) {
    return { ok: false, reason: "payment_not_found" };
  }

  return {
    ok: true,
    alreadyRefunded: order.paymentStatus === "refunded" && payment.status === "refunded",
    order,
    payment,
  };
}

// Saves Stripe's confirmed refund result locally after the gateway succeeds.
export async function markOrderRefunded(orderId, paymentId, refund) {
  const db = getDB();
  const now = new Date();
  const orderUpdate = await db.collection("orders").updateOne(
    { _id: orderId, paymentStatus: "paid" },
    {
      $set: {
        status: "refunded",
        paymentStatus: "refunded",
        updatedAt: now,
      },
    }
  );

  if (orderUpdate.matchedCount !== 1) {
    const current = await db.collection("orders").findOne(
      { _id: orderId },
      { projection: { paymentStatus: 1 } }
    );
    if (current?.paymentStatus !== "refunded") return { ok: false };
  }

  await db.collection("payments").updateOne(
    { _id: paymentId, orderId },
    {
      $set: {
        status: "refunded",
        "gatewayResponse.refundId": refund.id,
        "gatewayResponse.refundStatus": refund.status,
        refundedAt: now,
        updatedAt: now,
      },
    }
  );

  return { ok: true };
}
