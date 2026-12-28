import { ObjectId } from "mongodb";
import { createNotification } from "../../models/user/notifications.model.js";
import {
  LISTING_SORTS,
  LISTING_STATUSES,
  deleteListing,
  listListings,
  setListingFeatured,
  setListingStatus,
} from "../../models/admin/listings.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function parseId(value) {
  const id = typeof value === "string" ? value : "";
  return OBJECT_ID_PATTERN.test(id) ? new ObjectId(id) : null;
}

// Handles GET /api/admin/listings?search=&status=&sort=
export async function getListings(req, res, next) {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : "";
    const status =
      typeof req.query.status === "string" ? req.query.status.trim() : "";
    const sort =
      typeof req.query.sort === "string" ? req.query.sort.trim() : "";

    if (status && !LISTING_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid listing status filter.",
      });
    }

    if (sort && !LISTING_SORTS.includes(sort)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid sort option." });
    }

    const listings = await listListings({ search, status, sort });

    return res.status(200).json({
      success: true,
      data: { listings, total: listings.length },
    });
  } catch (error) {
    return next(error);
  }
}

// Handles PATCH /api/admin/listings/:id/status with { status }.
export async function updateListingStatus(req, res, next) {
  try {
    const listingId = parseId(req.params.id);
    if (!listingId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid listing id." });
    }

    const status = req.body?.status;
    if (status !== "approved" && status !== "rejected") {
      return res.status(400).json({
        success: false,
        message: "status must be approved or rejected.",
      });
    }

    const result = await setListingStatus(listingId, status);
    if (!result.ok && result.reason === "not_found") {
      return res
        .status(404)
        .json({ success: false, message: "Listing not found." });
    }
    if (!result.ok) {
      return res.status(409).json({
        success: false,
        message: "Only pending listings can be approved or rejected.",
      });
    }

    if (result.sellerId) {
      const approved = status === "approved";
      await createNotification({
        recipientId: result.sellerId,
        type: approved ? "listing_approved" : "listing_rejected",
        title: approved ? "Listing approved" : "Listing rejected",
        message: approved
          ? "Your listing is approved and can now appear in the marketplace."
          : "Your listing was rejected. Review it in My Listings.",
        resourceType: "listing",
        resourceId: listingId,
      });
    }

    return res.status(200).json({ success: true, data: { id: listingId, status } });
  } catch (error) {
    return next(error);
  }
}

// Handles PATCH /api/admin/listings/:id/feature with { isFeatured }.
export async function updateListingFeature(req, res, next) {
  try {
    const listingId = parseId(req.params.id);
    if (!listingId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid listing id." });
    }

    const isFeatured = req.body?.isFeatured;
    if (typeof isFeatured !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isFeatured must be true or false.",
      });
    }

    const result = await setListingFeatured(listingId, isFeatured);
    if (!result.ok) {
      return res
        .status(404)
        .json({ success: false, message: "Listing not found." });
    }

    return res
      .status(200)
      .json({ success: true, data: { id: listingId, isFeatured } });
  } catch (error) {
    return next(error);
  }
}

// Handles DELETE /api/admin/listings/:id
export async function removeListing(req, res, next) {
  try {
    const listingId = parseId(req.params.id);
    if (!listingId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid listing id." });
    }

    const deleted = await deleteListing(listingId);
    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Listing not found." });
    }

    return res.status(200).json({ success: true, data: { id: listingId } });
  } catch (error) {
    return next(error);
  }
}
