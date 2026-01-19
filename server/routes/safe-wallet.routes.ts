import { Router } from "express";
import { isAuthenticated, requireRole } from "../auth";
import { storage } from "../storage";
import * as safeService from "../services/safe.service";
import * as safeSync from "../services/safe-sync.service";
import type { User } from "@shared/schema";

const router = Router();

// Get all safe wallets
router.get("/", isAuthenticated, async (req: any, res) => {
  try {
    const wallets = await storage.getSafeWallets();
    res.json(wallets);
  } catch (error) {
    console.error("Error fetching safe wallets:", error);
    res.status(500).json({ error: "Failed to fetch safe wallets" });
  }
});

// Get single safe wallet
router.get("/:id", isAuthenticated, async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const wallet = await storage.getSafeWallet(id);
    if (!wallet) {
      return res.status(404).json({ error: "Wallet not found" });
    }
    res.json(wallet);
  } catch (error) {
    console.error("Error fetching safe wallet:", error);
    res.status(500).json({ error: "Failed to fetch safe wallet" });
  }
});

// Create safe wallet
router.post("/", requireRole("admin"), async (req: any, res) => {
  try {
    const user = req.user as User;
    const { address, chainId, label } = req.body;

    if (!address || !chainId || !label) {
      return res
        .status(400)
        .json({ error: "Missing required fields: address, chainId, label" });
    }

    const existing = await storage.getSafeWalletByAddress(address, chainId);
    if (existing) {
      return res
        .status(409)
        .json({ error: "Wallet already connected on this chain" });
    }

    let safeInfo;
    try {
      safeInfo = await safeService.getSafeInfo(address, chainId);
    } catch (error: any) {
      return res
        .status(400)
        .json({ error: `Invalid Safe wallet: ${error.message}` });
    }

    const wallet = await storage.createSafeWallet({
      address,
      chainId,
      label,
      owners: JSON.stringify(safeInfo.owners),
      threshold: safeInfo.threshold,
      nonce: safeInfo.nonce,
      addedBy: user.id,
      lastSyncedAt: new Date(),
    });

    res.status(201).json(wallet);
  } catch (error) {
    console.error("Error creating safe wallet:", error);
    res.status(500).json({ error: "Failed to create safe wallet" });
  }
});

// Update safe wallet
router.patch("/:id", requireRole("admin"), async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const wallet = await storage.updateSafeWallet(id, req.body);
    res.json(wallet);
  } catch (error) {
    console.error("Error updating safe wallet:", error);
    res.status(500).json({ error: "Failed to update safe wallet" });
  }
});

// Delete safe wallet
router.delete("/:id", requireRole("admin"), async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    await storage.deleteSafeWallet(id);
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting safe wallet:", error);
    res.status(500).json({ error: "Failed to delete safe wallet" });
  }
});

// Get wallet balances
router.get("/:id/balances", isAuthenticated, async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const wallet = await storage.getSafeWallet(id);
    if (!wallet) {
      return res.status(404).json({ error: "Wallet not found" });
    }

    const balances = await safeService.getSafeBalances(
      wallet.address,
      wallet.chainId,
    );

    await storage.upsertSafeBalances(
      id,
      balances.map((b) => ({
        walletId: id,
        tokenAddress: b.tokenAddress,
        tokenSymbol: b.tokenSymbol,
        tokenName: b.tokenName,
        tokenDecimals: b.tokenDecimals,
        balance: b.balance,
        balanceUsd: b.fiatBalance ? parseFloat(b.fiatBalance) : null,
      })),
    );

    res.json(balances);
  } catch (error) {
    console.error("Error fetching safe wallet balances:", error);
    res.status(500).json({ error: "Failed to fetch balances" });
  }
});

// Get pending transactions
router.get("/:id/pending-txs", isAuthenticated, async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const wallet = await storage.getSafeWallet(id);
    if (!wallet) {
      return res.status(404).json({ error: "Wallet not found" });
    }

    const pendingTxs = await safeService.getPendingTransactions(
      wallet.address,
      wallet.chainId,
    );
    res.json(pendingTxs);
  } catch (error) {
    console.error("Error fetching pending transactions:", error);
    res.status(500).json({ error: "Failed to fetch pending transactions" });
  }
});

// Get transaction history (from Safe API)
router.get("/:id/tx-history", isAuthenticated, async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const wallet = await storage.getSafeWallet(id);
    if (!wallet) {
      return res.status(404).json({ error: "Wallet not found" });
    }

    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
    const history = await safeService.getTransactionHistory(
      wallet.address,
      wallet.chainId,
      limit,
    );
    res.json(history);
  } catch (error) {
    console.error("Error fetching transaction history:", error);
    res.status(500).json({ error: "Failed to fetch transaction history" });
  }
});

// Get stored transactions (from database)
router.get("/:id/transactions", isAuthenticated, async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const wallet = await storage.getSafeWallet(id);
    if (!wallet) {
      return res.status(404).json({ error: "Wallet not found" });
    }

    const status = req.query.status as string | undefined;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;

    const transactions = await storage.getSafeTxHistory(id, {
      status,
      limit,
      offset,
    });

    const signers = await storage.getSafeSigners(id);
    const users = await storage.getAllUsers();
    const userMap = new Map(users.map((u) => [u.id, u]));

    const enrichedTxs = transactions.map((tx) => {
      const proposerUser = tx.proposerUserId
        ? userMap.get(tx.proposerUserId)
        : undefined;
      const executorUser = tx.executorUserId
        ? userMap.get(tx.executorUserId)
        : undefined;

      const enrichedConfirmations = (tx.confirmations || []).map(
        (conf: any) => {
          const signerMapping = signers.find(
            (s) => s.signerAddress.toLowerCase() === conf.signer?.toLowerCase(),
          );
          const user = signerMapping?.platformUserId
            ? userMap.get(signerMapping.platformUserId)
            : undefined;
          return {
            ...conf,
            user: user
              ? {
                  id: user.id,
                  firstName: user.firstName,
                  lastName: user.lastName,
                  profileImageUrl: user.profileImageUrl,
                }
              : undefined,
            label: signerMapping?.label,
          };
        },
      );

      return {
        ...tx,
        proposerUser: proposerUser
          ? {
              id: proposerUser.id,
              firstName: proposerUser.firstName,
              lastName: proposerUser.lastName,
              profileImageUrl: proposerUser.profileImageUrl,
            }
          : undefined,
        executorUser: executorUser
          ? {
              id: executorUser.id,
              firstName: executorUser.firstName,
              lastName: executorUser.lastName,
              profileImageUrl: executorUser.profileImageUrl,
            }
          : undefined,
        confirmations: enrichedConfirmations,
      };
    });

    res.json(enrichedTxs);
  } catch (error) {
    console.error("Error fetching stored transactions:", error);
    res.status(500).json({ error: "Failed to fetch transactions" });
  }
});

// Sync wallet transactions
router.post("/:id/sync", isAuthenticated, async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const wallet = await storage.getSafeWallet(id);
    if (!wallet) {
      return res.status(404).json({ error: "Wallet not found" });
    }

    await safeSync.syncWalletSigners(wallet);
    const syncedCount = await safeSync.syncWalletTransactions(wallet);

    res.json({ success: true, synced: syncedCount });
  } catch (error) {
    console.error("Error syncing wallet:", error);
    res.status(500).json({ error: "Failed to sync wallet" });
  }
});

// Get wallet signers
router.get("/:id/signers", isAuthenticated, async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    const wallet = await storage.getSafeWallet(id);
    if (!wallet) {
      return res.status(404).json({ error: "Wallet not found" });
    }

    const signers = await storage.getSafeSigners(id);

    const users = await storage.getAllUsers();
    const userMap = new Map(users.map((u) => [u.id, u]));

    const enrichedSigners = signers.map((signer) => ({
      ...signer,
      user: signer.platformUserId
        ? userMap.get(signer.platformUserId)
        : undefined,
    }));

    res.json(enrichedSigners);
  } catch (error) {
    console.error("Error fetching signers:", error);
    res.status(500).json({ error: "Failed to fetch signers" });
  }
});

// Link signer to platform user
router.post(
  "/signers/:id/link",
  requireRole("admin"),
  async (req: any, res) => {
    try {
      const signerId = parseInt(req.params.id);
      const { platformUserId, label } = req.body;

      if (platformUserId) {
        const signer = await storage.linkSignerToUser(signerId, platformUserId);
        if (!signer) {
          return res.status(404).json({ error: "Signer not found" });
        }
        res.json(signer);
      } else {
        res.status(400).json({ error: "platformUserId is required" });
      }
    } catch (error) {
      console.error("Error linking signer:", error);
      res.status(500).json({ error: "Failed to link signer" });
    }
  },
);

// Sync all wallets
router.post("/sync-all", requireRole("admin"), async (req: any, res) => {
  try {
    const wallets = await storage.getSafeWallets();

    const results = await Promise.allSettled(
      wallets.map(async (wallet) => {
        try {
          const info = await safeService.getSafeInfo(
            wallet.address,
            wallet.chainId,
          );
          const balances = await safeService.getSafeBalances(
            wallet.address,
            wallet.chainId,
          );

          await storage.updateSafeWallet(wallet.id, {
            owners: JSON.stringify(info.owners),
            threshold: info.threshold,
            nonce: info.nonce,
            lastSyncedAt: new Date(),
          });

          await storage.upsertSafeBalances(
            wallet.id,
            balances.map((b) => ({
              walletId: wallet.id,
              tokenAddress: b.tokenAddress,
              tokenSymbol: b.tokenSymbol,
              tokenName: b.tokenName,
              tokenDecimals: b.tokenDecimals,
              balance: b.balance,
              balanceUsd: b.fiatBalance ? parseFloat(b.fiatBalance) : null,
            })),
          );

          return { walletId: wallet.id, success: true };
        } catch (error: any) {
          return { walletId: wallet.id, success: false, error: error.message };
        }
      }),
    );

    res.json({
      synced: results.filter((r) => r.status === "fulfilled").length,
      results,
    });
  } catch (error) {
    console.error("Error syncing wallets:", error);
    res.status(500).json({ error: "Failed to sync wallets" });
  }
});

// Sync all wallet transactions
router.post(
  "/sync-transactions",
  requireRole("admin"),
  async (req: any, res) => {
    try {
      const result = await safeSync.syncAllWallets();
      res.json(result);
    } catch (error) {
      console.error("Error syncing all wallets:", error);
      res.status(500).json({ error: "Failed to sync wallets" });
    }
  },
);

// Get supported chains
router.get("/chains/supported", isAuthenticated, async (req: any, res) => {
  try {
    const chainIds = safeService.getSupportedChainIds();
    const chains = chainIds.map((id) => ({
      id,
      name: safeService.getChainName(id),
    }));
    res.json(chains);
  } catch (error) {
    console.error("Error fetching chains:", error);
    res.status(500).json({ error: "Failed to fetch chains" });
  }
});

// Get recent transactions across all wallets
router.get("/transactions/recent", isAuthenticated, async (req: any, res) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const transactions = await storage.getRecentSafeTxs(limit);

    const wallets = await storage.getSafeWallets();
    const walletMap = new Map(wallets.map((w) => [w.id, w]));

    const enrichedTxs = transactions.map((tx) => ({
      ...tx,
      wallet: walletMap.get(tx.walletId),
    }));

    res.json(enrichedTxs);
  } catch (error) {
    console.error("Error fetching recent transactions:", error);
    res.status(500).json({ error: "Failed to fetch recent transactions" });
  }
});

// Get pending signature transactions across all wallets
router.get("/transactions/pending", isAuthenticated, async (req: any, res) => {
  try {
    const transactions = await storage.getPendingSignatureTxs();

    const wallets = await storage.getSafeWallets();
    const walletMap = new Map(wallets.map((w) => [w.id, w]));

    const enrichedTxs = transactions.map((tx) => ({
      ...tx,
      wallet: walletMap.get(tx.walletId),
    }));

    res.json(enrichedTxs);
  } catch (error) {
    console.error("Error fetching pending transactions:", error);
    res.status(500).json({ error: "Failed to fetch pending transactions" });
  }
});

// Get single transaction by hash
router.get("/tx/:safeTxHash", isAuthenticated, async (req: any, res) => {
  try {
    const tx = await storage.getSafeTxByHash(req.params.safeTxHash);
    if (!tx) {
      return res.status(404).json({ error: "Transaction not found" });
    }
    res.json(tx);
  } catch (error) {
    console.error("Error fetching transaction:", error);
    res.status(500).json({ error: "Failed to fetch transaction" });
  }
});

export default router;
