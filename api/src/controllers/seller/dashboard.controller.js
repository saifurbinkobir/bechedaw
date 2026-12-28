import { getSellerOverview } from "../../models/seller/dashboard.model.js";

export async function getSellerOverviewHandler(req, res, next) {
  try {
    const overview = await getSellerOverview(req.seller._id);
    return res.status(200).json({ success: true, data: overview });
  } catch (error) {
    return next(error);
  }
}
