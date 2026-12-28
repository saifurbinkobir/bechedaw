import express from "express";
import { authenticateRequest } from "../middleware/authenticate-request.js";
import { requireApprovedSeller } from "../middleware/require-approved-seller.js";
import { getSellerOverviewHandler } from "../controllers/seller/dashboard.controller.js";
import {
  createSellerListingHandler,
  deleteSellerListingHandler,
  getSellerCategories,
  getSellerListing,
  getSellerListings,
  updateSellerListingHandler,
} from "../controllers/seller/listings.controller.js";
import {
  getSellerProfileHandler,
  updateSellerProfileHandler,
} from "../controllers/seller/profile.controller.js";
import {
  getSellerPurchase,
  getSellerPurchases,
  getSellerSale,
  getSellerSales,
  markSellerPurchaseDeliveredHandler,
  createSellerPurchaseReviewHandler,
  updateSellerSaleStatusHandler,
} from "../controllers/seller/sales.controller.js";

const router = express.Router();

router.use("/:sellerId", authenticateRequest, requireApprovedSeller);

router.get("/:sellerId/overview", getSellerOverviewHandler);

router.get("/:sellerId/listings/categories", getSellerCategories);
router.get("/:sellerId/listings", getSellerListings);
router.post("/:sellerId/listings", createSellerListingHandler);
router.get("/:sellerId/listings/:listingId", getSellerListing);
router.patch("/:sellerId/listings/:listingId", updateSellerListingHandler);
router.delete("/:sellerId/listings/:listingId", deleteSellerListingHandler);

router.get("/:sellerId/sales", getSellerSales);
router.get("/:sellerId/sales/:orderId", getSellerSale);
router.patch("/:sellerId/sales/:orderId/status", updateSellerSaleStatusHandler);

router.get("/:sellerId/purchases", getSellerPurchases);
router.get("/:sellerId/purchases/:orderId", getSellerPurchase);
router.patch(
  "/:sellerId/purchases/:orderId/delivered",
  markSellerPurchaseDeliveredHandler
);
router.post(
  "/:sellerId/purchases/:orderId/reviews",
  createSellerPurchaseReviewHandler
);

router.get("/:sellerId/profile", getSellerProfileHandler);
router.patch("/:sellerId/profile", updateSellerProfileHandler);

export default router;
