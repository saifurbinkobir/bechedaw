import { ObjectId } from "mongodb";
import {
  createSellerListing,
  deleteSellerListing,
  findActiveCategory,
  findSellerListing,
  listActiveCategories,
  listSellerListings,
  updateSellerListing,
} from "../../models/seller/listings.model.js";
import { validateListingBody } from "./listing-validation.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function parseId(value) {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value)
    ? new ObjectId(value)
    : null;
}

function sendValidationError(res, errors) {
  return res.status(400).json({
    success: false,
    message: Object.values(errors)[0],
    errors,
  });
}

async function categoryIsActive(categoryId) {
  return Boolean(await findActiveCategory(new ObjectId(categoryId)));
}

export async function getSellerCategories(req, res, next) {
  try {
    const categories = await listActiveCategories();
    return res.status(200).json({
      success: true,
      data: { categories, total: categories.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSellerListings(req, res, next) {
  try {
    const listings = await listSellerListings(req.seller._id);
    return res.status(200).json({
      success: true,
      data: { listings, total: listings.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSellerListing(req, res, next) {
  try {
    const listingId = parseId(req.params.listingId);
    if (!listingId) {
      return res.status(400).json({ success: false, message: "Invalid listing id." });
    }

    const listing = await findSellerListing(req.seller._id, listingId);
    if (!listing) {
      return res.status(404).json({ success: false, message: "Listing not found." });
    }

    return res.status(200).json({ success: true, data: { listing } });
  } catch (error) {
    return next(error);
  }
}

export async function createSellerListingHandler(req, res, next) {
  try {
    const { errors, values } = validateListingBody(req.body ?? {});
    if (Object.keys(errors).length) return sendValidationError(res, errors);

    if (!(await categoryIsActive(values.categoryId))) {
      return res.status(400).json({
        success: false,
        message: "Choose an active category.",
        errors: { categoryId: "Choose an active category." },
      });
    }

    values.categoryId = new ObjectId(values.categoryId);
    const listing = await createSellerListing(req.seller._id, values);
    return res.status(201).json({ success: true, data: { listing } });
  } catch (error) {
    return next(error);
  }
}

export async function updateSellerListingHandler(req, res, next) {
  try {
    const listingId = parseId(req.params.listingId);
    if (!listingId) {
      return res.status(400).json({ success: false, message: "Invalid listing id." });
    }

    const allowedFields = ["title", "description", "categoryId", "condition", "price", "location", "images"];
    if (!allowedFields.some((field) => req.body?.[field] !== undefined)) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one listing field to update.",
      });
    }

    const { errors, values } = validateListingBody(req.body ?? {}, { partial: true });
    if (Object.keys(errors).length) return sendValidationError(res, errors);

    if (values.categoryId && !(await categoryIsActive(values.categoryId))) {
      return res.status(400).json({
        success: false,
        message: "Choose an active category.",
        errors: { categoryId: "Choose an active category." },
      });
    }
    if (values.categoryId) values.categoryId = new ObjectId(values.categoryId);

    const result = await updateSellerListing(req.seller._id, listingId, values);
    if (!result.ok && result.reason === "not_found") {
      return res.status(404).json({ success: false, message: "Listing not found." });
    }
    if (!result.ok) {
      return res.status(409).json({
        success: false,
        message: "This listing cannot be edited after an order has been confirmed.",
      });
    }

    return res.status(200).json({ success: true, data: { listing: result.listing } });
  } catch (error) {
    return next(error);
  }
}

export async function deleteSellerListingHandler(req, res, next) {
  try {
    const listingId = parseId(req.params.listingId);
    if (!listingId) {
      return res.status(400).json({ success: false, message: "Invalid listing id." });
    }

    const result = await deleteSellerListing(req.seller._id, listingId);
    if (!result.ok) {
      return res.status(404).json({ success: false, message: "Listing not found." });
    }

    return res.status(200).json({
      success: true,
      data: { id: listingId.toString(), archived: result.archived },
    });
  } catch (error) {
    return next(error);
  }
}
