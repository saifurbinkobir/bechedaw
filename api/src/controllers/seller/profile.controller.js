import {
  getSellerProfile,
  updateSellerProfile,
} from "../../models/seller/profile.model.js";

const PROFILE_FIELDS = ["businessName", "businessDescription", "phone", "address", "profileImage"];

function validImageUrl(value) {
  if (value === null || value === "") return true;
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.host);
  } catch {
    return false;
  }
}

function validateProfile(body) {
  const errors = {};
  const values = {};

  for (const field of PROFILE_FIELDS) {
    if (body[field] === undefined) continue;
    const value = body[field];
    if (typeof value !== "string") {
      errors[field] = `${field} must be text.`;
      continue;
    }

    const trimmed = value.trim();
    const limits = {
      businessName: 120,
      businessDescription: 2000,
      phone: 40,
      address: 300,
      profileImage: 500,
    };
    if (trimmed.length > limits[field]) {
      errors[field] = `${field} must be ${limits[field]} characters or fewer.`;
    } else if (field === "profileImage" && !validImageUrl(trimmed)) {
      errors.profileImage = "Profile image must be an http or https URL.";
    } else {
      values[field] = trimmed;
    }
  }

  return { errors, values };
}

export async function getSellerProfileHandler(req, res, next) {
  try {
    const profile = await getSellerProfile(req.seller._id);
    if (!profile) {
      return res.status(404).json({ success: false, message: "Seller not found." });
    }
    return res.status(200).json({ success: true, data: { profile } });
  } catch (error) {
    return next(error);
  }
}

export async function updateSellerProfileHandler(req, res, next) {
  try {
    const body = req.body ?? {};
    if (!PROFILE_FIELDS.some((field) => body[field] !== undefined)) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one profile field to update.",
      });
    }

    const { errors, values } = validateProfile(body);
    if (Object.keys(errors).length) {
      return res.status(400).json({
        success: false,
        message: Object.values(errors)[0],
        errors,
      });
    }

    const profile = await updateSellerProfile(req.seller._id, values);
    if (!profile) {
      return res.status(404).json({ success: false, message: "Seller not found." });
    }
    return res.status(200).json({ success: true, data: { profile } });
  } catch (error) {
    return next(error);
  }
}
