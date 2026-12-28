import { getDB } from "../../config/db.js";

let uniqueApplicationIndexPromise;

async function ensureUniqueApplicationIndex() {
  if (!uniqueApplicationIndexPromise) {
    uniqueApplicationIndexPromise = getDB()
      .collection("sellerApplications")
      .createIndex({ userId: 1 }, { unique: true, name: "unique_seller_application_user" })
      .catch((error) => {
        uniqueApplicationIndexPromise = undefined;
        throw error;
      });
  }
  return uniqueApplicationIndexPromise;
}

function toApplication(application) {
  return {
    id: application._id.toString(),
    businessName: application.businessName ?? "",
    businessDescription: application.businessDescription ?? "",
    nidOrDocument: application.nidOrDocument ?? "",
    status: application.status ?? "pending",
    createdAt: application.createdAt ?? null,
    reviewedAt: application.reviewedAt ?? null,
  };
}

export async function getUserSellerApplication(userId) {
  const application = await getDB()
    .collection("sellerApplications")
    .findOne({ userId }, { sort: { createdAt: -1, _id: -1 } });
  return application ? toApplication(application) : null;
}

export async function createUserSellerApplication(userId, values) {
  const collection = getDB().collection("sellerApplications");
  await ensureUniqueApplicationIndex();
  const existing = await collection.findOne({ userId }, { projection: { _id: 1 } });
  if (existing) return { ok: false, reason: "already_exists" };

  const application = {
    userId,
    ...values,
    status: "pending",
    createdAt: new Date(),
  };
  try {
    const result = await collection.insertOne(application);
    return { ok: true, application: toApplication({ _id: result.insertedId, ...application }) };
  } catch (error) {
    if (error?.code === 11000) return { ok: false, reason: "already_exists" };
    throw error;
  }
}
