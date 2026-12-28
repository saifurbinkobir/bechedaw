import { ObjectId } from "mongodb";
import {
  addUserWishlistItem,
  listUserWishlist,
  removeUserWishlistItem,
} from "../../models/user/wishlist.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function parseListingId(value) {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value)
    ? new ObjectId(value)
    : null;
}

export async function getUserWishlistHandler(req, res, next) {
  try {
    const listings = await listUserWishlist(req.userAccount._id);
    return res.status(200).json({
      success: true,
      data: { listings, total: listings.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function addUserWishlistItemHandler(req, res, next) {
  try {
    const listingId = parseListingId(req.params.listingId);
    if (!listingId) {
      return res.status(400).json({ success: false, message: "Invalid listing id." });
    }

    const result = await addUserWishlistItem(req.userAccount._id, listingId);
    if (!result.ok) {
      return res.status(404).json({
        success: false,
        message: "This listing is no longer available.",
      });
    }

    const listings = await listUserWishlist(req.userAccount._id);
    return res.status(200).json({
      success: true,
      data: { listingId: listingId.toString(), wishlistCount: listings.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function removeUserWishlistItemHandler(req, res, next) {
  try {
    const listingId = parseListingId(req.params.listingId);
    if (!listingId) {
      return res.status(400).json({ success: false, message: "Invalid listing id." });
    }

    await removeUserWishlistItem(req.userAccount._id, listingId);
    const listings = await listUserWishlist(req.userAccount._id);
    return res.status(200).json({
      success: true,
      data: { listingId: listingId.toString(), wishlistCount: listings.length },
    });
  } catch (error) {
    return next(error);
  }
}
