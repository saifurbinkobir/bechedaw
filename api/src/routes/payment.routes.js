import express from "express";
import { stripeCheckoutReturnHandler } from "../controllers/user/checkout.controller.js";

const router = express.Router();

router.get("/stripe/callback", stripeCheckoutReturnHandler);

export default router;
