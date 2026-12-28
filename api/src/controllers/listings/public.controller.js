import { ObjectId } from "mongodb";
import {
  findPublicListingById,
  listPublicListings,
} from "../../models/listings/public.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export async function getPublicListings(req, res, next) {
  try {
    const featured = req.query.featured === "true";
    const categoryId = typeof req.query.categoryId === "string" ? req.query.categoryId.trim() : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
    if (categoryId && !OBJECT_ID_PATTERN.test(categoryId)) {
      return res.status(400).json({ success: false, message: "Invalid category id." });
    }

    const listings = await listPublicListings({ featured, categoryId: categoryId || null, search });
    return res.status(200).json({
      success: true,
      data: { listings, total: listings.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getPublicListingById(req, res, next) {
  try {
    const listingId = req.params.listingId;
    if (!OBJECT_ID_PATTERN.test(listingId)) {
      return res.status(400).json({ success: false, message: "Invalid listing id." });
    }

    const listing = await findPublicListingById(new ObjectId(listingId));
    if (!listing) {
      return res.status(404).json({ success: false, message: "Listing not found." });
    }

    return res.status(200).json({ success: true, data: { listing } });
  } catch (error) {
    return next(error);
  }
}
