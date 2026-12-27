import { getOverviewStats } from "../../models/admin/overview.model.js";

// Handles GET /api/admin/overview.
export async function getOverview(req, res, next) {
  try {
    const data = await getOverviewStats();
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}
