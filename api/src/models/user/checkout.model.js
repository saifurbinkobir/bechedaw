import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

let checkoutIndexesPromise;

async function ensureCheckoutIndexes() {
  if (!checkoutIndexesPromise) {
    const payments = getDB().collection("payments");
    checkoutIndexesPromise = Promise.all([
      payments.createIndex(
        { orderId: 1 },
        { unique: true, name: "payments_order_unique" }
      ),
      payments.createIndex(
        { transactionId: 1 },
        {
          unique: true,
          partialFilterExpression: { transactionId: { $type: "string" } },
          name: "payments_transaction_unique",
        }
      ),
      payments.createIndex(
        { stripeSessionId: 1 },
        {
          unique: true,
          partialFilterExpression: { stripeSessionId: { $type: "string" } },
          name: "payments_stripe_session_unique",
        }
      ),
    ]).catch((error) => {
      checkoutIndexesPromise = undefined;
      throw error;
    });
  }

  return checkoutIndexesPromise;
}

export async function findPurchasableListing(listingId) {
  const db = getDB();
  const listing = await db.collection("listings").findOne(
    {
      _id: listingId,
      status: { $in: ["approved", "active"] },
      isDeleted: { $ne: true },
    },
    {
      projection: {
        title: 1,
        price: 1,
        sellerId: 1,
        status: 1,
      },
    }
  );

  if (!listing || !(listing.sellerId instanceof ObjectId)) return null;

  const seller = await db.collection("user").findOne(
    {
      _id: listing.sellerId,
      role: "seller",
      sellerStatus: "approved",
      isBanned: { $ne: true },
    },
    { projection: { _id: 1 } }
  );

  if (!seller) return null;
  return listing;
}

export async function createPendingCheckout({
  buyer,
  listing,
  shippingAddress,
}) {
  await ensureCheckoutIndexes();

  const db = getDB();
  const orderId = new ObjectId();
  const paymentId = new ObjectId();
  const now = new Date();
  const order = {
    _id: orderId,
    buyerId: buyer._id,
    sellerId: listing.sellerId,
    listingId: listing._id,
    amount: listing.price,
    status: "pending",
    paymentStatus: "unpaid",
    shippingAddress,
    createdAt: now,
    updatedAt: now,
  };
  const payment = {
    _id: paymentId,
    orderId,
    amount: listing.price,
    method: "stripe",
    status: "pending",
    createdAt: now,
  };

  await db.collection("orders").insertOne(order);
  try {
    await db.collection("payments").insertOne(payment);
  } catch (error) {
    await db.collection("orders").deleteOne({
      _id: orderId,
      status: "pending",
      paymentStatus: "unpaid",
    });
    throw error;
  }

  return { orderId, paymentId };
}

export async function attachStripeSession({ paymentId, orderId, session }) {
  const result = await getDB().collection("payments").updateOne(
    { _id: paymentId, orderId, status: "pending" },
    {
      $set: {
        transactionId: session.id,
        stripeSessionId: session.id,
        gatewayResponse: { checkoutSessionId: session.id },
      },
    }
  );

  return result.modifiedCount === 1;
}

export async function failCheckoutSetup({ orderId, paymentId }) {
  const db = getDB();
  const now = new Date();
  await Promise.all([
    db.collection("payments").updateOne(
      { _id: paymentId, orderId, status: "pending" },
      { $set: { status: "failed", updatedAt: now } }
    ),
    db.collection("orders").updateOne(
      { _id: orderId, status: "pending", paymentStatus: "unpaid" },
      {
        $set: {
          status: "cancelled",
          paymentStatus: "failed",
          updatedAt: now,
        },
      }
    ),
  ]);
}

export async function findCheckoutPayment(sessionId) {
  const db = getDB();
  const payment = await db.collection("payments").findOne({
    stripeSessionId: sessionId,
    method: "stripe",
  });
  if (!payment) return null;

  const order = await db.collection("orders").findOne(
    { _id: payment.orderId },
    { projection: { _id: 0, buyerId: 1, sellerId: 1, listingId: 1 } }
  );
  if (!order) return null;

  return { ...payment, ...order };
}

export async function findCheckoutPaymentByOrder(orderId) {
  const payment = await getDB().collection("payments").findOne({
    orderId,
    method: "stripe",
  });
  if (!payment || typeof payment.stripeSessionId !== "string") return null;
  return findCheckoutPayment(payment.stripeSessionId);
}

export async function findCheckoutPaymentForBuyerOrder(buyerId, orderId) {
  const db = getDB();
  const order = await db.collection("orders").findOne(
    { _id: orderId, buyerId },
    { projection: { _id: 1, status: 1, paymentStatus: 1 } }
  );
  if (!order) return null;

  const payment = await db.collection("payments").findOne(
    { orderId, method: "stripe" },
    {
      projection: {
        _id: 1,
        orderId: 1,
        amount: 1,
        status: 1,
        stripeSessionId: 1,
      },
    }
  );
  if (!payment) return null;

  return { order, payment };
}

export async function findCheckoutRetryContext(buyerId, orderId) {
  const db = getDB();
  const order = await db.collection("orders").findOne(
    { _id: orderId, buyerId },
    {
      projection: {
        buyerId: 1,
        sellerId: 1,
        listingId: 1,
        amount: 1,
        status: 1,
        paymentStatus: 1,
      },
    }
  );
  if (!order) return null;

  if (order.paymentStatus === "paid") {
    return { alreadyPaid: true, order };
  }
  if (order.status !== "pending" || order.paymentStatus !== "unpaid") {
    return { retryable: false, order };
  }

  const [payment, listing] = await Promise.all([
    db.collection("payments").findOne({
      orderId,
      method: "stripe",
      status: "pending",
    }),
    findPurchasableListing(order.listingId),
  ]);

  if (!payment || !listing) return { retryable: false, order };

  return { retryable: true, order, payment, listing };
}

export async function confirmCheckoutPayment({ payment, session }) {
  const db = getDB();
  const now = new Date();
  const intentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;

  const paymentUpdate = await db.collection("payments").updateOne(
    {
      _id: payment._id,
      orderId: payment.orderId,
      stripeSessionId: session.id,
      status: { $in: ["pending", "paid"] },
    },
    {
      $set: {
        status: "paid",
        transactionId: intentId || session.id,
        gatewayResponse: {
          checkoutSessionId: session.id,
          paymentIntentId: intentId || null,
          paymentStatus: session.payment_status,
        },
        paidAt: now,
        updatedAt: now,
      },
    }
  );

  if (paymentUpdate.matchedCount !== 1) {
    return { ok: false, reason: "payment_not_found" };
  }

  const orderUpdate = await db.collection("orders").updateOne(
    {
      _id: payment.orderId,
      status: "pending",
      paymentStatus: "unpaid",
    },
    {
      $set: {
        status: "confirmed",
        paymentStatus: "paid",
        updatedAt: now,
      },
    }
  );

  if (orderUpdate.modifiedCount === 1) {
    await db.collection("listings").updateOne(
      {
        _id: payment.listingId,
        status: { $in: ["approved", "active"] },
        isDeleted: { $ne: true },
      },
      { $set: { status: "sold", updatedAt: now } }
    );
    return { ok: true, newlyConfirmed: true };
  }

  const existingOrder = await db.collection("orders").findOne(
    {
      _id: payment.orderId,
      status: "confirmed",
      paymentStatus: "paid",
    },
    { projection: { _id: 1 } }
  );

  return existingOrder
    ? { ok: true, newlyConfirmed: false }
    : { ok: false, reason: "order_not_pending" };
}
