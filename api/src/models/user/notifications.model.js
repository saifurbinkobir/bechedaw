import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

let notificationIndexPromise;

async function ensureNotificationIndex() {
  if (!notificationIndexPromise) {
    notificationIndexPromise = getDB()
      .collection("notifications")
      .createIndex(
        { recipientId: 1, createdAt: -1 },
        { name: "notifications_recipient_created" }
      )
      .catch((error) => {
        notificationIndexPromise = undefined;
        throw error;
      });
  }

  return notificationIndexPromise;
}

function toNotification(doc) {
  return {
    id: doc._id.toString(),
    type: doc.type,
    title: doc.title,
    message: doc.message,
    resourceType: doc.resourceType,
    resourceId: doc.resourceId?.toString() ?? null,
    context: doc.context ?? null,
    readAt: doc.readAt ?? null,
    createdAt: doc.createdAt,
  };
}

export async function createNotification(values) {
  await ensureNotificationIndex();
  const doc = {
    recipientId: values.recipientId,
    type: values.type,
    title: values.title,
    message: values.message,
    resourceType: values.resourceType,
    resourceId: values.resourceId ?? null,
    context: values.context ?? null,
    readAt: null,
    createdAt: new Date(),
  };
  const result = await getDB().collection("notifications").insertOne(doc);
  return toNotification({ _id: result.insertedId, ...doc });
}

export async function listUserNotifications(recipientId) {
  await ensureNotificationIndex();
  const collection = getDB().collection("notifications");
  const [docs, unreadCount] = await Promise.all([
    collection
      .find({ recipientId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(20)
      .toArray(),
    collection.countDocuments({ recipientId, readAt: null }),
  ]);

  return { notifications: docs.map(toNotification), unreadCount };
}

export async function markUserNotificationRead(recipientId, notificationId) {
  await ensureNotificationIndex();
  const collection = getDB().collection("notifications");
  const result = await collection.updateOne(
    { _id: notificationId, recipientId, readAt: null },
    { $set: { readAt: new Date() } }
  );

  if (result.matchedCount === 1) return { ok: true };

  const existing = await collection.findOne(
    { _id: notificationId, recipientId },
    { projection: { _id: 1 } }
  );
  return existing ? { ok: true } : { ok: false, reason: "not_found" };
}

export function parseNotificationObjectId(value) {
  return typeof value === "string" && /^[0-9a-fA-F]{24}$/.test(value)
    ? new ObjectId(value)
    : null;
}
