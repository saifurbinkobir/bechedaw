import { getDB } from "../../config/db.js";

const PROFILE_PROJECTION = {
  name: 1,
  email: 1,
  profileImage: 1,
  phone: 1,
  address: 1,
  role: 1,
  createdAt: 1,
  updatedAt: 1,
};

function toProfile(user) {
  return {
    id: user._id.toString(),
    name: user.name ?? "",
    email: user.email ?? "",
    profileImage: user.profileImage ?? null,
    phone: user.phone ?? "",
    address: user.address ?? "",
    role: user.role,
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null,
  };
}

export async function getUserProfile(userId) {
  const user = await getDB()
    .collection("user")
    .findOne({ _id: userId }, { projection: PROFILE_PROJECTION });
  return user ? toProfile(user) : null;
}

export async function updateUserProfile(userId, values) {
  const user = await getDB()
    .collection("user")
    .findOneAndUpdate(
      { _id: userId, role: { $in: ["user", "seller"] }, isBanned: { $ne: true } },
      { $set: { ...values, updatedAt: new Date() } },
      { returnDocument: "after", projection: PROFILE_PROJECTION }
    );
  return user ? toProfile(user) : null;
}
