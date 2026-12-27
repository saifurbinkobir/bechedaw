import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const MAX_SEARCH_LENGTH = 100;
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export const TRANSACTION_STATUSES = ["pending", "paid", "failed", "refunded"];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Payment transactions joined with their order, buyer, and seller.
// `search` matches the transaction id or a full order id.
export async function listTransactions({ search, status } = {}) {
  const match = {};

  if (TRANSACTION_STATUSES.includes(status)) {
    match.status = status;
  }

  const term =
    typeof search === "string" ? search.trim().slice(0, MAX_SEARCH_LENGTH) : "";

  if (term) {
    const pattern = new RegExp(escapeRegex(term), "i");
    const conditions = [{ transactionId: pattern }];

    if (OBJECT_ID_PATTERN.test(term)) {
      conditions.push({ orderId: new ObjectId(term) });
    }

    match.$or = conditions;
  }

  const pipeline = [{ $match: match }];

  pipeline.push(
    {
      $lookup: {
        from: "orders",
        localField: "orderId",
        foreignField: "_id",
        as: "order",
      },
    },
    {
      $lookup: {
        from: "user",
        localField: "order.buyerId",
        foreignField: "_id",
        as: "buyers",
      },
    },
    {
      $lookup: {
        from: "user",
        localField: "order.sellerId",
        foreignField: "_id",
        as: "sellers",
      },
    },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $project: {
        _id: 0,
        id: { $toString: "$_id" },
        transactionId: { $ifNull: ["$transactionId", ""] },
        orderId: {
          $convert: {
            input: { $arrayElemAt: ["$order._id", 0] },
            to: "string",
            onError: null,
            onNull: null,
          },
        },
        buyerName: { $ifNull: [{ $arrayElemAt: ["$buyers.name", 0] }, null] },
        buyerEmail: {
          $ifNull: [{ $arrayElemAt: ["$buyers.email", 0] }, null],
        },
        sellerName: {
          $ifNull: [{ $arrayElemAt: ["$sellers.name", 0] }, null],
        },
        sellerEmail: {
          $ifNull: [{ $arrayElemAt: ["$sellers.email", 0] }, null],
        },
        amount: { $ifNull: ["$amount", 0] },
        method: { $ifNull: ["$method", null] },
        status: { $ifNull: ["$status", "pending"] },
        createdAt: 1,
      },
    }
  );

  return getDB().collection("payments").aggregate(pipeline).toArray();
}

// Platform-wide totals across all payment records.
export async function getTransactionSummary() {
  const [summary] = await getDB()
    .collection("payments")
    .aggregate([
      {
        $group: {
          _id: null,
          totalTransactions: { $sum: 1 },
          totalPaid: {
            $sum: {
              $cond: [
                { $eq: ["$status", "paid"] },
                { $ifNull: ["$amount", 0] },
                0,
              ],
            },
          },
          totalRefunded: {
            $sum: {
              $cond: [
                { $eq: ["$status", "refunded"] },
                { $ifNull: ["$amount", 0] },
                0,
              ],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalTransactions: 1,
          totalPaid: { $round: ["$totalPaid", 2] },
          totalRefunded: { $round: ["$totalRefunded", 2] },
        },
      },
    ])
    .toArray();

  return (
    summary || { totalTransactions: 0, totalPaid: 0, totalRefunded: 0 }
  );
}
