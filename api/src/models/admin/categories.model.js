import { getDB } from "../../config/db.js";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toCategory(doc, listingCount) {
  return {
    id: doc._id.toString(),
    name: doc.name ?? "",
    description: doc.description ?? "",
    image: doc.image ?? null,
    isActive: doc.isActive !== false,
    listingCount: listingCount ?? 0,
    createdAt: doc.createdAt ?? null,
  };
}

// Lists all categories with how many listings reference each one.
export async function listCategories() {
  const categories = await getDB()
    .collection("categories")
    .aggregate([
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: "listings",
          localField: "_id",
          foreignField: "categoryId",
          as: "listings",
        },
      },
      { $addFields: { listingCount: { $size: "$listings" } } },
      { $project: { listings: 0 } },
    ])
    .toArray();

  return categories.map((category) =>
    toCategory(category, category.listingCount)
  );
}

// Finds a category by its ObjectId, with its listing count.
export async function findCategoryById(categoryId) {
  const db = getDB();
  const category = await db
    .collection("categories")
    .findOne({ _id: categoryId });

  if (!category) {
    return null;
  }

  const listingCount = await db
    .collection("listings")
    .countDocuments({ categoryId });

  return toCategory(category, listingCount);
}

// Finds a category with the same name (case-insensitive), optionally skipping an id.
export async function findCategoryByName(name, excludeId) {
  const filter = {
    name: { $regex: `^${escapeRegex(name)}$`, $options: "i" },
  };

  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const category = await getDB().collection("categories").findOne(filter);
  return category ? toCategory(category) : null;
}

export async function createCategory({ name, description, image, isActive }) {
  const doc = {
    name,
    description,
    image,
    isActive,
    createdAt: new Date(),
  };

  const result = await getDB().collection("categories").insertOne(doc);
  return toCategory({ ...doc, _id: result.insertedId }, 0);
}

export async function updateCategory(categoryId, changes) {
  const db = getDB();
  const category = await db
    .collection("categories")
    .findOneAndUpdate(
      { _id: categoryId },
      { $set: changes },
      { returnDocument: "after" }
    );

  if (!category) {
    return null;
  }

  const listingCount = await db
    .collection("listings")
    .countDocuments({ categoryId });

  return toCategory(category, listingCount);
}

// Deletes a category only when no listings reference it.
export async function deleteCategory(categoryId) {
  const db = getDB();
  const listingCount = await db
    .collection("listings")
    .countDocuments({ categoryId });

  if (listingCount > 0) {
    return { ok: false, reason: "has_listings" };
  }

  const result = await db
    .collection("categories")
    .deleteOne({ _id: categoryId });

  return result.deletedCount === 1
    ? { ok: true }
    : { ok: false, reason: "not_found" };
}
