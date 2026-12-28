import { ObjectId } from "mongodb";
import { createNotification } from "../../models/user/notifications.model.js";
import {
  attachStripeSession,
  confirmCheckoutPayment,
  createPendingCheckout,
  failCheckoutSetup,
  findCheckoutPayment,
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

function getOrderUrl(orderId, paymentResult) {
  const orderPath = orderId
    ? `/dashboard/user/orders/${orderId}`
    : "/dashboard/user/orders";
  return `${getClientBaseUrl()}${orderPath}?payment=${paymentResult}`;
}

function getListingUrl(listingId, paymentResult) {
  return `${getClientBaseUrl()}/listings/${listingId}?payment=${paymentResult}`;
}

function toMinorUnits(amount) {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const minorUnits = Math.round(amount * 100);
  return Number.isSafeInteger(minorUnits) && minorUnits > 0 ? minorUnits : null;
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
      cancelUrl: getListingUrl(listingIdValue, "cancelled"),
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
    return res.redirect(303, getOrderUrl("", "verification-failed"));
  }

  try {
    const session = await retrieveStripeCheckoutSession(sessionId);
    const payment = await findCheckoutPayment(sessionId);
    if (!payment) {
      return res.redirect(303, getOrderUrl("", "verification-failed"));
    }

    const orderId = payment.orderId.toString();
    const metadataMatches =
      session.metadata?.orderId === orderId &&
      session.metadata?.paymentId === payment._id.toString() &&
      session.client_reference_id === orderId;
    const amountMatches = session.amount_total === toMinorUnits(payment.amount);
    const currencyMatches = session.currency?.toLowerCase() === "bdt";

    if (!metadataMatches || !amountMatches || !currencyMatches) {
      return res.redirect(303, getOrderUrl(orderId, "verification-failed"));
    }
    if (session.status !== "complete" || session.payment_status !== "paid") {
      return res.redirect(303, getOrderUrl(orderId, "pending"));
    }

    const result = await confirmCheckoutPayment({ payment, session });
    if (!result.ok) {
      return res.redirect(303, getOrderUrl(orderId, "verification-failed"));
    }

    if (result.newlyConfirmed) {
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
      for (const notificationResult of results) {
        if (notificationResult.status === "rejected") {
          console.error("Could not create an order notification:", notificationResult.reason);
        }
      }
    }

    return res.redirect(303, getOrderUrl(orderId, "success"));
  } catch (error) {
    console.error("Stripe payment verification failed:", error.message);
    return res.redirect(303, getOrderUrl("", "verification-failed"));
  }
}
