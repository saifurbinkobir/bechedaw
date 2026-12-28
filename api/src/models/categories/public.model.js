import { getDB } from "../../config/db.js";

export async function listPublicCategories() {
  const categories = await getDB()
    .collection("categories")
    .aggregate([
      { $match: { isActive: { $ne: false } } },
      { $sort: { name: 1, _id: 1 } },
      {
        $lookup: {
          from: "listings",
          let: { categoryId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$categoryId", "$$categoryId"] },
                status: { $in: ["approved", "active"] },
                isDeleted: { $ne: true },
              },
            },
            { $count: "count" },
          ],
          as: "publicListings",
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: "$_id" },
          name: 1,
          description: { $ifNull: ["$description", ""] },
          image: { $ifNull: ["$image", null] },
          listingCount: { $ifNull: [{ $arrayElemAt: ["$publicListings.count", 0] }, 0] },
        },
      },
    ])
    .toArray();

  return categories;
}
