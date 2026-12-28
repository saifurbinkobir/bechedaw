import { listPublicCategories } from "../../models/categories/public.model.js";

export async function getPublicCategories(req, res, next) {
  try {
    const categories = await listPublicCategories();
    return res.status(200).json({
      success: true,
      data: { categories, total: categories.length },
    });
  } catch (error) {
    return next(error);
  }
}
