import cors from "cors";
import express from "express";
import { connectDB } from "./config/db.js";
import uploadRoutes from "./routes/upload.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import sellerRoutes from "./routes/seller.routes.js";
import userRoutes from "./routes/user.routes.js";
import listingRoutes from "./routes/listings.routes.js";
import categoryRoutes from "./routes/categories.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import assistantRoutes from "./routes/assistant.routes.js";

const app = express();

// Comma-separated list of allowed frontend origins (for example http://localhost:3000).
const clientOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: clientOrigins,
    credentials: true,
  })
);
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Welcome to Bechedaw.com!");
});

app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

app.use("/api/uploads", uploadRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/seller", sellerRoutes);
app.use("/api/user", userRoutes);
app.use("/api/listings", listingRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/assistant", assistantRoutes);

// Unknown routes return JSON instead of Express's default HTML page.
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Central error handler so body-parser and unexpected errors return JSON.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.type === "entity.too.large") {
    return res
      .status(413)
      .json({ success: false, message: "Request is too large." });
  }

  if (error.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ success: false, message: "Request body contains invalid JSON." });
  }

  console.error("Unhandled error:", error);
  return res.status(error.status || 500).json({
    success: false,
    message: "Something went wrong on the server.",
  });
});

export default app;
