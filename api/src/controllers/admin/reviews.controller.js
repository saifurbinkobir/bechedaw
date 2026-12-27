import { ObjectId } from "mongodb";
import { deleteReview, listReviews } from "../../models/admin/reviews.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function parseId(value) {
  const id = typeof value === "string" ? value : "";
  return OBJECT_ID_PATTERN.test(id) ? new ObjectId(id) : null;
}

// Handles GET /api/admin/reviews
export async function getReviews(req, res, next) {
  try {
    const reviews = await listReviews();

    return res.status(200).json({
      success: true,
      data: { reviews, total: reviews.length },
    });
  } catch (error) {
    return next(error);
  }
}

// Handles DELETE /api/admin/reviews/:id
export async function removeReview(req, res, next) {
  try {
    const reviewId = parseId(req.params.id);
    if (!reviewId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid review id." });
    }

    const deleted = await deleteReview(reviewId);
    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Review not found." });
    }

    return res.status(200).json({ success: true, data: { id: reviewId } });
  } catch (error) {
    return next(error);
  }
}
