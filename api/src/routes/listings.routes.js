import express from "express";
import { getPublicListings } from "../controllers/listings/public.controller.js";

const router = express.Router();

router.get("/", getPublicListings);

export default router;
