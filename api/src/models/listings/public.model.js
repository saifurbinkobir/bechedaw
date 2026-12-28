import { getDB } from "../../config/db.js";

// Returns approved listings that are still available to browse.
export async function listPublicListings() {
  return getDB()
    .collection("listings")
    .aggregate([
      {
        $match: {
          status: { $in: ["approved", "active"] },
          isDeleted: { $ne: true },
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
        },
      },
    ])
    .toArray();
}
