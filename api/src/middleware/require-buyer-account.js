export function requireBuyerAccount(req, res, next) {
  if (req.userAccount?.role !== "user") {
    return res.status(403).json({
      success: false,
      message: "A buyer account is required to manage a wishlist.",
    });
  }

  return next();
}
