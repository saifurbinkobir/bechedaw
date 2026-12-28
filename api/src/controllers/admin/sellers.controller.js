import { ObjectId } from "mongodb";
import { createNotification } from "../../models/user/notifications.model.js";
import {
  SELLER_STATUSES,
  findSellerById,
  getSellerListings,
  getSellerSales,
  listPendingSellerApplications,
  listSellers,
  reviewSellerApplication,
  setSellerBanned,
  setSellerStatus,
} from "../../models/admin/sellers.model.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const ACTIVE_LISTING_STATUSES = ["active", "approved"];

function parseId(value) {
  const id = typeof value === "string" ? value : "";
  return OBJECT_ID_PATTERN.test(id) ? new ObjectId(id) : null;
}

// Handles GET /api/admin/sellers?status=&search=
export async function getSellers(req, res, next) {
  try {
    const status =
      typeof req.query.status === "string" ? req.query.status.trim() : "";
    const search =
      typeof req.query.search === "string" ? req.query.search : "";

    if (status && !SELLER_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "status must be pending, approved, or rejected.",
      });
    }

    const sellers = await listSellers({ status, search });

    return res.status(200).json({
      success: true,
      data: { sellers, total: sellers.length },
    });
  } catch (error) {
    return next(error);
  }
}

// Handles GET /api/admin/sellers/:id
export async function getSellerDetails(req, res, next) {
  try {
    const sellerId = parseId(req.params.id);
    if (!sellerId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid seller id." });
    }

    const seller = await findSellerById(sellerId);
    if (!seller) {
      return res
        .status(404)
        .json({ success: false, message: "Seller not found." });
    }

    const [listings, sales] = await Promise.all([
      getSellerListings(sellerId),
      getSellerSales(sellerId),
    ]);

    const revenue = sales
      .filter((sale) => sale.paymentStatus === "paid")
      .reduce((total, sale) => total + (Number(sale.amount) || 0), 0);

    return res.status(200).json({
      success: true,
      data: {
        seller,
        listings,
        sales,
        stats: {
          totalListings: listings.length,
          activeListings: listings.filter((listing) =>
            ACTIVE_LISTING_STATUSES.includes(listing.status)
          ).length,
          totalSales: sales.length,
          totalRevenue: Math.round(revenue * 100) / 100,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

// Handles PATCH /api/admin/sellers/:id/status with { sellerStatus }.
export async function updateSellerStatus(req, res, next) {
  try {
    const sellerId = parseId(req.params.id);
    if (!sellerId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid seller id." });
    }

    const status = req.body?.sellerStatus;
    if (status !== "approved" && status !== "rejected") {
      return res.status(400).json({
        success: false,
        message: "sellerStatus must be approved or rejected.",
      });
    }

    const seller = await setSellerStatus(sellerId, status);
    if (!seller) {
      return res
        .status(404)
        .json({ success: false, message: "Seller not found." });
    }

    return res.status(200).json({ success: true, data: { seller } });
  } catch (error) {
    return next(error);
  }
}

// Handles PATCH /api/admin/sellers/:id/ban with { isBanned: boolean }.
export async function updateSellerBan(req, res, next) {
  try {
    const sellerId = parseId(req.params.id);
    if (!sellerId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid seller id." });
    }

    const isBanned = req.body?.isBanned;
    if (typeof isBanned !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isBanned must be true or false.",
      });
    }

    const seller = await setSellerBanned(sellerId, isBanned);
    if (!seller) {
      return res
        .status(404)
        .json({ success: false, message: "Seller not found." });
    }

    return res.status(200).json({ success: true, data: { seller } });
  } catch (error) {
    return next(error);
  }
}

// Handles GET /api/admin/seller-applications
export async function getSellerApplications(req, res, next) {
  try {
    const applications = await listPendingSellerApplications();

    return res.status(200).json({
      success: true,
      data: { applications, total: applications.length },
    });
  } catch (error) {
    return next(error);
  }
}

// Handles PATCH /api/admin/seller-applications/:id with { status }.
export async function updateSellerApplication(req, res, next) {
  try {
    const applicationId = parseId(req.params.id);
    if (!applicationId) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid application id." });
    }

    const status = req.body?.status;
    if (status !== "approved" && status !== "rejected") {
      return res.status(400).json({
        success: false,
        message: "status must be approved or rejected.",
      });
    }

    const result = await reviewSellerApplication(applicationId, status);
    if (!result.ok && result.reason === "not_found") {
      return res
        .status(404)
        .json({ success: false, message: "Seller application not found." });
    }
    if (!result.ok) {
      return res.status(409).json({
        success: false,
        message: "This application has already been reviewed.",
      });
    }

    if (result.application?.userId) {
      const approved = status === "approved";
      await createNotification({
        recipientId: new ObjectId(result.application.userId),
        type: approved ? "seller_application_approved" : "seller_application_rejected",
        title: approved ? "Seller application approved" : "Seller application not approved",
        message: approved
          ? "Your seller application was approved. Seller tools are now available."
          : "Your seller application was rejected. Visit your application page for details.",
        resourceType: "seller_application",
        resourceId: applicationId,
      });
    }

    return res
      .status(200)
      .json({ success: true, data: { application: result.application } });
  } catch (error) {
    return next(error);
  }
}
