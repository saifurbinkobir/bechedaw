import { getDB } from "../../config/db.js";
import { listSellerSales } from "./sales.model.js";

function getMonthKeys(count = 6) {
  const keys = [];
  const now = new Date();
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    keys.push(
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1))
        .toISOString()
        .slice(0, 7)
    );
  }
  return keys;
}

export async function getSellerOverview(sellerId) {
  const db = getDB();
  const monthStart = new Date(
    Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 5, 1)
  );
  const [listingRows, orderStats, monthlyRows, monthlyListingRows, recentOrders] = await Promise.all([
    db
      .collection("listings")
      .aggregate([
        { $match: { sellerId, isDeleted: { $ne: true } } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
        { $project: { _id: 1, count: 1 } },
      ])
      .toArray(),
    db
      .collection("orders")
      .aggregate([
        { $match: { sellerId } },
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
            pendingShipments: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$paymentStatus", "paid"] },
                      { $eq: ["$status", "confirmed"] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
        { $project: { _id: 0, totalOrders: 1, totalRevenue: 1, pendingShipments: 1 } },
      ])
      .toArray(),
    db
      .collection("orders")
      .aggregate([
        {
          $match: {
            sellerId,
            createdAt: { $gte: monthStart },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "UTC" } },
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
        { $project: { _id: 1, orders: 1, revenue: 1 } },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
    db
      .collection("listings")
      .aggregate([
        { $match: { sellerId, isDeleted: { $ne: true }, createdAt: { $gte: monthStart } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "UTC" } },
            listings: { $sum: 1 },
          },
        },
        { $project: { _id: 1, listings: 1 } },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
    listSellerSales(sellerId, { limit: 5 }),
  ]);

  const listingCounts = new Map(listingRows.map((row) => [row._id, row.count]));
  const orderSummary = orderStats[0] ?? {
    totalOrders: 0,
    totalRevenue: 0,
    pendingShipments: 0,
  };
  const monthMap = new Map(monthlyRows.map((row) => [row._id, row]));
  const listingMonthMap = new Map(monthlyListingRows.map((row) => [row._id, row.listings]));

  return {
    listings: {
      total: [...listingCounts.values()].reduce((total, count) => total + count, 0),
      active: (listingCounts.get("active") ?? 0) + (listingCounts.get("approved") ?? 0),
      pending: listingCounts.get("pending") ?? 0,
      sold: listingCounts.get("sold") ?? 0,
    },
    totalOrders: orderSummary.totalOrders,
    totalRevenue: Math.round(orderSummary.totalRevenue * 100) / 100,
    pendingShipments: orderSummary.pendingShipments,
    recentOrders,
    monthlyTrends: getMonthKeys().map((month) => {
      const row = monthMap.get(month);
      return {
        month,
        listings: listingMonthMap.get(month) ?? 0,
        orders: row?.orders ?? 0,
        revenue: Math.round((row?.revenue ?? 0) * 100) / 100,
      };
    }),
  };
}
