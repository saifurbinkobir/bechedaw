import { getDB } from "../../config/db.js";

const CONDITIONS = ["new", "like-new", "used", "refurbished"];
const STOP_WORDS = new Set([
  "a", "an", "and", "are", "about", "be", "can", "could", "do", "does", "find", "for", "get",
  "give", "help", "hello", "hey", "how", "i", "in", "is", "it", "listing", "listings", "me", "my",
  "need", "of", "on", "or", "please", "show", "the", "this", "to", "want", "what", "with", "you",
  "your", "assistant", "buy", "buying", "sell", "selling", "payment", "payments", "shipping", "shipped",
  "delivery", "delivered", "review", "reviews", "account", "seller", "buyer", "platform", "process", "work",
  "working", "bechedaw", "bdt", "taka", "tk", "under", "below", "less", "than", "maximum", "max", "budget",
]);

function extractPriceLimit(text) {
  const match = text.match(/\b(?:under|below|less than|maximum|max|up to|within|budget(?: of)?)\s*(?:bdt\s*)?(?:\u09F3\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|thousand)?\b/i);
  if (!match) return null;
  const price = Number(match[1].replaceAll(",", ""));
  if (!Number.isFinite(price) || price < 0 || price > 100_000_000) return null;
  return price * (match[2] ? 1000 : 1);
}

function extractLocation(text) {
  const match = text.match(/\b(?:in|near|around)\s+([\p{L}][\p{L} -]{1,34}?)(?=\s+(?:under|below|less than|for|with|and|but|within)\b|[,.;!?]|$)/iu);
  const location = match?.[1]?.trim();
  return location && !STOP_WORDS.has(location.toLowerCase()) ? location.slice(0, 40) : "";
}

function extractCondition(text) {
  const normalized = text.toLowerCase();
  if (/\b(?:like\s+new|almost\s+new)\b/.test(normalized)) return "like-new";
  if (/\b(?:refurbished|renewed)\b/.test(normalized)) return "refurbished";
  if (/\b(?:brand\s+new|new)\b/.test(normalized)) return "new";
  if (/\b(?:used|pre[- ]owned|second[- ]hand)\b/.test(normalized)) return "used";
  return null;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function getAssistantSearchCriteria(text) {
  const terms = [...new Set(text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [])]
    .filter((term) => !STOP_WORDS.has(term) && !CONDITIONS.includes(term) && !/^\d+(?:k)?$/.test(term))
    .slice(0, 8);
  return {
    terms,
    maxPrice: extractPriceLimit(text),
    condition: extractCondition(text),
    location: extractLocation(text),
  };
}

export async function findAssistantListings(criteria) {
  const hasCriteria = criteria.terms.length || criteria.maxPrice !== null || criteria.condition || criteria.location;
  if (!hasCriteria) return [];

  const match = {
    status: { $in: ["approved", "active"] },
    isDeleted: { $ne: true },
  };
  if (criteria.maxPrice !== null) match.price = { $lte: criteria.maxPrice };
  if (criteria.condition) match.condition = criteria.condition;
  if (criteria.location) match.location = { $regex: escapeRegex(criteria.location), $options: "i" };

  if (criteria.terms.length) {
    const termPatterns = criteria.terms.map(escapeRegex);
    const categories = await getDB().collection("categories").find({
      isActive: { $ne: false },
      $or: termPatterns.map((term) => ({ name: { $regex: term, $options: "i" } })),
    }, { projection: { _id: 1 } }).limit(8).toArray();
    match.$or = [
      ...termPatterns.flatMap((term) => [
        { title: { $regex: term, $options: "i" } },
        { description: { $regex: term, $options: "i" } },
      ]),
      ...(categories.length ? [{ categoryId: { $in: categories.map(({ _id }) => _id) } }] : []),
    ];
  }

  return getDB().collection("listings").aggregate([
    { $match: match },
    { $sort: { views: -1, createdAt: -1, _id: -1 } },
    { $limit: 8 },
    {
      $lookup: {
        from: "categories",
        localField: "categoryId",
        foreignField: "_id",
        as: "categoryRecord",
      },
    },
    {
      $project: {
        _id: 0,
        id: { $toString: "$_id" },
        title: { $ifNull: ["$title", "Untitled listing"] },
        price: { $ifNull: ["$price", 0] },
        condition: { $ifNull: ["$condition", "Not specified"] },
        location: { $ifNull: ["$location", "Not specified"] },
        category: { $ifNull: [{ $arrayElemAt: ["$categoryRecord.name", 0] }, "Other"] },
        image: { $ifNull: [{ $arrayElemAt: ["$images", 0] }, null] },
      },
    },
  ]).toArray();
}
