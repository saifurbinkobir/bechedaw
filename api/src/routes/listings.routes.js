import express from "express";
import {
  getPublicListingById,
  getPublicListings,
} from "../controllers/listings/public.controller.js";

const router = express.Router();

router.get("/", getPublicListings);
router.get("/:listingId", getPublicListingById);

export default router;
