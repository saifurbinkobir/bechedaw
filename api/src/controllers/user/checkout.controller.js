import { ObjectId } from "mongodb";
import { createNotification } from "../../models/user/notifications.model.js";
import {
  attachStripeSession,
  confirmCheckoutPayment,
  createPendingCheckout,
  failCheckoutSetup,
  findCheckoutPayment,
  findCheckoutPaymentByOrder,
  findCheckoutPaymentForBuyerOrder,
  findCheckoutRetryContext,
  findPurchasableListing,
} from "../../models/user/checkout.model.js";
import {
  createStripeCheckoutSession,
  retrieveStripeCheckoutSession,
} from "../../services/stripe-checkout.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const STRIPE_SESSION_PATTERN = /^cs_(?:test|live)_[A-Za-z0-9]+$/;
const MAX_SHIPPING_ADDRESS_LENGTH = 500;

function getApiBaseUrl() {
  const configuredUrl = process.env.API_URL?.trim();
  if (configuredUrl) return configuredUrl.replace(/\/+$/, "");

  return `http://localhost:${process.env.PORT || 5000}`;
}

function getClientBaseUrl() {
  const configuredOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return (configuredOrigins[0] || "http://localhost:3000").replace(/\/+$/, "");
}

function getPaymentSuccessUrl(orderId) {
  return `${getClientBaseUrl()}/payment/success?orderId=${encodeURIComponent(orderId)}`;
}

function getPaymentCancelledUrl({ orderId, listingId, reason = "cancelled" }) {
  const query = new URLSearchParams({
    orderId: orderId.toString(),
    listingId: listingId.toString(),
    reason,
  });
  return `${getClientBaseUrl()}/payment/cancelled?${query.toString()}`;
}

function getStripeCancelReturnUrl(orderId) {
  return `${getApiBaseUrl()}/api/payments/stripe/cancelled?orderId=${encodeURIComponent(orderId.toString())}`;
}

function toMinorUnits(amount) {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const minorUnits = Math.round(amount * 100);
  return Number.isSafeInteger(minorUnits) && minorUnits > 0 ? minorUnits : null;
}

function isSessionForPayment(session, payment) {
  const orderId = payment.orderId.toString();
  return (
    session.id === payment.stripeSessionId &&
    session.mode === "payment" &&
    session.metadata?.orderId === orderId &&
    session.metadata?.paymentId === payment._id.toString() &&
    session.client_reference_id === orderId &&
    session.amount_total === toMinorUnits(payment.amount) &&
    session.currency?.toLowerCase() === "bdt"
  );
}

async function notifyConfirmedOrder(payment) {
  const notices = [
    createNotification({
      recipientId: payment.buyerId,
      type: "payment_success",
      title: "Payment received",
      message: "Your payment was verified and the order is confirmed.",
      resourceType: "order",
      resourceId: payment.orderId,
      context: "purchase",
    }),
    createNotification({
      recipientId: payment.sellerId,
      type: "order_placed",
      title: "New order received",
      message: "A buyer placed an order for your listing.",
      resourceType: "order",
      resourceId: payment.orderId,
      context: "sale",
    }),
  ];
  const results = await Promise.allSettled(notices);
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("Could not create an order notification:", result.reason);
    }
  }
}

async function confirmPaidSession(payment, session) {
  const result = await confirmCheckoutPayment({ payment, session });
  if (result.ok && result.newlyConfirmed) {
    await notifyConfirmedOrder(payment);
  }
  return result;
}

export async function createUserCheckoutHandler(req, res, next) {
  let checkoutRecords;
  let sessionCreated = false;

  try {
    const listingIdValue = req.body?.listingId;
    const shippingAddress =
      typeof req.body?.shippingAddress === "string"
        ? req.body.shippingAddress.trim()
        : "";

    if (
      typeof listingIdValue !== "string" ||
      !OBJECT_ID_PATTERN.test(listingIdValue)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid listing id is required.",
      });
    }
    if (!shippingAddress || shippingAddress.length > MAX_SHIPPING_ADDRESS_LENGTH) {
      return res.status(400).json({
        success: false,
        message: "Shipping address is required and must be 500 characters or fewer.",
      });
    }
    if (!process.env.STRIPE_SECRET_KEY?.trim()) {
      return res.status(503).json({
        success: false,
        message: "Stripe checkout is not configured on the API.",
      });
    }

    const listing = await findPurchasableListing(new ObjectId(listingIdValue));
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: "This listing is unavailable for purchase.",
      });
    }

    const amountInMinorUnits = toMinorUnits(listing.price);
    if (!amountInMinorUnits) {
      return res.status(409).json({
        success: false,
        message: "This listing has an invalid price and cannot be purchased.",
      });
    }

    checkoutRecords = await createPendingCheckout({
      buyer: req.userAccount,
      listing: { ...listing, _id: new ObjectId(listingIdValue) },
      shippingAddress,
    });

    const apiBaseUrl = getApiBaseUrl();
    const session = await createStripeCheckoutSession({
      orderId: checkoutRecords.orderId,
      paymentId: checkoutRecords.paymentId,
      listing,
      buyer: req.userAccount,
      amountInMinorUnits,
      successUrl: `${apiBaseUrl}/api/payments/stripe/callback?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: getStripeCancelReturnUrl(checkoutRecords.orderId),
    });

    if (!session.id || !session.url) {
      throw Object.assign(new Error("Stripe did not return a checkout URL."), {
        status: 502,
      });
    }

    const attached = await attachStripeSession({
      ...checkoutRecords,
      session,
    });
    if (!attached) {
      throw Object.assign(new Error("Could not save the Stripe checkout session."), {
        status: 500,
      });
    }

    sessionCreated = true;
    return res.status(201).json({
      success: true,
      data: {
        orderId: checkoutRecords.orderId.toString(),
        paymentId: checkoutRecords.paymentId.toString(),
        checkoutUrl: session.url,
      },
    });
  } catch (error) {
    if (checkoutRecords && !sessionCreated) {
      try {
        await failCheckoutSetup(checkoutRecords);
      } catch (cleanupError) {
        console.error("Could not close a failed checkout setup:", cleanupError);
      }
    }
    return next(error);
  }
}

export async function stripeCheckoutReturnHandler(req, res) {
  const sessionId =
    typeof req.query.session_id === "string" ? req.query.session_id : "";
  if (!STRIPE_SESSION_PATTERN.test(sessionId)) {
    return res.redirect(
      303,
      `${getClientBaseUrl()}/payment/cancelled?reason=verification-failed`
    );
  }

  let payment;
  try {
    payment = await findCheckoutPayment(sessionId);
    if (!payment) {
      return res.redirect(
        303,
        `${getClientBaseUrl()}/payment/cancelled?reason=verification-failed`
      );
    }

    const session = await retrieveStripeCheckoutSession(sessionId);

    const orderId = payment.orderId.toString();
    const listingId = payment.listingId.toString();
    if (!isSessionForPayment(session, payment)) {
      return res.redirect(
        303,
        getPaymentCancelledUrl({ orderId, listingId, reason: "verification-failed" })
      );
    }
    if (session.status !== "complete" || session.payment_status !== "paid") {
      return res.redirect(
        303,
        getPaymentCancelledUrl({
          orderId,
          listingId,
          reason: session.status === "expired" ? "expired" : "payment-failed",
        })
      );
    }

    const result = await confirmPaidSession(payment, session);
    if (!result.ok) {
      return res.redirect(
        303,
        getPaymentCancelledUrl({ orderId, listingId, reason: "verification-failed" })
      );
    }

    return res.redirect(303, getPaymentSuccessUrl(orderId));
  } catch (error) {
    console.error("Stripe payment verification failed:", error.message);
    if (payment) {
      return res.redirect(
        303,
        getPaymentCancelledUrl({
          orderId: payment.orderId,
          listingId: payment.listingId,
          reason: "verification-failed",
        })
      );
    }
    return res.redirect(
      303,
      `${getClientBaseUrl()}/payment/cancelled?reason=verification-failed`
    );
  }
}

export async function stripeCheckoutCancelHandler(req, res) {
  const orderIdValue =
    typeof req.query.orderId === "string" ? req.query.orderId : "";
  if (!OBJECT_ID_PATTERN.test(orderIdValue)) {
    return res.redirect(303, getClientBaseUrl());
  }

  let payment;
  try {
    payment = await findCheckoutPaymentByOrder(new ObjectId(orderIdValue));
    if (!payment) return res.redirect(303, getClientBaseUrl());

    const session = await retrieveStripeCheckoutSession(payment.stripeSessionId);
    const orderId = payment.orderId.toString();
    const listingId = payment.listingId.toString();
    if (!isSessionForPayment(session, payment)) {
      return res.redirect(303, getClientBaseUrl());
    }

    if (session.status === "complete" && session.payment_status === "paid") {
      const result = await confirmPaidSession(payment, session);
      return result.ok
        ? res.redirect(303, getPaymentSuccessUrl(orderId))
        : res.redirect(
            303,
            getPaymentCancelledUrl({ orderId, listingId, reason: "verification-failed" })
          );
    }

    return res.redirect(
      303,
      getPaymentCancelledUrl({
        orderId,
        listingId,
        reason: session.status === "expired" ? "expired" : "cancelled",
      })
    );
  } catch (error) {
    console.error("Stripe cancellation return verification failed:", error.message);
    if (!payment) return res.redirect(303, getClientBaseUrl());
    return res.redirect(
      303,
      getPaymentCancelledUrl({
        orderId: payment.orderId,
        listingId: payment.listingId,
        reason: "verification-failed",
      })
    );
  }
}

export async function getUserPaymentResultHandler(req, res, next) {
  try {
    const orderId =
      typeof req.params.orderId === "string" && OBJECT_ID_PATTERN.test(req.params.orderId)
        ? new ObjectId(req.params.orderId)
        : null;
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Invalid order id." });
    }

    const context = await findCheckoutPaymentForBuyerOrder(
      req.userAccount._id,
      orderId
    );
    if (!context) {
      return res.status(404).json({ success: false, message: "Payment result not found." });
    }

    const { order, payment } = context;
    if (
      order.status === "confirmed" &&
      order.paymentStatus === "paid" &&
      payment.status === "paid"
    ) {
      return res.status(200).json({ success: true, data: { status: "paid" } });
    }

    if (
      order.status !== "pending" ||
      order.paymentStatus !== "unpaid" ||
      payment.status !== "pending" ||
      typeof payment.stripeSessionId !== "string"
    ) {
      return res.status(409).json({
        success: false,
        message: "This order does not have a verifiable payment result.",
      });
    }

    const session = await retrieveStripeCheckoutSession(payment.stripeSessionId);
    if (!isSessionForPayment(session, payment)) {
      return res.status(409).json({
        success: false,
        message: "This order does not have a verifiable payment result.",
      });
    }
    if (session.status === "complete" && session.payment_status === "paid") {
      return res.status(409).json({
        success: false,
        message: "Payment confirmation is still processing. Please refresh shortly.",
      });
    }

    return res.status(200).json({ success: true, data: { status: "not_completed" } });
  } catch (error) {
    return next(error);
  }
}

export async function retryUserCheckoutHandler(req, res, next) {
  try {
    const orderId =
      typeof req.params.orderId === "string" && OBJECT_ID_PATTERN.test(req.params.orderId)
        ? new ObjectId(req.params.orderId)
        : null;
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Invalid order id." });
    }
    if (!process.env.STRIPE_SECRET_KEY?.trim()) {
      return res.status(503).json({
        success: false,
        message: "Stripe checkout is not configured on the API.",
      });
    }

    const context = await findCheckoutRetryContext(req.userAccount._id, orderId);
    if (!context) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    if (context.alreadyPaid) {
      return res.status(200).json({
        success: true,
        data: { alreadyPaid: true, orderId: orderId.toString() },
      });
    }
    if (!context.retryable) {
      return res.status(409).json({
        success: false,
        message: "This order is not available for payment retry.",
      });
    }

    const { order, payment, listing } = context;
    const previousSession = payment.stripeSessionId
      ? await retrieveStripeCheckoutSession(payment.stripeSessionId)
      : null;

    if (previousSession && !isSessionForPayment(previousSession, payment)) {
      return res.status(409).json({
        success: false,
        message: "The Stripe session does not match this order.",
      });
    }

    if (
      previousSession?.status === "complete" &&
      previousSession.payment_status === "paid"
    ) {
      const result = await confirmPaidSession(payment, previousSession);
      if (result.ok) {
        return res.status(200).json({
          success: true,
          data: { alreadyPaid: true, orderId: orderId.toString() },
        });
      }
      return res.status(409).json({
        success: false,
        message: "Stripe reports payment, but the order could not be confirmed.",
      });
    }

    if (previousSession?.status === "open" && previousSession.url) {
      return res.status(200).json({
        success: true,
        data: { checkoutUrl: previousSession.url },
      });
    }

    if (previousSession && previousSession.status !== "expired") {
      return res.status(409).json({
        success: false,
        message: "This Stripe session cannot be retried.",
      });
    }

    const amountInMinorUnits = toMinorUnits(order.amount);
    if (!amountInMinorUnits) {
      return res.status(409).json({
        success: false,
        message: "This order has an invalid amount and cannot be retried.",
      });
    }

    const apiBaseUrl = getApiBaseUrl();
    const session = await createStripeCheckoutSession({
      orderId,
      paymentId: payment._id,
      listing,
      buyer: req.userAccount,
      amountInMinorUnits,
      successUrl: `${apiBaseUrl}/api/payments/stripe/callback?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: getStripeCancelReturnUrl(orderId),
    });

    if (!session.id || !session.url) {
      return res.status(502).json({
        success: false,
        message: "Stripe did not return a checkout URL.",
      });
    }

    const attached = await attachStripeSession({
      paymentId: payment._id,
      orderId,
      session,
    });
    if (!attached) {
      return res.status(409).json({
        success: false,
        message: "Could not update this order's Stripe session.",
      });
    }

    return res.status(200).json({
      success: true,
      data: { checkoutUrl: session.url },
    });
  } catch (error) {
    return next(error);
  }
}
