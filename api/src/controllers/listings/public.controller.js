import { ObjectId } from "mongodb";
import {
  incrementPublicListingView,
  findPublicListingById,
  listPublicListings,
  PUBLIC_LISTINGS_PAGE_SIZE,
} from "../../models/listings/public.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const LISTING_SORTS = new Set(["newest", "price-asc", "price-desc", "popular"]);
const LISTING_CONDITIONS = new Set(["new", "like-new", "used", "refurbished"]);

function readSingleQueryValue(value) {
  return typeof value === "string" ? value : null;
}

function parsePrice(value) {
  if (value === null || !/^\d+(?:\.\d+)?$/.test(value)) return null;
  const price = Number(value);
  return Number.isFinite(price) ? price : null;
}

export async function getPublicListings(req, res, next) {
  try {
    const featured = req.query.featured === "true";
    const rawCategoryId = readSingleQueryValue(req.query.categoryId);
    const rawSearch = readSingleQueryValue(req.query.search);
    const rawSort = readSingleQueryValue(req.query.sort);
    const rawPage = readSingleQueryValue(req.query.page);
    const rawMinPrice = readSingleQueryValue(req.query.minPrice);
    const rawMaxPrice = readSingleQueryValue(req.query.maxPrice);
    const rawCondition = readSingleQueryValue(req.query.condition);
    const rawLocation = readSingleQueryValue(req.query.location);
    if (
      (req.query.categoryId !== undefined && rawCategoryId === null) ||
      (req.query.search !== undefined && rawSearch === null) ||
      (req.query.sort !== undefined && rawSort === null) ||
      (req.query.page !== undefined && rawPage === null) ||
      (req.query.minPrice !== undefined && rawMinPrice === null) ||
      (req.query.maxPrice !== undefined && rawMaxPrice === null) ||
      (req.query.condition !== undefined && rawCondition === null) ||
      (req.query.location !== undefined && rawLocation === null)
    ) {
      return res.status(400).json({ success: false, message: "Each query parameter must have one value." });
    }

    const categoryId = rawCategoryId?.trim() ?? "";
    const search = rawSearch?.trim().slice(0, 100) ?? "";
    const sort = rawSort?.trim() || "newest";
    const pageIsValid = rawPage === undefined || rawPage === null || /^[1-9]\d*$/.test(rawPage);
    const page = rawPage === undefined || rawPage === null ? 1 : Number(rawPage);
    const hasMinPrice = req.query.minPrice !== undefined;
    const hasMaxPrice = req.query.maxPrice !== undefined;
    const minPrice = hasMinPrice ? parsePrice(rawMinPrice) : null;
    const maxPrice = hasMaxPrice ? parsePrice(rawMaxPrice) : null;
    const condition = rawCondition?.trim() ?? "";
    const location = rawLocation?.trim() ?? "";
    if (categoryId && !OBJECT_ID_PATTERN.test(categoryId)) {
      return res.status(400).json({ success: false, message: "Invalid category id." });
    }
    if (!LISTING_SORTS.has(sort)) {
      return res.status(400).json({ success: false, message: "Invalid sort option." });
    }
    if (!pageIsValid || !Number.isSafeInteger(page)) {
      return res.status(400).json({ success: false, message: "Page must be a positive integer." });
    }
    if (hasMinPrice && minPrice === null) {
      return res.status(400).json({ success: false, message: "Minimum price must be a non-negative number." });
    }
    if (hasMaxPrice && maxPrice === null) {
      return res.status(400).json({ success: false, message: "Maximum price must be a non-negative number." });
    }
    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
      return res.status(400).json({ success: false, message: "Minimum price cannot exceed maximum price." });
    }
    if (condition && !LISTING_CONDITIONS.has(condition)) {
      return res.status(400).json({ success: false, message: "Invalid listing condition." });
    }
    if (location.length > 120) {
      return res.status(400).json({ success: false, message: "Location must be 120 characters or fewer." });
    }

    const { listings, totalResults } = await listPublicListings({
      featured,
      categoryId: categoryId || null,
      search,
      minPrice,
      maxPrice,
      condition: condition || null,
      location,
      sort,
      page,
    });
    const totalPages = Math.ceil(totalResults / PUBLIC_LISTINGS_PAGE_SIZE);
    return res.status(200).json({
      success: true,
      data: {
        listings,
        total: totalResults,
        pagination: {
          page,
          pageSize: PUBLIC_LISTINGS_PAGE_SIZE,
          totalResults,
          totalPages,
        },
      },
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

    const id = new ObjectId(listingId);
    const viewRecorded = await incrementPublicListingView(id);
    if (!viewRecorded) {
      return res.status(404).json({ success: false, message: "Listing not found." });
    }

    const listing = await findPublicListingById(id);
    if (!listing) {
      return res.status(404).json({ success: false, message: "Listing not found." });
    }

    return res.status(200).json({ success: true, data: { listing } });
  } catch (error) {
    return next(error);
  }
}
