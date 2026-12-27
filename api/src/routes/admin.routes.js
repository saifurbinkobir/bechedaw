import express from "express";
import { getOverview } from "../controllers/admin.controller.js";

const router = express.Router();

// Admin auth and role checks will be added in the security stage.
router.get("/overview", getOverview);

export default router;
