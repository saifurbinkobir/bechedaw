import { getDB } from "../../config/db.js";

const MAX_SEARCH_LENGTH = 100;

export const LISTING_STATUSES = [
  "pending",
  "approved",
  "active",
  "rejected",
  "sold",
];

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  "price-asc": { price: 1, _id: -1 },
  "price-desc": { price: -1, _id: -1 },
};

export const LISTING_SORTS = Object.keys(SORTS);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Lists all listings, optionally filtered by status and a search term that
// matches title or description.
export async function listListings({ search, status, sort } = {}) {
  const match = {};

  if (LISTING_STATUSES.includes(status)) {
    match.status = status;
  }

  const term =
    typeof search === "string" ? search.trim().slice(0, MAX_SEARCH_LENGTH) : "";

  if (term) {
    const pattern = new RegExp(escapeRegex(term), "i");
    match.$or = [{ title: pattern }, { description: pattern }];
  }

  const sortStage = SORTS[sort] || SORTS.newest;

  return getDB()
    .collection("listings")
    .aggregate([
      { $match: match },
      { $sort: sortStage },
      {
        $lookup: {
          from: "categories",
          localField: "categoryId",
          foreignField: "_id",
          as: "category",
        },
      },
      {
        $lookup: {
          from: "user",
          localField: "sellerId",
          foreignField: "_id",
          as: "seller",
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: "$_id" },
          title: { $ifNull: ["$title", "Untitled listing"] },
          description: { $ifNull: ["$description", ""] },
          image: { $ifNull: [{ $arrayElemAt: ["$images", 0] }, null] },
          price: { $ifNull: ["$price", 0] },
          condition: { $ifNull: ["$condition", null] },
          location: { $ifNull: ["$location", ""] },
          categoryName: {
            $ifNull: [{ $arrayElemAt: ["$category.name", 0] }, null],
          },
          sellerName: { $ifNull: [{ $arrayElemAt: ["$seller.name", 0] }, null] },
          sellerEmail: {
            $ifNull: [{ $arrayElemAt: ["$seller.email", 0] }, null],
          },
          status: { $ifNull: ["$status", "pending"] },
          isFeatured: { $eq: ["$isFeatured", true] },
          views: { $ifNull: ["$views", 0] },
          createdAt: 1,
        },
      },
    ])
    .toArray();
}

// Approves or rejects a listing, but only while it is still pending.
export async function setListingStatus(listingId, status) {
  const db = getDB();
  const listing = await db
    .collection("listings")
    .findOne({ _id: listingId, status: "pending" }, { projection: { sellerId: 1 } });
  const result = await db.collection("listings").updateOne(
    { _id: listingId, status: "pending" },
    { $set: { status, updatedAt: new Date() } }
  );

  if (result.matchedCount === 0) {
    const exists = await db
      .collection("listings")
      .findOne({ _id: listingId }, { projection: { _id: 1 } });
    return { ok: false, reason: exists ? "not_pending" : "not_found" };
  }

  return { ok: true, sellerId: listing?.sellerId ?? null };
}

// Marks a listing as featured or removes the featured flag.
export async function setListingFeatured(listingId, isFeatured) {
  const listing = await getDB()
    .collection("listings")
    .findOneAndUpdate(
      { _id: listingId },
      { $set: { isFeatured, updatedAt: new Date() } },
      { projection: { _id: 1 } }
    );

  return listing ? { ok: true } : { ok: false, reason: "not_found" };
}

// Removes a listing permanently. Existing orders keep their own records.
export async function deleteListing(listingId) {
  const result = await getDB()
    .collection("listings")
    .deleteOne({ _id: listingId });
  return result.deletedCount === 1;
}
