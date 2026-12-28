import express from "express";
import { authenticateRequest } from "../middleware/authenticate-request.js";
import { requireUserAccount } from "../middleware/require-user-account.js";
import { requireBuyerAccount } from "../middleware/require-buyer-account.js";
import {
  getUserDashboardHandler,
  getUserOrderHandler,
  getUserOrdersHandler,
  markUserOrderDeliveredHandler,
  createUserReviewHandler,
  getUserReviewsHandler,
} from "../controllers/user/dashboard.controller.js";
import {
  getUserApplicationHandler,
  submitUserApplicationHandler,
} from "../controllers/user/seller-application.controller.js";
import {
  getUserProfileHandler,
  updateUserProfileHandler,
} from "../controllers/user/profile.controller.js";
import {
  addUserWishlistItemHandler,
  getUserWishlistHandler,
  removeUserWishlistItemHandler,
} from "../controllers/user/wishlist.controller.js";
import {
  getUserNotificationsHandler,
  markUserNotificationReadHandler,
} from "../controllers/user/notifications.controller.js";
import {
  createUserCheckoutHandler,
  getUserPaymentResultHandler,
  retryUserCheckoutHandler,
} from "../controllers/user/checkout.controller.js";

const router = express.Router();

router.use("/:userId", authenticateRequest, requireUserAccount);
router.use("/:userId/wishlist", requireBuyerAccount);

router.get("/:userId/overview", getUserDashboardHandler);
router.get("/:userId/orders", getUserOrdersHandler);
router.post(
  "/:userId/orders/checkout",
  createUserCheckoutHandler
);
router.post(
  "/:userId/orders/:orderId/retry-checkout",
  retryUserCheckoutHandler
);
router.get("/:userId/orders/:orderId/payment-result", getUserPaymentResultHandler);
router.get("/:userId/orders/:orderId", getUserOrderHandler);
router.patch("/:userId/orders/:orderId/delivered", markUserOrderDeliveredHandler);
router.get("/:userId/reviews", getUserReviewsHandler);
router.post("/:userId/orders/:orderId/reviews", createUserReviewHandler);

router.get("/:userId/seller-application", getUserApplicationHandler);
router.post("/:userId/seller-application", submitUserApplicationHandler);

router.get("/:userId/profile", getUserProfileHandler);
router.patch("/:userId/profile", updateUserProfileHandler);
router.get("/:userId/wishlist", getUserWishlistHandler);
router.post("/:userId/wishlist/:listingId", addUserWishlistItemHandler);
router.delete("/:userId/wishlist/:listingId", removeUserWishlistItemHandler);
router.get("/:userId/notifications", getUserNotificationsHandler);
router.patch(
  "/:userId/notifications/:notificationId/read",
  markUserNotificationReadHandler
);

export default router;
