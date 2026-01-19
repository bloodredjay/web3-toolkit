import { Router } from "express";
import { isAuthenticated, requireRole } from "../auth";
import { storage } from "../storage";
import { ethers } from "ethers";
import type { User } from "@shared/schema";

const router = Router();

// Encryption key from env (in production, use proper key management)
const ENCRYPTION_KEY =
  process.env.WALLET_ENCRYPTION_KEY || "default-dev-key-change-in-production";

// Simple AES encryption for private keys
function encryptPrivateKey(privateKey: string): string {
  // In production, use proper encryption. This is a placeholder.
  const buffer = Buffer.from(privateKey);
  return buffer.toString("base64");
}

function decryptPrivateKey(encrypted: string): string {
  // In production, use proper decryption.
  const buffer = Buffer.from(encrypted, "base64");
  return buffer.toString();
}

// ==================== GENERATED WALLETS ====================

// Get all generated wallets
router.get("/wallets", isAuthenticated, async (req: any, res) => {
  try {
    const wallets = await storage.getGeneratedWallets();
    // Don't expose private keys in response
    const safeWallets = wallets.map(
      ({ encryptedPrivateKey, ...wallet }) => wallet,
    );
    res.json(safeWallets);
  } catch (error) {
    console.error("Error fetching generated wallets:", error);
    res.status(500).json({ error: "Failed to fetch wallets" });
  }
});

// Generate new wallet
router.post(
  "/wallets/generate",
  requireRole("admin"),
  async (req: any, res) => {
    try {
      const user = req.user as User;
      const { label, chain = "base" } = req.body;

      // Generate new random wallet
      const wallet = ethers.Wallet.createRandom();

      const created = await storage.createGeneratedWallet({
        label: label || `Wallet ${Date.now()}`,
        publicAddress: wallet.address,
        encryptedPrivateKey: encryptPrivateKey(wallet.privateKey),
        chain,
        createdBy: user.id,
        isActive: true,
      });

      // Return without private key
      const { encryptedPrivateKey, ...safeWallet } = created;
      res.status(201).json(safeWallet);
    } catch (error) {
      console.error("Error generating wallet:", error);
      res.status(500).json({ error: "Failed to generate wallet" });
    }
  },
);

// Import existing wallet
router.post("/wallets/import", requireRole("admin"), async (req: any, res) => {
  try {
    const user = req.user as User;
    const { privateKey, label, chain = "base" } = req.body;

    if (!privateKey) {
      return res.status(400).json({ error: "Private key is required" });
    }

    // Validate private key and get address
    let wallet: ethers.Wallet;
    try {
      wallet = new ethers.Wallet(privateKey);
    } catch {
      return res.status(400).json({ error: "Invalid private key format" });
    }

    const created = await storage.createGeneratedWallet({
      label: label || `Imported ${Date.now()}`,
      publicAddress: wallet.address,
      encryptedPrivateKey: encryptPrivateKey(privateKey),
      chain,
      createdBy: user.id,
      isActive: true,
    });

    const { encryptedPrivateKey: _, ...safeWallet } = created;
    res.status(201).json(safeWallet);
  } catch (error: any) {
    console.error("Error importing wallet:", error);
    if (error.code === "23505") {
      return res.status(409).json({ error: "Wallet already exists" });
    }
    res.status(500).json({ error: "Failed to import wallet" });
  }
});

// Update wallet label
router.patch("/wallets/:id", requireRole("admin"), async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const { label, isActive } = req.body;

    const wallet = await storage.updateGeneratedWallet(id, { label, isActive });
    if (!wallet) {
      return res.status(404).json({ error: "Wallet not found" });
    }

    const { encryptedPrivateKey, ...safeWallet } = wallet;
    res.json(safeWallet);
  } catch (error) {
    console.error("Error updating wallet:", error);
    res.status(500).json({ error: "Failed to update wallet" });
  }
});

// Delete wallet
router.delete("/wallets/:id", requireRole("admin"), async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    await storage.deleteGeneratedWallet(id);
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting wallet:", error);
    res.status(500).json({ error: "Failed to delete wallet" });
  }
});

// ==================== TRADING JOBS ====================

// Get all trading jobs
router.get("/jobs", isAuthenticated, async (req: any, res) => {
  try {
    const jobs = await storage.getNftTradingJobs();
    res.json(jobs);
  } catch (error) {
    console.error("Error fetching trading jobs:", error);
    res.status(500).json({ error: "Failed to fetch jobs" });
  }
});

// Get single job
router.get("/jobs/:id", isAuthenticated, async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const job = await storage.getNftTradingJob(id);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }
    res.json(job);
  } catch (error) {
    console.error("Error fetching job:", error);
    res.status(500).json({ error: "Failed to fetch job" });
  }
});

// Create trading job
router.post("/jobs", requireRole("admin"), async (req: any, res) => {
  try {
    const user = req.user as User;
    const {
      name,
      contractAddress,
      chain = "base",
      collectionName,
      walletIds = [],
      tradingMode = "cycle",
      actionTypes = ["list", "buy"],
      minPrice,
      maxPrice,
      delayBetweenActions = 60,
      maxActionsPerRun = 10,
    } = req.body;

    if (!name || !contractAddress) {
      return res
        .status(400)
        .json({ error: "Name and contract address are required" });
    }

    const job = await storage.createNftTradingJob({
      name,
      contractAddress: contractAddress.toLowerCase(),
      chain,
      collectionName,
      walletIds,
      tradingMode,
      actionTypes,
      minPrice,
      maxPrice,
      delayBetweenActions,
      maxActionsPerRun,
      createdBy: user.id,
    });

    res.status(201).json(job);
  } catch (error) {
    console.error("Error creating job:", error);
    res.status(500).json({ error: "Failed to create job" });
  }
});

// Update trading job
router.patch("/jobs/:id", requireRole("admin"), async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const job = await storage.updateNftTradingJob(id, req.body);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }
    res.json(job);
  } catch (error) {
    console.error("Error updating job:", error);
    res.status(500).json({ error: "Failed to update job" });
  }
});

// Delete trading job
router.delete("/jobs/:id", requireRole("admin"), async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    await storage.deleteNftTradingJob(id);
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting job:", error);
    res.status(500).json({ error: "Failed to delete job" });
  }
});

// Get job logs
router.get("/jobs/:id/logs", isAuthenticated, async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const logs = await storage.getNftTradingLogs(id, limit);
    res.json(logs);
  } catch (error) {
    console.error("Error fetching job logs:", error);
    res.status(500).json({ error: "Failed to fetch logs" });
  }
});

// Get job sessions
router.get("/jobs/:id/sessions", isAuthenticated, async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const sessions = await storage.getNftTradingSessions(id, limit);
    res.json(sessions);
  } catch (error) {
    console.error("Error fetching job sessions:", error);
    res.status(500).json({ error: "Failed to fetch sessions" });
  }
});

// Get floor price history
router.get(
  "/jobs/:id/floor-history",
  isAuthenticated,
  async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      const snapshots = await storage.getNftFloorSnapshots(id, limit);
      res.json(snapshots);
    } catch (error) {
      console.error("Error fetching floor history:", error);
      res.status(500).json({ error: "Failed to fetch floor history" });
    }
  },
);

// Start job (manual trigger)
router.post("/jobs/:id/start", requireRole("admin"), async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const job = await storage.getNftTradingJob(id);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }

    if (job.status === "running") {
      return res.status(400).json({ error: "Job is already running" });
    }

    // Create new session
    const session = await storage.createNftTradingSession({
      jobId: id,
      status: "running",
    });

    // Update job status
    await storage.updateNftTradingJob(id, {
      status: "running",
      lastRunAt: new Date(),
    });

    res.json({ success: true, sessionId: session.id });
  } catch (error) {
    console.error("Error starting job:", error);
    res.status(500).json({ error: "Failed to start job" });
  }
});

// Stop job
router.post("/jobs/:id/stop", requireRole("admin"), async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const job = await storage.getNftTradingJob(id);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }

    await storage.updateNftTradingJob(id, { status: "idle" });

    // End any running sessions
    const sessions = await storage.getNftTradingSessions(id, 1);
    if (sessions.length > 0 && sessions[0].status === "running") {
      await storage.updateNftTradingSession(sessions[0].id, {
        status: "stopped",
        endedAt: new Date(),
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Error stopping job:", error);
    res.status(500).json({ error: "Failed to stop job" });
  }
});

export default router;
