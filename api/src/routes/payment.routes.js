import express from "express";
import {
  stripeCheckoutCancelHandler,
  stripeCheckoutReturnHandler,
} from "../controllers/user/checkout.controller.js";

const router = express.Router();

router.get("/stripe/callback", stripeCheckoutReturnHandler);
router.get("/stripe/cancelled", stripeCheckoutCancelHandler);

export default router;
