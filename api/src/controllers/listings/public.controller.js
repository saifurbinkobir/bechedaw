import { listPublicListings } from "../../models/listings/public.model.js";

export async function getPublicListings(req, res, next) {
  try {
    const listings = await listPublicListings();
    return res.status(200).json({
      success: true,
      data: { listings, total: listings.length },
    });
  } catch (error) {
    return next(error);
  }
}
