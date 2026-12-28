export const LISTING_CONDITIONS = ["new", "like-new", "used", "refurbished"];

const LISTING_FIELDS = [
  "title",
  "description",
  "categoryId",
  "condition",
  "price",
  "location",
  "images",
];

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.host);
  } catch {
    return false;
  }
}

export function validateListingBody(body, { partial = false } = {}) {
  const errors = {};
  const values = {};

  for (const field of LISTING_FIELDS) {
    if (partial && body[field] === undefined) continue;

    if (field === "title") {
      const value = typeof body.title === "string" ? body.title.trim() : "";
      if (!value) errors.title = "Listing title is required.";
      else if (value.length > 120) errors.title = "Title must be 120 characters or fewer.";
      else values.title = value;
    }

    if (field === "description") {
      const value = typeof body.description === "string" ? body.description.trim() : "";
      if (!value) errors.description = "Listing description is required.";
      else if (value.length > 5000) errors.description = "Description must be 5000 characters or fewer.";
      else values.description = value;
    }

    if (field === "categoryId") {
      if (typeof body.categoryId !== "string" || !/^[0-9a-fA-F]{24}$/.test(body.categoryId)) {
        errors.categoryId = "Choose a valid category.";
      } else {
        values.categoryId = body.categoryId;
      }
    }

    if (field === "condition") {
      if (!LISTING_CONDITIONS.includes(body.condition)) {
        errors.condition = "Choose a valid listing condition.";
      } else {
        values.condition = body.condition;
      }
    }

    if (field === "price") {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price <= 0 || price > 1000000000) {
        errors.price = "Price must be a positive amount.";
      } else {
        values.price = Math.round(price * 100) / 100;
      }
    }

    if (field === "location") {
      const value = typeof body.location === "string" ? body.location.trim() : "";
      if (!value) errors.location = "Location is required.";
      else if (value.length > 120) errors.location = "Location must be 120 characters or fewer.";
      else values.location = value;
    }

    if (field === "images") {
      if (
        !Array.isArray(body.images) ||
        body.images.length === 0 ||
        body.images.some((image) => typeof image !== "string" || !isHttpUrl(image.trim()))
      ) {
        errors.images = "Add at least one valid image URL.";
      } else {
        values.images = body.images.map((image) => image.trim());
      }
    }
  }

  return { errors, values };
}
