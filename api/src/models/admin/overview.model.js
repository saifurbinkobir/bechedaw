import { getDB } from "../../config/db.js";

const TREND_MONTHS = 6;
const TREND_TIMEZONE = "Asia/Dhaka"; // UTC+6 all year, so no daylight saving shifts.

// Returns the last `count` months (oldest first) for the current month in Asia/Dhaka.
// Each item: { key: "YYYY-MM", label: "Mon YYYY" }.
function getRecentMonths(count) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TREND_TIMEZONE,
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date());

  const year = Number(parts.find((part) => part.type === "year").value);
  const month = Number(parts.find((part) => part.type === "month").value); // 1-12

  const months = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - i, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);

    months.push({ key, label });
  }

  return months;
}

// Total user-role accounts and seller accounts that are pending or approved.
async function getAccountStats(db) {
  const [stats] = await db
    .collection("user")
    .aggregate([
      { $match: { role: { $in: ["user", "seller"] } } },
      {
        $group: {
          _id: null,
          totalUsers: {
            $sum: { $cond: [{ $eq: ["$role", "user"] }, 1, 0] },
          },
          totalSellers: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$role", "seller"] },
                    { $in: ["$sellerStatus", ["pending", "approved"]] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      { $project: { _id: 0, totalUsers: 1, totalSellers: 1 } },
    ])
    .toArray();

  return stats || { totalUsers: 0, totalSellers: 0 };
}

// Listing distribution. "active" covers the approved/active statuses used by listings.
async function getListingStats(db) {
  const [stats] = await db
    .collection("listings")
    .aggregate([
      {
        $group: {
          _id: null,
          active: {
            $sum: {
              $cond: [{ $in: ["$status", ["active", "approved"]] }, 1, 0],
            },
          },
          pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
          sold: { $sum: { $cond: [{ $eq: ["$status", "sold"] }, 1, 0] } },
          rejected: {
            $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] },
          },
        },
      },
      {
        $project: {
          _id: 0,
          total: { $add: ["$active", "$pending", "$sold"] },
          active: 1,
          pending: 1,
          sold: 1,
          rejected: 1,
        },
      },
    ])
    .toArray();

  return stats || { total: 0, active: 0, pending: 0, sold: 0, rejected: 0 };
}

// All orders, with revenue summed only from paid orders.
async function getOrderStats(db) {
  const [stats] = await db
    .collection("orders")
    .aggregate([
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalRevenue: {
            $sum: {
              $cond: [
                { $eq: ["$paymentStatus", "paid"] },
                { $ifNull: ["$amount", 0] },
                0,
              ],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalOrders: 1,
          totalRevenue: { $round: ["$totalRevenue", 2] },
        },
      },
    ])
    .toArray();

  return stats || { totalOrders: 0, totalRevenue: 0 };
}

// Monthly counts of new listings and orders for the last 6 months, zero-filled.
async function getMonthlyTrends(db) {
  const months = getRecentMonths(TREND_MONTHS);
  const startDate = new Date(`${months[0].key}-01T00:00:00+06:00`);

  const pipeline = [
    { $match: { createdAt: { $gte: startDate } } },
    {
      $group: {
        _id: {
          $dateToString: {
            format: "%Y-%m",
            date: "$createdAt",
            timezone: TREND_TIMEZONE,
          },
        },
        count: { $sum: 1 },
      },
    },
  ];

  const [listingRows, orderRows] = await Promise.all([
    db.collection("listings").aggregate(pipeline).toArray(),
    db.collection("orders").aggregate(pipeline).toArray(),
  ]);

  const listingCounts = new Map(listingRows.map((row) => [row._id, row.count]));
  const orderCounts = new Map(orderRows.map((row) => [row._id, row.count]));

  return months.map(({ key, label }) => ({
    month: key,
    label,
    listings: listingCounts.get(key) || 0,
    orders: orderCounts.get(key) || 0,
  }));
}

// Aggregated statistics for GET /api/admin/overview.
export async function getOverviewStats() {
  const db = getDB();

  const [accountStats, listingStats, orderStats, monthlyTrends] =
    await Promise.all([
      getAccountStats(db),
      getListingStats(db),
      getOrderStats(db),
      getMonthlyTrends(db),
    ]);

  return {
    totalUsers: accountStats.totalUsers,
    totalSellers: accountStats.totalSellers,
    totalListings: listingStats,
    totalOrders: orderStats.totalOrders,
    totalRevenue: orderStats.totalRevenue,
    monthlyTrends,
  };
}
