import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const AVAILABLE_LISTING_STATUSES = ["approved", "active"];

export async function listUserWishlist(userId) {
  const user = await getDB()
    .collection("user")
    .findOne({ _id: userId }, { projection: { wishlist: 1 } });
  const ids = Array.isArray(user?.wishlist)
    ? user.wishlist.filter((id) => id instanceof ObjectId)
    : [];

  if (!ids.length) return [];

  return getDB()
    .collection("listings")
    .aggregate([
      {
        $match: {
          _id: { $in: ids },
        },
      },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: "categories",
          localField: "categoryId",
          foreignField: "_id",
          as: "category",
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: "$_id" },
          title: { $ifNull: ["$title", "Untitled listing"] },
          description: { $ifNull: ["$description", ""] },
          image: { $ifNull: [{ $arrayElemAt: ["$images", 0] }, null] },
          condition: { $ifNull: ["$condition", null] },
          location: { $ifNull: ["$location", ""] },
          category: { $ifNull: [{ $arrayElemAt: ["$category.name", 0] }, "Other"] },
          price: { $ifNull: ["$price", 0] },
          status: 1,
          isDeleted: { $eq: ["$isDeleted", true] },
        },
      },
    ])
    .toArray();
}

export async function addUserWishlistItem(userId, listingId) {
  const listing = await getDB().collection("listings").findOne(
    {
      _id: listingId,
      status: { $in: AVAILABLE_LISTING_STATUSES },
      isDeleted: { $ne: true },
    },
    { projection: { _id: 1 } }
  );

  if (!listing) return { ok: false, reason: "listing_unavailable" };

  await getDB()
    .collection("user")
    .updateOne({ _id: userId }, { $addToSet: { wishlist: listingId } });
  return { ok: true };
}

export async function removeUserWishlistItem(userId, listingId) {
  await getDB()
    .collection("user")
    .updateOne({ _id: userId }, { $pull: { wishlist: listingId } });
}
