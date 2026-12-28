import {
  getUserProfile,
  updateUserProfile,
} from "../../models/user/profile.model.js";

const PROFILE_FIELDS = ["name", "profileImage", "phone", "address"];
const PROFILE_LIMITS = { name: 120, profileImage: 500, phone: 40, address: 300 };

function isValidImageUrl(value) {
  if (value === null || value === "") return true;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && Boolean(url.host);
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
    if (field === "profileImage" && value === null) {
      values[field] = null;
      continue;
    }
    if (typeof value !== "string") {
      errors[field] = `${field} must be text.`;
      continue;
    }
    const trimmed = value.trim();
    if (field === "name" && !trimmed) {
      errors.name = "Name is required.";
    } else if (trimmed.length > PROFILE_LIMITS[field]) {
      errors[field] = `${field} must be ${PROFILE_LIMITS[field]} characters or fewer.`;
    } else if (field === "profileImage" && !isValidImageUrl(trimmed)) {
      errors.profileImage = "Profile image must be an http or https URL.";
    } else {
      values[field] = trimmed;
    }
  }
  return { errors, values };
}

export async function getUserProfileHandler(req, res, next) {
  try {
    const profile = await getUserProfile(req.userAccount._id);
    if (!profile) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.status(200).json({ success: true, data: { profile } });
  } catch (error) {
    return next(error);
  }
}

export async function updateUserProfileHandler(req, res, next) {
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
    const profile = await updateUserProfile(req.userAccount._id, values);
    if (!profile) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.status(200).json({ success: true, data: { profile } });
  } catch (error) {
    return next(error);
  }
}
