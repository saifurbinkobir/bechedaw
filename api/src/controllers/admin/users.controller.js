import { ObjectId } from "mongodb";
import {
  findUserById,
  getUserOrders,
  listUsers,
  promoteUserToSeller,
  setUserBanned,
} from "../../models/admin/users.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function parseUserId(value) {
  const id = typeof value === "string" ? value : "";
  return OBJECT_ID_PATTERN.test(id) ? new ObjectId(id) : null;
}

function invalidUserId(res) {
  return res.status(400).json({ success: false, message: "Invalid user id." });
}

function userNotFound(res) {
  return res.status(404).json({ success: false, message: "User not found." });
}

// Handles GET /api/admin/users?search=
export async function getUsers(req, res, next) {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const users = await listUsers(search);

    return res.status(200).json({
      success: true,
      data: { users, total: users.length },
    });
  } catch (error) {
    return next(error);
  }
}

// Handles GET /api/admin/users/:id
export async function getUserDetails(req, res, next) {
  try {
    const userId = parseUserId(req.params.id);
    if (!userId) return invalidUserId(res);

    const user = await findUserById(userId);
    if (!user) return userNotFound(res);

    const orders = await getUserOrders(userId);

    return res.status(200).json({ success: true, data: { user, orders } });
  } catch (error) {
    return next(error);
  }
}

// Handles PATCH /api/admin/users/:id/ban with { isBanned: boolean }.
export async function updateUserBan(req, res, next) {
  try {
    const userId = parseUserId(req.params.id);
    if (!userId) return invalidUserId(res);

    const body = req.body ?? {};
    if (typeof body.isBanned !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isBanned must be true or false.",
      });
    }

    const user = await setUserBanned(userId, body.isBanned);
    if (!user) return userNotFound(res);

    return res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    return next(error);
  }
}

// Handles PATCH /api/admin/users/:id/promote
export async function promoteUser(req, res, next) {
  try {
    const userId = parseUserId(req.params.id);
    if (!userId) return invalidUserId(res);

    const user = await promoteUserToSeller(userId);
    if (!user) return userNotFound(res);

    return res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    return next(error);
  }
}
