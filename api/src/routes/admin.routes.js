import express from "express";
import { getOverview } from "../controllers/admin.controller.js";
import {
  getUserDetails,
  getUsers,
  promoteUser,
  updateUserBan,
} from "../controllers/admin-users.controller.js";

const router = express.Router();

// Admin auth and role checks will be added in the security stage.
router.get("/overview", getOverview);
router.get("/users", getUsers);
router.get("/users/:id", getUserDetails);
router.patch("/users/:id/ban", updateUserBan);
router.patch("/users/:id/promote", promoteUser);

export default router;
