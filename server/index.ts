import express, { type Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { setupAuth } from "./auth";

// Route imports
import addressRoutes from "./routes/address.routes";
import collectionRoutes from "./routes/collection.routes";
import screenerRoutes from "./routes/screener.routes";
import safeWalletRoutes from "./routes/safe-wallet.routes";
import nftTraderRoutes from "./routes/nft-trader.routes";

const app = express();

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: { error: "Too many requests, please try again later" },
});

app.use(limiter);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Setup authentication
setupAuth(app);

// API Routes
app.use("/api", addressRoutes);
app.use("/api/collections", collectionRoutes);
app.use("/api/wallet-screener", screenerRoutes);
app.use("/api/safe-wallets", safeWalletRoutes);
app.use("/api/nft-trader", nftTraderRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error("Server error:", err);
  res.status(500).json({
    error: "Internal server error",
    message: process.env.NODE_ENV === "development" ? err.message : undefined,
  });
});

// For development: Vite integration
if (process.env.NODE_ENV === "development") {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  // Production: Serve static files
  const path = await import("path");
  const { fileURLToPath } = await import("url");
  const __dirname = path.dirname(fileURLToPath(import.meta.url));

  app.use(express.static(path.join(__dirname, "../dist/client")));

  app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "../dist/client/index.html"));
  });
}

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Web3 Toolkit server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
});

export default app;
