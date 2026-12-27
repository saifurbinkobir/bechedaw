import {
  TRANSACTION_STATUSES,
  getTransactionSummary,
  listTransactions,
} from "../../models/admin/transactions.model.js";

// Handles GET /api/admin/transactions?search=&status=
export async function getTransactions(req, res, next) {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : "";
    const status =
      typeof req.query.status === "string" ? req.query.status.trim() : "";

    if (status && !TRANSACTION_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction status filter.",
      });
    }

    const [transactions, summary] = await Promise.all([
      listTransactions({ search, status }),
      getTransactionSummary(),
    ]);

    return res.status(200).json({
      success: true,
      data: { transactions, total: transactions.length, summary },
    });
  } catch (error) {
    return next(error);
  }
}
