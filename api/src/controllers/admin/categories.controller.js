import { ObjectId } from "mongodb";
import {
  createCategory,
  deleteCategory,
  findCategoryById,
  findCategoryByName,
  listCategories,
  updateCategory,
} from "../../models/admin/categories.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const NAME_MAX_LENGTH = 80;
const DESCRIPTION_MAX_LENGTH = 500;
const IMAGE_URL_MAX_LENGTH = 500;

function parseId(value) {
  const id = typeof value === "string" ? value : "";
  return OBJECT_ID_PATTERN.test(id) ? new ObjectId(id) : null;
}

function isValidImageUrl(value) {
  return (
    typeof value === "string" &&
    value.length <= IMAGE_URL_MAX_LENGTH &&
    /^https?:\/\/\S+$/i.test(value)
  );
}

// Validates the incoming category fields. When `partial` is true, only the
// fields present in the body are checked (used for updates).
function validateCategoryBody(body, { partial }) {
  const errors = {};
  const values = {};

  if (!partial || body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      errors.name = "Category name is required.";
    } else if (name.length > NAME_MAX_LENGTH) {
      errors.name = `Category name must be ${NAME_MAX_LENGTH} characters or fewer.`;
    } else {
      values.name = name;
    }
  }

  if (!partial || body.description !== undefined) {
    const description =
      typeof body.description === "string" ? body.description.trim() : "";
    if (description.length > DESCRIPTION_MAX_LENGTH) {
      errors.description = `Description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer.`;
    } else {
      values.description = description;
    }
  }

  if (!partial || body.image !== undefined) {
    const image = typeof body.image === "string" ? body.image.trim() : "";
    if (!isValidImageUrl(image)) {
      errors.image = "A valid image URL is required.";
    } else {
      values.image = image;
    }
  }

  if (!partial || body.isActive !== undefined) {
    if (body.isActive === undefined && !partial) {
      values.isActive = true;
    } else if (typeof body.isActive !== "boolean") {
      errors.isActive = "isActive must be true or false.";
    } else {
      values.isActive = body.isActive;
    }
  }

  return { errors, values };
}

// Handles GET /api/admin/categories
export async function getCategories(req, res, next) {
  try {
    const categories = await listCategories();

    return res.status(200).json({
      success: true,
      data: { categories, total: categories.length },
    });
  } catch (error) {
    return next(error);
  }
}

// Handles POST /api/admin/categories
export async function createCategoryHandler(req, res, next) {
  try {
    const body = req.body ?? {};
    const { errors, values } = validateCategoryBody(body, { partial: false });

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: Object.values(errors)[0],
        errors,
      });
    }

    const duplicate = await findCategoryByName(values.name);
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "A category with this name already exists.",
      });
    }

    const category = await createCategory(values);
    return res.status(201).json({ success: true, data: { category } });
  } catch (error) {
    return next(error);
  }
}

// Handles PATCH /api/admin/categories/:id
export async function updateCategoryHandler(req, res, next) {
  try {
    const categoryId = parseId(req.params.id);
    if (!categoryId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid category id." });
    }

    const body = req.body ?? {};
    const allowedKeys = ["name", "description", "image", "isActive"];
    const hasField = allowedKeys.some((key) => body[key] !== undefined);
    if (!hasField) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one field to update.",
      });
    }

    const { errors, values } = validateCategoryBody(body, { partial: true });
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: Object.values(errors)[0],
        errors,
      });
    }

    if (values.name) {
      const duplicate = await findCategoryByName(values.name, categoryId);
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "A category with this name already exists.",
        });
      }
    }

    const category = await updateCategory(categoryId, values);
    if (!category) {
      return res
        .status(404)
        .json({ success: false, message: "Category not found." });
    }

    return res.status(200).json({ success: true, data: { category } });
  } catch (error) {
    return next(error);
  }
}

// Handles DELETE /api/admin/categories/:id
export async function deleteCategoryHandler(req, res, next) {
  try {
    const categoryId = parseId(req.params.id);
    if (!categoryId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid category id." });
    }

    const existing = await findCategoryById(categoryId);
    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Category not found." });
    }

    const result = await deleteCategory(categoryId);
    if (!result.ok && result.reason === "has_listings") {
      return res.status(409).json({
        success: false,
        message: "This category has listings attached and cannot be deleted.",
      });
    }
    if (!result.ok) {
      return res
        .status(404)
        .json({ success: false, message: "Category not found." });
    }

    return res.status(200).json({ success: true, data: { id: categoryId } });
  } catch (error) {
    return next(error);
  }
}
