export function requireUserAccount(req, res, next) {
  const user = req.authAccount;
  if (!user) {
    return res.status(401).json({ success: false, message: "Authentication is required." });
  }
  if (req.params.userId !== req.authUserId) {
    return res.status(403).json({ success: false, message: "You cannot access another account." });
  }
  if (!["user", "seller"].includes(user.role)) {
    return res.status(403).json({ success: false, message: "A buyer or seller account is required." });
  }

  req.userAccount = user;
  return next();
}
