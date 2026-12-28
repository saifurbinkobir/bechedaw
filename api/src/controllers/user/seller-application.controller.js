import {
  createUserSellerApplication,
  getUserSellerApplication,
} from "../../models/user/seller-application.model.js";

function isValidDocumentUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && Boolean(url.host);
  } catch {
    return false;
  }
}

export async function getUserApplicationHandler(req, res, next) {
  try {
    const application = await getUserSellerApplication(req.userAccount._id);
    return res.status(200).json({ success: true, data: { application } });
  } catch (error) {
    return next(error);
  }
}

export async function submitUserApplicationHandler(req, res, next) {
  try {
    if (req.userAccount.role !== "user") {
      return res.status(409).json({
        success: false,
        message: "Only buyer accounts can submit a seller application.",
      });
    }

    const body = req.body ?? {};
    const businessName = typeof body.businessName === "string" ? body.businessName.trim() : "";
    const businessDescription = typeof body.businessDescription === "string"
      ? body.businessDescription.trim()
      : "";
    const nidOrDocument = typeof body.nidOrDocument === "string" ? body.nidOrDocument.trim() : "";
    const errors = {};

    if (!businessName) errors.businessName = "Business name is required.";
    else if (businessName.length > 120) errors.businessName = "Business name must be 120 characters or fewer.";
    if (businessDescription.length > 2000) {
      errors.businessDescription = "Business description must be 2000 characters or fewer.";
    }
    if (!nidOrDocument || !isValidDocumentUrl(nidOrDocument)) {
      errors.nidOrDocument = "Provide a valid document URL.";
    }
    if (Object.keys(errors).length) {
      return res.status(400).json({
        success: false,
        message: Object.values(errors)[0],
        errors,
      });
    }

    const result = await createUserSellerApplication(req.userAccount._id, {
      businessName,
      businessDescription,
      nidOrDocument,
    });
    if (!result.ok) {
      return res.status(409).json({
        success: false,
        message: "A seller application already exists for this account.",
      });
    }
    return res.status(201).json({
      success: true,
      data: { application: result.application },
    });
  } catch (error) {
    return next(error);
  }
}
