import { ObjectId } from "mongodb";
import {
  findPublicListingById,
  listPublicListings,
  PUBLIC_LISTINGS_PAGE_SIZE,
} from "../../models/listings/public.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const LISTING_SORTS = new Set(["newest", "price-asc", "price-desc", "popular"]);

function readSingleQueryValue(value) {
  return typeof value === "string" ? value : null;
}

export async function getPublicListings(req, res, next) {
  try {
    const featured = req.query.featured === "true";
    const rawCategoryId = readSingleQueryValue(req.query.categoryId);
    const rawSearch = readSingleQueryValue(req.query.search);
    const rawSort = readSingleQueryValue(req.query.sort);
    const rawPage = readSingleQueryValue(req.query.page);
    if (
      (req.query.categoryId !== undefined && rawCategoryId === null) ||
      (req.query.search !== undefined && rawSearch === null) ||
      (req.query.sort !== undefined && rawSort === null) ||
      (req.query.page !== undefined && rawPage === null)
    ) {
      return res.status(400).json({ success: false, message: "Each query parameter must have one value." });
    }

    const categoryId = rawCategoryId?.trim() ?? "";
    const search = rawSearch?.trim().slice(0, 100) ?? "";
    const sort = rawSort?.trim() || "newest";
    const pageIsValid = rawPage === undefined || rawPage === null || /^[1-9]\d*$/.test(rawPage);
    const page = rawPage === undefined || rawPage === null ? 1 : Number(rawPage);
    if (categoryId && !OBJECT_ID_PATTERN.test(categoryId)) {
      return res.status(400).json({ success: false, message: "Invalid category id." });
    }
    if (!LISTING_SORTS.has(sort)) {
      return res.status(400).json({ success: false, message: "Invalid sort option." });
    }
    if (!pageIsValid || !Number.isSafeInteger(page)) {
      return res.status(400).json({ success: false, message: "Page must be a positive integer." });
    }

    const { listings, totalResults } = await listPublicListings({
      featured,
      categoryId: categoryId || null,
      search,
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

    const listing = await findPublicListingById(new ObjectId(listingId));
    if (!listing) {
      return res.status(404).json({ success: false, message: "Listing not found." });
    }

    return res.status(200).json({ success: true, data: { listing } });
  } catch (error) {
    return next(error);
  }
}
