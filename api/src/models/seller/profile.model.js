import { getDB } from "../../config/db.js";

const PROFILE_PROJECTION = {
  name: 1,
  email: 1,
  profileImage: 1,
  phone: 1,
  address: 1,
  role: 1,
  sellerStatus: 1,
  businessName: 1,
  businessDescription: 1,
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
    sellerStatus: user.sellerStatus ?? "pending",
    businessName: user.businessName ?? "",
    businessDescription: user.businessDescription ?? "",
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null,
  };
}

export async function getSellerProfile(sellerId) {
  const user = await getDB()
    .collection("user")
    .findOne({ _id: sellerId }, { projection: PROFILE_PROJECTION });
  return user ? toProfile(user) : null;
}

export async function updateSellerProfile(sellerId, values) {
  const updates = { ...values, updatedAt: new Date() };
  if (typeof values.businessName === "string") {
    updates.name = values.businessName;
  }

  const user = await getDB()
    .collection("user")
    .findOneAndUpdate(
      { _id: sellerId, role: "seller", sellerStatus: "approved" },
      { $set: updates },
      { returnDocument: "after", projection: PROFILE_PROJECTION }
    );
  return user ? toProfile(user) : null;
}
