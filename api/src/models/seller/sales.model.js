import { getDB } from "../../config/db.js";

function toOrder(order) {
  return {
    id: order._id.toString(),
    listingId: order.listingId?.toString() ?? null,
    listingTitle: order.listingTitle ?? "Listing unavailable",
    buyer: {
      id: order.buyerId?.toString() ?? null,
      name: order.buyerName ?? "Buyer unavailable",
      email: order.buyerEmail ?? "",
      phone: order.buyerPhone ?? null,
    },
    seller: {
      id: order.sellerId?.toString() ?? null,
      name: order.sellerName ?? "Seller unavailable",
      email: order.sellerEmail ?? "",
    },
    amount: order.amount ?? 0,
    status: order.status ?? "pending",
    paymentStatus: order.paymentStatus ?? "unpaid",
    shippingAddress: order.shippingAddress ?? "",
    createdAt: order.createdAt ?? null,
    updatedAt: order.updatedAt ?? null,
  };
}

function orderPipeline(match) {
  return [
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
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
        _id: 1,
        listingId: 1,
        listingTitle: {
          $ifNull: [
            { $arrayElemAt: ["$listing.title", 0] },
            { $ifNull: ["$listingTitleSnapshot", "Listing unavailable"] },
          ],
        },
        buyerId: 1,
        buyerName: { $ifNull: [{ $arrayElemAt: ["$buyer.name", 0] }, ""] },
        buyerEmail: { $ifNull: [{ $arrayElemAt: ["$buyer.email", 0] }, ""] },
        buyerPhone: { $ifNull: [{ $arrayElemAt: ["$buyer.phone", 0] }, null] },
        sellerId: 1,
        sellerName: { $ifNull: [{ $arrayElemAt: ["$seller.name", 0] }, ""] },
        sellerEmail: { $ifNull: [{ $arrayElemAt: ["$seller.email", 0] }, ""] },
        amount: 1,
        status: 1,
        paymentStatus: 1,
        shippingAddress: 1,
        createdAt: 1,
        updatedAt: 1,
      },
    },
  ];
}

export async function listSellerSales(sellerId, { limit } = {}) {
  const pipeline = orderPipeline({ sellerId });
  if (Number.isInteger(limit) && limit > 0) pipeline.push({ $limit: limit });
  return (await getDB().collection("orders").aggregate(pipeline).toArray()).map(toOrder);
}

export async function listSellerPurchases(sellerId) {
  return (await getDB()
    .collection("orders")
    .aggregate(orderPipeline({ buyerId: sellerId }))
    .toArray()).map(toOrder);
}

export async function findSellerOrder(sellerId, orderId, role) {
  const field = role === "buyer" ? "buyerId" : "sellerId";
  const [order] = await getDB()
    .collection("orders")
    .aggregate(orderPipeline({ _id: orderId, [field]: sellerId }))
    .limit(1)
    .toArray();
  return order ? toOrder(order) : null;
}

export async function updateSellerSaleStatus(sellerId, orderId, status) {
  const db = getDB();
  const order = await db.collection("orders").findOne({ _id: orderId, sellerId });
  if (!order) return { ok: false, reason: "not_found" };

  const canShip =
    status === "shipped" &&
    order.status === "confirmed" &&
    order.paymentStatus === "paid";
  const canDeliver = status === "delivered" && order.status === "shipped";
  if (!canShip && !canDeliver) return { ok: false, reason: "invalid_transition" };

  const result = await db.collection("orders").updateOne(
    { _id: orderId, sellerId, status: order.status },
    { $set: { status, updatedAt: new Date() } }
  );
  return result.modifiedCount === 1
    ? { ok: true, buyerId: order.buyerId }
    : { ok: false, reason: "invalid_transition" };
}

export async function markSellerPurchaseDelivered(sellerId, orderId) {
  const db = getDB();
  const order = await db.collection("orders").findOne(
    { _id: orderId, buyerId: sellerId, status: "shipped" },
    { projection: { sellerId: 1 } }
  );
  const result = await db.collection("orders").updateOne(
    { _id: orderId, buyerId: sellerId, status: "shipped" },
    { $set: { status: "delivered", updatedAt: new Date() } }
  );
  if (result.modifiedCount === 1) return { ok: true, sellerId: order?.sellerId ?? null };

  const exists = await getDB().collection("orders").findOne(
    { _id: orderId, buyerId: sellerId },
    { projection: { status: 1 } }
  );
  return exists
    ? { ok: false, reason: "invalid_transition" }
    : { ok: false, reason: "not_found" };
}
