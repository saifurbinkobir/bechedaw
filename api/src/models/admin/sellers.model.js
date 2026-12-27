import { getDB } from "../../config/db.js";

const MAX_SEARCH_LENGTH = 100;

export const SELLER_STATUSES = ["pending", "approved", "rejected"];

// Only these fields are ever returned to the admin dashboard.
const SELLER_PROJECTION = {
  name: 1,
  email: 1,
  profileImage: 1,
  phone: 1,
  businessName: 1,
  businessDescription: 1,
  sellerStatus: 1,
  isBanned: 1,
  createdAt: 1,
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toSeller(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name ?? "",
    email: doc.email ?? "",
    profileImage: doc.profileImage ?? null,
    phone: doc.phone ?? null,
    businessName: doc.businessName ?? "",
    businessDescription: doc.businessDescription ?? "",
    sellerStatus: doc.sellerStatus ?? "pending",
    isBanned: doc.isBanned === true,
    createdAt: doc.createdAt ?? null,
  };
}

function toApplication(doc, user) {
  return {
    id: doc._id.toString(),
    userId: doc.userId ? doc.userId.toString() : null,
    applicantName: user?.name ?? "",
    applicantEmail: user?.email ?? "",
    businessName: doc.businessName ?? "",
    businessDescription: doc.businessDescription ?? "",
    nidOrDocument: doc.nidOrDocument ?? "",
    status: doc.status ?? "pending",
    createdAt: doc.createdAt ?? null,
  };
}

// Lists seller accounts, optionally filtered by sellerStatus and a search term
// that matches name, email, or business name.
export async function listSellers({ status, search } = {}) {
  const filter = { role: "seller" };

  if (SELLER_STATUSES.includes(status)) {
    filter.sellerStatus = status;
  }

  const term =
    typeof search === "string" ? search.trim().slice(0, MAX_SEARCH_LENGTH) : "";

  if (term) {
    const pattern = new RegExp(escapeRegex(term), "i");
    filter.$or = [
      { name: pattern },
      { email: pattern },
      { businessName: pattern },
    ];
  }

  const sellers = await getDB()
    .collection("user")
    .find(filter, { projection: SELLER_PROJECTION })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return sellers.map(toSeller);
}

// Finds a single seller account by its ObjectId.
export async function findSellerById(sellerId) {
  const seller = await getDB()
    .collection("user")
    .findOne(
      { _id: sellerId, role: "seller" },
      { projection: SELLER_PROJECTION }
    );

  return seller ? toSeller(seller) : null;
}

// Updates the approval status of a seller account.
export async function setSellerStatus(sellerId, sellerStatus) {
  const seller = await getDB()
    .collection("user")
    .findOneAndUpdate(
      { _id: sellerId, role: "seller" },
      { $set: { sellerStatus, updatedAt: new Date() } },
      { returnDocument: "after", projection: SELLER_PROJECTION }
    );

  return seller ? toSeller(seller) : null;
}

// Bans or unbans a seller account.
export async function setSellerBanned(sellerId, isBanned) {
  const seller = await getDB()
    .collection("user")
    .findOneAndUpdate(
      { _id: sellerId, role: "seller" },
      { $set: { isBanned, updatedAt: new Date() } },
      { returnDocument: "after", projection: SELLER_PROJECTION }
    );

  return seller ? toSeller(seller) : null;
}

// Listings owned by a seller, newest first.
export async function getSellerListings(sellerId) {
  return getDB()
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
          _id: 0,
          id: { $toString: "$_id" },
          title: { $ifNull: ["$title", "Untitled listing"] },
          price: { $ifNull: ["$price", 0] },
          status: { $ifNull: ["$status", "pending"] },
          isFeatured: { $eq: ["$isFeatured", true] },
          views: { $ifNull: ["$views", 0] },
          categoryName: {
            $ifNull: [{ $arrayElemAt: ["$category.name", 0] }, null],
          },
          createdAt: 1,
        },
      },
    ])
    .toArray();
}

// Orders received by a seller, newest first, with listing and buyer names.
export async function getSellerSales(sellerId) {
  return getDB()
    .collection("orders")
    .aggregate([
      { $match: { sellerId } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: "listings",
          localField: "listingId",
          foreignField: "_id",
          as: "listing",
        },
      },
      {
        $lookup: {
          from: "user",
          localField: "buyerId",
          foreignField: "_id",
          as: "buyer",
        },
      },
      {
        $project: {
          _id: 0,
          id: { $toString: "$_id" },
          listingTitle: {
            $ifNull: [{ $arrayElemAt: ["$listing.title", 0] }, null],
          },
          buyerName: { $ifNull: [{ $arrayElemAt: ["$buyer.name", 0] }, null] },
          buyerEmail: {
            $ifNull: [{ $arrayElemAt: ["$buyer.email", 0] }, null],
          },
          amount: { $ifNull: ["$amount", 0] },
          status: { $ifNull: ["$status", "pending"] },
          paymentStatus: { $ifNull: ["$paymentStatus", "unpaid"] },
          createdAt: 1,
        },
      },
    ])
    .toArray();
}

// Pending seller applications from the upgrade flow, with applicant info.
export async function listPendingSellerApplications() {
  const db = getDB();
  const applications = await db
    .collection("sellerApplications")
    .find({ status: "pending" })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  const userIds = applications
    .map((application) => application.userId)
    .filter(Boolean);

  const users = userIds.length
    ? await db
        .collection("user")
        .find(
          { _id: { $in: userIds } },
          { projection: { name: 1, email: 1 } }
        )
        .toArray()
    : [];

  const userMap = new Map(users.map((user) => [user._id.toString(), user]));

  return applications.map((application) =>
    toApplication(
      application,
      userMap.get(application.userId ? application.userId.toString() : "")
    )
  );
}

// Approves or rejects a pending seller application.
// Approval promotes the applicant to an approved seller; rejection leaves the
// user account as it is.
export async function reviewSellerApplication(applicationId, decision) {
  const db = getDB();
  const existing = await db
    .collection("sellerApplications")
    .findOne({ _id: applicationId });

  if (!existing) {
    return { ok: false, reason: "not_found" };
  }

  if (existing.status !== "pending") {
    return { ok: false, reason: "not_pending" };
  }

  const now = new Date();
  const result = await db.collection("sellerApplications").updateOne(
    { _id: applicationId, status: "pending" },
    { $set: { status: decision, reviewedAt: now } }
  );

  if (result.modifiedCount === 0) {
    return { ok: false, reason: "not_pending" };
  }

  if (decision === "approved" && existing.userId) {
    await db.collection("user").updateOne(
      { _id: existing.userId },
      { $set: { role: "seller", sellerStatus: "approved", updatedAt: now } }
    );
  }

  const updated = await db
    .collection("sellerApplications")
    .findOne({ _id: applicationId });

  return { ok: true, application: toApplication(updated, null) };
}
