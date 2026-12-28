export function requireApprovedSeller(req, res, next) {
  const seller = req.authAccount;
  if (!seller) {
    return res.status(401).json({
      success: false,
      message: "Authentication is required.",
    });
  }
  if (req.params.sellerId !== req.authUserId) {
    return res.status(403).json({
      success: false,
      message: "You cannot access another seller account.",
    });
  }
  if (seller.role !== "seller" || seller.sellerStatus !== "approved") {
    return res.status(403).json({
      success: false,
      message: "An approved seller account is required.",
    });
  }

  req.seller = seller;
  return next();
}
