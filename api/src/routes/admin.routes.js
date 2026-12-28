import express from "express";
import { authenticateRequest, requireAdmin } from "../middleware/authenticate-request.js";
import { getOverview } from "../controllers/admin/overview.controller.js";
import {
  getUserDetails,
  getUsers,
  promoteUser,
  updateUserBan,
} from "../controllers/admin/users.controller.js";
import {
  getSellerApplications,
  getSellerDetails,
  getSellers,
  updateSellerApplication,
  updateSellerBan,
  updateSellerStatus,
} from "../controllers/admin/sellers.controller.js";
import {
  getListings,
  removeListing,
  updateListingFeature,
  updateListingStatus,
} from "../controllers/admin/listings.controller.js";
import {
  createCategoryHandler,
  deleteCategoryHandler,
  getCategories,
  updateCategoryHandler,
} from "../controllers/admin/categories.controller.js";
import {
  getOrderDetails,
  getOrders,
  refundOrder,
} from "../controllers/admin/orders.controller.js";
import { getTransactions } from "../controllers/admin/transactions.controller.js";
import { getReviews, removeReview } from "../controllers/admin/reviews.controller.js";

const router = express.Router();

router.use(authenticateRequest, requireAdmin);

router.get("/overview", getOverview);

router.get("/users", getUsers);
router.get("/users/:id", getUserDetails);
router.patch("/users/:id/ban", updateUserBan);
router.patch("/users/:id/promote", promoteUser);

router.get("/sellers", getSellers);
router.get("/sellers/:id", getSellerDetails);
router.patch("/sellers/:id/status", updateSellerStatus);
router.patch("/sellers/:id/ban", updateSellerBan);
router.get("/seller-applications", getSellerApplications);
router.patch("/seller-applications/:id", updateSellerApplication);

router.get("/listings", getListings);
router.patch("/listings/:id/status", updateListingStatus);
router.patch("/listings/:id/feature", updateListingFeature);
router.delete("/listings/:id", removeListing);

router.get("/categories", getCategories);
router.post("/categories", createCategoryHandler);
router.patch("/categories/:id", updateCategoryHandler);
router.delete("/categories/:id", deleteCategoryHandler);

router.get("/orders", getOrders);
router.get("/orders/:id", getOrderDetails);
router.patch("/orders/:id/refund", refundOrder);

router.get("/transactions", getTransactions);

router.get("/reviews", getReviews);
router.delete("/reviews/:id", removeReview);

export default router;
