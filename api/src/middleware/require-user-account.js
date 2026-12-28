import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export async function requireUserAccount(req, res, next) {
  const id = typeof req.params.userId === "string" ? req.params.userId : "";
  if (!OBJECT_ID_PATTERN.test(id)) {
    return res.status(400).json({ success: false, message: "Invalid user id." });
  }

  try {
    const user = await getDB().collection("user").findOne(
      { _id: new ObjectId(id) },
      { projection: { name: 1, email: 1, role: 1, isBanned: 1 } }
    );

    if (!user || !["user", "seller"].includes(user.role)) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    if (user.isBanned === true) {
      return res.status(403).json({ success: false, message: "This account is unavailable." });
    }

    req.userAccount = user;
    return next();
  } catch (error) {
    return next(error);
  }
}
