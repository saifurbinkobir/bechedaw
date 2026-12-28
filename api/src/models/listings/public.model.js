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
