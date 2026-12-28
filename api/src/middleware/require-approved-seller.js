import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export async function requireApprovedSeller(req, res, next) {
  const id = typeof req.params.sellerId === "string" ? req.params.sellerId : "";
  if (!OBJECT_ID_PATTERN.test(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid seller id.",
    });
  }

  try {
    const seller = await getDB().collection("user").findOne(
      { _id: new ObjectId(id) },
      {
        projection: {
          name: 1,
          email: 1,
          role: 1,
          sellerStatus: 1,
          isBanned: 1,
        },
      }
    );

    if (!seller || seller.role !== "seller") {
      return res.status(404).json({
        success: false,
        message: "Seller not found.",
      });
    }

    if (seller.sellerStatus !== "approved" || seller.isBanned === true) {
      return res.status(403).json({
        success: false,
        message: "An approved seller account is required.",
      });
    }

    req.seller = seller;
    return next();
  } catch (error) {
    return next(error);
  }
}
