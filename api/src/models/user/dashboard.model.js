import { getDB } from "../../config/db.js";

let uniqueReviewIndexPromise;

async function ensureUniqueReviewIndex() {
  if (!uniqueReviewIndexPromise) {
    uniqueReviewIndexPromise = getDB()
      .collection("reviews")
      .createIndex({ orderId: 1 }, { unique: true, name: "unique_review_order" })
      .catch((error) => {
        uniqueReviewIndexPromise = undefined;
        throw error;
      });
  }
  return uniqueReviewIndexPromise;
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
        listingDescription: { $ifNull: [{ $arrayElemAt: ["$listing.description", 0] }, ""] },
        listingImages: { $ifNull: [{ $arrayElemAt: ["$listing.images", 0] }, []] },
        listingPrice: { $ifNull: [{ $arrayElemAt: ["$listing.price", 0] }, "$amount"] },
        listingCondition: { $ifNull: [{ $arrayElemAt: ["$listing.condition", 0] }, null] },
        listingLocation: { $ifNull: [{ $arrayElemAt: ["$listing.location", 0] }, null] },
        sellerId: 1,
        sellerName: { $ifNull: [{ $arrayElemAt: ["$seller.name", 0] }, "Seller unavailable"] },
        sellerEmail: { $ifNull: [{ $arrayElemAt: ["$seller.email", 0] }, ""] },
        sellerPhone: { $ifNull: [{ $arrayElemAt: ["$seller.phone", 0] }, null] },
        amount: { $ifNull: ["$amount", 0] },
        status: { $ifNull: ["$status", "pending"] },
        paymentStatus: { $ifNull: ["$paymentStatus", "unpaid"] },
        shippingAddress: { $ifNull: ["$shippingAddress", ""] },
        createdAt: 1,
        updatedAt: 1,
      },
    },
  ];
}

function toOrder(order) {
  return {
    id: order._id.toString(),
    listing: {
      id: order.listingId?.toString() ?? null,
      title: order.listingTitle,
      description: order.listingDescription,
      images: order.listingImages,
      price: order.listingPrice,
      condition: order.listingCondition,
      location: order.listingLocation,
    },
    seller: {
      id: order.sellerId?.toString() ?? null,
      name: order.sellerName,
      email: order.sellerEmail,
      phone: order.sellerPhone,
    },
    amount: order.amount,
    status: order.status,
    paymentStatus: order.paymentStatus,
    shippingAddress: order.shippingAddress,
    createdAt: order.createdAt ?? null,
    updatedAt: order.updatedAt ?? null,
  };
}

export async function listUserOrders(userId, { limit } = {}) {
  const pipeline = orderPipeline({ buyerId: userId });
  if (Number.isInteger(limit) && limit > 0) pipeline.push({ $limit: limit });
  const orders = await getDB().collection("orders").aggregate(pipeline).toArray();
  return orders.map(toOrder);
}

export async function findUserOrder(userId, orderId) {
  const [order] = await getDB()
    .collection("orders")
    .aggregate(orderPipeline({ _id: orderId, buyerId: userId }))
    .limit(1)
    .toArray();
  return order ? toOrder(order) : null;
}

export async function markUserOrderDelivered(userId, orderId) {
  const db = getDB();
  const order = await db.collection("orders").findOne(
    { _id: orderId, buyerId: userId, status: "shipped" },
    { projection: { sellerId: 1 } }
  );
  const result = await db.collection("orders").updateOne(
    { _id: orderId, buyerId: userId, status: "shipped" },
    { $set: { status: "delivered", updatedAt: new Date() } }
  );
  if (result.modifiedCount === 1) return { ok: true, sellerId: order?.sellerId ?? null };

  const exists = await db.collection("orders").findOne(
    { _id: orderId, buyerId: userId },
    { projection: { status: 1 } }
  );
  return exists
    ? { ok: false, reason: "invalid_transition" }
    : { ok: false, reason: "not_found" };
}

export async function listUserReviews(userId, { limit } = {}) {
  const pipeline = [
    { $match: { reviewerId: userId } },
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
        localField: "sellerId",
        foreignField: "_id",
        as: "seller",
      },
    },
    {
      $project: {
        _id: 1,
        orderId: 1,
        listingId: 1,
        listingTitle: { $ifNull: [{ $arrayElemAt: ["$listing.title", 0] }, "Listing unavailable"] },
        sellerName: { $ifNull: [{ $arrayElemAt: ["$seller.name", 0] }, "Seller unavailable"] },
        rating: 1,
        comment: { $ifNull: ["$comment", ""] },
        createdAt: 1,
      },
    },
  ];
  if (Number.isInteger(limit) && limit > 0) pipeline.push({ $limit: limit });

  const reviews = await getDB().collection("reviews").aggregate(pipeline).toArray();
  return reviews.map((review) => ({
    id: review._id.toString(),
    orderId: review.orderId?.toString() ?? null,
    listingId: review.listingId?.toString() ?? null,
    listingTitle: review.listingTitle,
    sellerName: review.sellerName,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt ?? null,
  }));
}

export async function createUserReview(userId, orderId, { rating, comment }) {
  const db = getDB();
  const order = await db.collection("orders").findOne(
    { _id: orderId, buyerId: userId, status: "delivered" },
    { projection: { sellerId: 1, listingId: 1 } }
  );
  if (!order) return { ok: false, reason: "order_not_reviewable" };

  await ensureUniqueReviewIndex();
  try {
    const result = await db.collection("reviews").insertOne({
      orderId,
      reviewerId: userId,
      sellerId: order.sellerId,
      listingId: order.listingId,
      rating,
      comment,
      createdAt: new Date(),
    });
    return {
      ok: true,
      review: {
        id: result.insertedId.toString(),
        orderId: orderId.toString(),
        listingId: order.listingId?.toString() ?? null,
        rating,
        comment,
      },
    };
  } catch (error) {
    if (error?.code === 11000) return { ok: false, reason: "duplicate" };
    throw error;
  }
}

export async function getUserOverview(userId) {
  const db = getDB();
  const [orderStats, userStats, recentOrders, recentReviews] = await Promise.all([
    db.collection("orders").aggregate([
      { $match: { buyerId: userId } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalAmountSpent: {
            $sum: {
              $cond: [
                { $eq: ["$paymentStatus", "paid"] },
                { $ifNull: ["$amount", 0] },
                0,
              ],
            },
          },
        },
      },
      { $project: { _id: 0, totalOrders: 1, totalAmountSpent: 1 } },
    ]).toArray(),
    db.collection("user").aggregate([
      { $match: { _id: userId } },
      {
        $project: {
          _id: 0,
          wishlistCount: {
            $size: { $ifNull: ["$wishlist", []] },
          },
        },
      },
    ]).toArray(),
    listUserOrders(userId, { limit: 5 }),
    listUserReviews(userId, { limit: 5 }),
  ]);
  const stats = orderStats[0] ?? { totalOrders: 0, totalAmountSpent: 0 };
  return {
    totalOrders: stats.totalOrders,
    totalAmountSpent: Math.round(stats.totalAmountSpent * 100) / 100,
    wishlistCount: userStats[0]?.wishlistCount ?? 0,
    recentOrders,
    recentReviews,
  };
}
