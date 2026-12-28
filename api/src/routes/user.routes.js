import express from "express";
import { requireUserAccount } from "../middleware/require-user-account.js";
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

const router = express.Router();

router.use("/:userId", requireUserAccount);

router.get("/:userId/overview", getUserDashboardHandler);
router.get("/:userId/orders", getUserOrdersHandler);
router.get("/:userId/orders/:orderId", getUserOrderHandler);
router.patch("/:userId/orders/:orderId/delivered", markUserOrderDeliveredHandler);
router.get("/:userId/reviews", getUserReviewsHandler);
router.post("/:userId/orders/:orderId/reviews", createUserReviewHandler);

router.get("/:userId/seller-application", getUserApplicationHandler);
router.post("/:userId/seller-application", submitUserApplicationHandler);

router.get("/:userId/profile", getUserProfileHandler);
router.patch("/:userId/profile", updateUserProfileHandler);

export default router;
