import { getDB } from "../../config/db.js";

// Only these fields are ever returned to the admin dashboard.
const PUBLIC_USER_PROJECTION = {
  name: 1,
  email: 1,
  profileImage: 1,
  phone: 1,
  address: 1,
  isBanned: 1,
  createdAt: 1,
};

const MAX_SEARCH_LENGTH = 100;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name ?? "",
    email: user.email ?? "",
    profileImage: user.profileImage ?? null,
    phone: user.phone ?? null,
    address: user.address ?? null,
    isBanned: user.isBanned === true,
    createdAt: user.createdAt ?? null,
  };
}

// All buyer accounts (role "user"), optionally filtered by name or email.
async function findUserRoleDocuments(filter, { many = true } = {}) {
  const db = getDB();
  const collection = db.collection("user");

  if (!many) {
    const user = await collection.findOne(filter, {
      projection: PUBLIC_USER_PROJECTION,
    });
    return user ? toPublicUser(user) : null;
  }

  const users = await collection
    .find(filter, { projection: PUBLIC_USER_PROJECTION })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return users.map(toPublicUser);
}

// Lists user-role accounts. `search` matches name or email, case-insensitively.
export async function listUsers(search = "") {
  const filter = { role: "user" };
  const term =
    typeof search === "string"
      ? search.trim().slice(0, MAX_SEARCH_LENGTH)
      : "";

  if (term) {
    const pattern = new RegExp(escapeRegex(term), "i");
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  return findUserRoleDocuments(filter);
}

// Finds a single user-role account by its ObjectId.
export async function findUserById(userId) {
  return findUserRoleDocuments(
    { _id: userId, role: "user" },
    { many: false }
  );
}

// Updates a user-role account and returns the updated public user, or null.
async function updateUserRoleDocument(userId, changes) {
  const db = getDB();
  const user = await db.collection("user").findOneAndUpdate(
    { _id: userId, role: "user" },
    { $set: changes },
    {
      returnDocument: "after",
      projection: PUBLIC_USER_PROJECTION,
    }
  );

  return user ? toPublicUser(user) : null;
}

// Bans or unbans a user-role account.
export async function setUserBanned(userId, isBanned) {
  return updateUserRoleDocument(userId, {
    isBanned,
    updatedAt: new Date(),
  });
}

// Promotes a user-role account to an approved seller.
export async function promoteUserToSeller(userId) {
  return updateUserRoleDocument(userId, {
    role: "seller",
    sellerStatus: "approved",
    updatedAt: new Date(),
  });
}

// Orders placed by the user as a buyer, newest first, with listing titles.
export async function getUserOrders(userId) {
  const db = getDB();

  return db
    .collection("orders")
    .aggregate([
      { $match: { buyerId: userId } },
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
        $project: {
          _id: 0,
          id: { $toString: "$_id" },
          listingTitle: {
            $ifNull: [{ $arrayElemAt: ["$listing.title", 0] }, null],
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
