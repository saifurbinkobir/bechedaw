import { getDB } from "../../config/db.js";

function toListing(listing, categoryName = null) {
  return {
    id: listing._id.toString(),
    title: listing.title ?? "",
    description: listing.description ?? "",
    images: Array.isArray(listing.images) ? listing.images : [],
    price: listing.price ?? 0,
    categoryId: listing.categoryId?.toString() ?? null,
    categoryName,
    condition: listing.condition ?? null,
    location: listing.location ?? "",
    status: listing.status ?? "pending",
    isDeleted: listing.isDeleted === true,
    isFeatured: listing.isFeatured === true,
    views: listing.views ?? 0,
    createdAt: listing.createdAt ?? null,
    updatedAt: listing.updatedAt ?? null,
  };
}

export async function listSellerListings(sellerId) {
  const listings = await getDB()
    .collection("listings")
    .aggregate([
      { $match: { sellerId } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: "categories",
          localField: "categoryId",
          foreignField: "_id",
          as: "category",
        },
      },
      {
        $project: {
          _id: 1,
          title: 1,
          description: 1,
          images: 1,
          price: 1,
          categoryId: 1,
          categoryName: { $ifNull: [{ $arrayElemAt: ["$category.name", 0] }, null] },
          condition: 1,
          location: 1,
          status: 1,
          isDeleted: 1,
          isFeatured: 1,
          views: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      },
    ])
    .toArray();

  return listings.map((listing) => toListing(listing, listing.categoryName));
}

export async function findSellerListing(sellerId, listingId) {
  const listing = await getDB()
    .collection("listings")
    .findOne({ _id: listingId, sellerId, isDeleted: { $ne: true } });

  if (!listing) return null;

  const category = listing.categoryId
    ? await getDB()
        .collection("categories")
        .findOne({ _id: listing.categoryId }, { projection: { name: 1 } })
    : null;

  return toListing(listing, category?.name ?? null);
}

export async function findActiveCategory(categoryId) {
  return getDB()
    .collection("categories")
    .findOne({ _id: categoryId, isActive: { $ne: false } }, { projection: { _id: 1 } });
}

export async function listActiveCategories() {
  const categories = await getDB()
    .collection("categories")
    .find(
      { isActive: { $ne: false } },
      { projection: { name: 1, description: 1, image: 1 } }
    )
    .sort({ name: 1, _id: 1 })
    .toArray();

  return categories.map((category) => ({
    id: category._id.toString(),
    name: category.name ?? "",
    description: category.description ?? "",
    image: category.image ?? null,
  }));
}

export async function createSellerListing(sellerId, values) {
  const now = new Date();
  const listing = {
    ...values,
    sellerId,
    status: "pending",
    isFeatured: false,
    isDeleted: false,
    views: 0,
    createdAt: now,
    updatedAt: now,
  };
  const result = await getDB().collection("listings").insertOne(listing);
  return toListing({ ...listing, _id: result.insertedId });
}

export async function updateSellerListing(sellerId, listingId, values) {
  const db = getDB();
  const existing = await db.collection("listings").findOne({
    _id: listingId,
    sellerId,
    isDeleted: { $ne: true },
  });
  if (!existing) return { ok: false, reason: "not_found" };

  const hasConfirmedOrders = await db.collection("orders").countDocuments({
    listingId,
    status: { $in: ["confirmed", "shipped", "delivered"] },
  });
  if (hasConfirmedOrders > 0) return { ok: false, reason: "has_confirmed_orders" };

  const updated = await db.collection("listings").findOneAndUpdate(
    { _id: listingId, sellerId, isDeleted: { $ne: true } },
    { $set: { ...values, status: "pending", updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  return updated ? { ok: true, listing: toListing(updated) } : { ok: false, reason: "not_found" };
}

export async function deleteSellerListing(sellerId, listingId) {
  const db = getDB();
  const listing = await db.collection("listings").findOne({
    _id: listingId,
    sellerId,
    isDeleted: { $ne: true },
  });
  if (!listing) return { ok: false, reason: "not_found" };

  const hasOrders = await db.collection("orders").countDocuments({ listingId });
  if (hasOrders > 0) {
    await db.collection("listings").updateOne(
      { _id: listingId, sellerId, isDeleted: { $ne: true } },
      { $set: { isDeleted: true, updatedAt: new Date() } }
    );
    return { ok: true, archived: true };
  }

  const result = await db.collection("listings").deleteOne({ _id: listingId, sellerId });
  return { ok: result.deletedCount === 1, archived: false };
}
