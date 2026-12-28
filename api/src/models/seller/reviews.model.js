import { getDB } from "../../config/db.js";

let uniqueOrderIndexPromise;

async function ensureUniqueOrderIndex() {
  if (!uniqueOrderIndexPromise) {
    uniqueOrderIndexPromise = getDB()
      .collection("reviews")
      .createIndex({ orderId: 1 }, { unique: true, name: "unique_review_order" })
      .catch((error) => {
        uniqueOrderIndexPromise = undefined;
        throw error;
      });
  }
  return uniqueOrderIndexPromise;
}

export async function createSellerPurchaseReview(sellerId, orderId, values) {
  const db = getDB();
  const order = await db.collection("orders").findOne(
    { _id: orderId, buyerId: sellerId, status: "delivered" },
    { projection: { sellerId: 1, listingId: 1 } }
  );
  if (!order) return { ok: false, reason: "order_not_reviewable" };

  await ensureUniqueOrderIndex();

  const review = {
    orderId,
    reviewerId: sellerId,
    sellerId: order.sellerId,
    listingId: order.listingId,
    rating: values.rating,
    comment: values.comment,
    createdAt: new Date(),
  };

  try {
    const result = await db.collection("reviews").insertOne(review);
    return {
      ok: true,
      review: {
        id: result.insertedId.toString(),
        orderId: orderId.toString(),
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
      },
    };
  } catch (error) {
    if (error?.code === 11000) return { ok: false, reason: "duplicate" };
    throw error;
  }
}
