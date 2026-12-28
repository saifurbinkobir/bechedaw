import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

export const PUBLIC_LISTINGS_PAGE_SIZE = 12;

const LISTING_SORTS = {
  newest: { createdAt: -1, _id: -1 },
  "price-asc": { price: 1, createdAt: -1, _id: -1 },
  "price-desc": { price: -1, createdAt: -1, _id: -1 },
  popular: { views: -1, createdAt: -1, _id: -1 },
};

// Returns approved listings that are still available to browse.
export async function listPublicListings({
  featured = false,
  categoryId = null,
  search = "",
  minPrice = null,
  maxPrice = null,
  condition = null,
  location = "",
  sort = "newest",
  page = 1,
} = {}) {
  const match = {
    status: { $in: ["approved", "active"] },
    isDeleted: { $ne: true },
  };
  if (featured) match.isFeatured = true;
  if (categoryId) match.categoryId = new ObjectId(categoryId);
  if (minPrice !== null || maxPrice !== null) {
    match.price = {};
    if (minPrice !== null) match.price.$gte = minPrice;
    if (maxPrice !== null) match.price.$lte = maxPrice;
  }
  if (condition) match.condition = condition;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    match.$or = [
      { title: { $regex: escaped, $options: "i" } },
      { description: { $regex: escaped, $options: "i" } },
    ];
  }
  if (location) {
    const escaped = location.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    match.location = { $regex: escaped, $options: "i" };
  }

  const skip = (page - 1) * PUBLIC_LISTINGS_PAGE_SIZE;
  const [result = { listings: [], metadata: [] }] = await getDB()
    .collection("listings")
    .aggregate([
      { $match: match },
      {
        $facet: {
          listings: [
            { $sort: LISTING_SORTS[sort] },
            { $skip: skip },
            { $limit: PUBLIC_LISTINGS_PAGE_SIZE },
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
          ],
          metadata: [{ $count: "totalResults" }],
        },
      },
    ])
    .toArray();

  return {
    listings: result.listings,
    totalResults: result.metadata[0]?.totalResults ?? 0,
  };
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
        $lookup: {
          from: "reviews",
          let: { sellerId: "$sellerId" },
          pipeline: [
            { $match: { $expr: { $eq: ["$sellerId", "$$sellerId"] } } },
            {
              $group: {
                _id: null,
                averageRating: { $avg: "$rating" },
                reviewCount: { $sum: 1 },
              },
            },
          ],
          as: "sellerReviewStats",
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
          sellerReviewStats: { $arrayElemAt: ["$sellerReviewStats", 0] },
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
          averageRating: listing.sellerReviewStats?.averageRating ?? null,
          reviewCount: listing.sellerReviewStats?.reviewCount ?? 0,
        }
      : null,
    views: listing.views,
    createdAt: listing.createdAt ?? null,
  };
}

export async function incrementPublicListingView(listingId) {
  const result = await getDB().collection("listings").updateOne(
    {
      _id: listingId,
      status: { $in: ["approved", "active"] },
      isDeleted: { $ne: true },
    },
    { $inc: { views: 1 } }
  );
  return result.matchedCount === 1;
}
