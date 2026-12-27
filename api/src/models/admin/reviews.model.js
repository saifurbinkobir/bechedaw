import { getDB } from "../../config/db.js";

// All reviews with reviewer, seller, and listing info, newest first.
export async function listReviews() {
  return getDB()
    .collection("reviews")
    .aggregate([
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: "user",
          localField: "reviewerId",
          foreignField: "_id",
          as: "reviewer",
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
        $lookup: {
          from: "listings",
          localField: "listingId",
          foreignField: "_id",
          as: "listing",
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: "$_id" },
          orderId: {
            $convert: {
              input: "$orderId",
              to: "string",
              onError: null,
              onNull: null,
            },
          },
          reviewerName: {
            $ifNull: [{ $arrayElemAt: ["$reviewer.name", 0] }, null],
          },
          reviewerEmail: {
            $ifNull: [{ $arrayElemAt: ["$reviewer.email", 0] }, null],
          },
          sellerName: {
            $ifNull: [{ $arrayElemAt: ["$seller.name", 0] }, null],
          },
          listingTitle: {
            $ifNull: [{ $arrayElemAt: ["$listing.title", 0] }, null],
          },
          rating: { $ifNull: ["$rating", 0] },
          comment: { $ifNull: ["$comment", ""] },
          createdAt: 1,
        },
      },
    ])
    .toArray();
}

// Removes a review permanently.
export async function deleteReview(reviewId) {
  const result = await getDB()
    .collection("reviews")
    .deleteOne({ _id: reviewId });
  return result.deletedCount === 1;
}
