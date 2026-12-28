import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

// Returns approved listings that are still available to browse.
export async function listPublicListings({ featured = false, categoryId = null, search = "" } = {}) {
  const match = {
    status: { $in: ["approved", "active"] },
    isDeleted: { $ne: true },
  };
  if (featured) match.isFeatured = true;
  if (categoryId) match.categoryId = new ObjectId(categoryId);
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    match.$or = [
      { title: { $regex: escaped, $options: "i" } },
      { description: { $regex: escaped, $options: "i" } },
    ];
  }

  return getDB()
    .collection("listings")
    .aggregate([
      {
        $match: {
          ...match,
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
          isFeatured: { $eq: ["$isFeatured", true] },
        },
      },
    ])
    .toArray();
}

export async function findPublicListingById(listingId) {
  const [listing] = await getDB()
    .collection("listings")
    .aggregate([
      {
        $match: {
          _id: listingId,
          status: { $in: ["approved", "active"] },
          isDeleted: { $ne: true },
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "categoryId",
          foreignField: "_id",
          as: "categoryRecord",
        },
      },
      {
        $lookup: {
          from: "user",
          localField: "sellerId",
          foreignField: "_id",
          as: "sellerRecord",
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: "$_id" },
          title: { $ifNull: ["$title", "Untitled listing"] },
          description: { $ifNull: ["$description", ""] },
          images: { $ifNull: ["$images", []] },
          price: { $ifNull: ["$price", 0] },
          condition: { $ifNull: ["$condition", null] },
          location: { $ifNull: ["$location", ""] },
          category: {
            id: { $toString: { $arrayElemAt: ["$categoryRecord._id", 0] } },
            name: { $ifNull: [{ $arrayElemAt: ["$categoryRecord.name", 0] }, "Other"] },
          },
          sellerRecord: { $arrayElemAt: ["$sellerRecord", 0] },
          views: { $ifNull: ["$views", 0] },
          createdAt: 1,
        },
      },
      { $limit: 1 },
    ])
    .toArray();

  if (!listing) return null;

  return {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    images: Array.isArray(listing.images) ? listing.images : [],
    price: listing.price,
    condition: listing.condition,
    location: listing.location,
    category: listing.category,
    seller: listing.sellerRecord
      ? {
          name: listing.sellerRecord.name ?? "Seller",
          businessName: listing.sellerRecord.businessName ?? "",
          profileImage: listing.sellerRecord.profileImage ?? null,
        }
      : null,
    views: listing.views,
    createdAt: listing.createdAt ?? null,
  };
}
