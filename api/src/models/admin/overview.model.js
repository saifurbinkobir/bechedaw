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

// Monthly listing, order, and paid-revenue trends for the last 6 months.
async function getMonthlyTrends(db) {
  const months = getRecentMonths(TREND_MONTHS);
  const startDate = new Date(`${months[0].key}-01T00:00:00+06:00`);

  const listingPipeline = [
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
        listings: { $sum: 1 },
      },
    },
  ];

  const orderPipeline = [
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
        orders: { $sum: 1 },
        revenue: {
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
    { $project: { _id: 1, orders: 1, revenue: { $round: ["$revenue", 2] } } },
  ];

  const [listingRows, orderRows] = await Promise.all([
    db.collection("listings").aggregate(listingPipeline).toArray(),
    db.collection("orders").aggregate(orderPipeline).toArray(),
  ]);

  const listingCounts = new Map(listingRows.map((row) => [row._id, row.listings]));
  const orderStats = new Map(orderRows.map((row) => [row._id, row]));

  return months.map(({ key, label }) => ({
    month: key,
    label,
    listings: listingCounts.get(key) || 0,
    orders: orderStats.get(key)?.orders || 0,
    revenue: orderStats.get(key)?.revenue || 0,
  }));
}

// Counts listings per category in MongoDB and returns the five largest groups.
async function getPopularCategories(db) {
  const categories = await db
    .collection("categories")
    .aggregate([
      {
        $lookup: {
          from: "listings",
          let: { categoryId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$categoryId", "$$categoryId"] },
                    { $ne: ["$isDeleted", true] },
                  ],
                },
              },
            },
            { $count: "count" },
          ],
          as: "listingStats",
        },
      },
      {
        $project: {
          _id: 0,
          categoryId: { $toString: "$_id" },
          name: { $ifNull: ["$name", ""] },
          listingCount: {
            $ifNull: [{ $arrayElemAt: ["$listingStats.count", 0] }, 0],
          },
        },
      },
      { $sort: { listingCount: -1, name: 1 } },
      { $limit: 5 },
    ])
    .toArray();

  return categories;
}

// Current pending count plus monthly approval/rejection decisions by reviewedAt.
async function getSellerApplicationStats(db) {
  const months = getRecentMonths(TREND_MONTHS);
  const startDate = new Date(`${months[0].key}-01T00:00:00+06:00`);

  const [pendingRows, decisionRows] = await Promise.all([
    db
      .collection("sellerApplications")
      .aggregate([
        { $match: { status: "pending" } },
        { $group: { _id: null, count: { $sum: 1 } } },
        { $project: { _id: 0, count: 1 } },
      ])
      .toArray(),
    db
      .collection("sellerApplications")
      .aggregate([
        {
          $match: {
            reviewedAt: { $gte: startDate },
            status: { $in: ["approved", "rejected"] },
          },
        },
        {
          $group: {
            _id: {
              month: {
                $dateToString: {
                  format: "%Y-%m",
                  date: "$reviewedAt",
                  timezone: TREND_TIMEZONE,
                },
              },
              status: "$status",
            },
            count: { $sum: 1 },
          },
        },
        { $project: { _id: 0, month: "$_id.month", status: "$_id.status", count: 1 } },
      ])
      .toArray(),
  ]);

  const decisionsByMonth = new Map();
  for (const row of decisionRows) {
    const counts = decisionsByMonth.get(row.month) ?? { approved: 0, rejected: 0 };
    counts[row.status] = row.count;
    decisionsByMonth.set(row.month, counts);
  }

  return {
    pendingCount: pendingRows[0]?.count ?? 0,
    monthlyDecisions: months.map(({ key, label }) => {
      const counts = decisionsByMonth.get(key) ?? { approved: 0, rejected: 0 };
      return { month: key, label, ...counts };
    }),
  };
}

// Aggregated statistics for GET /api/admin/overview.
export async function getOverviewStats() {
  const db = getDB();

  const [
    accountStats,
    listingStats,
    orderStats,
    monthlyTrends,
    popularCategories,
    sellerApplications,
  ] =
    await Promise.all([
      getAccountStats(db),
      getListingStats(db),
      getOrderStats(db),
      getMonthlyTrends(db),
      getPopularCategories(db),
      getSellerApplicationStats(db),
    ]);

  return {
    totalUsers: accountStats.totalUsers,
    totalSellers: accountStats.totalSellers,
    totalListings: listingStats,
    totalOrders: orderStats.totalOrders,
    totalRevenue: orderStats.totalRevenue,
    monthlyTrends,
    popularCategories,
    sellerApplications,
  };
}
