import { db } from "./db";
import { eq, desc, and, sql, inArray } from "drizzle-orm";
import {
  users,
  collections,
  mintedAddresses,
  comparisons,
  web3Onboarding,
  safeWallets,
  safeBalances,
  safePendingTxs,
  safeTxHistory,
  safeSigners,
  generatedWallets,
  nftTradingJobs,
  nftTradingLogs,
  nftTradingSessions,
  nftFloorSnapshots,
  type User,
  type UpsertUser,
  type Collection,
  type InsertCollection,
  type InsertComparison,
  type Comparison,
  type SafeWallet,
  type InsertSafeWallet,
  type InsertSafeBalance,
  type InsertSafeTxHistory,
  type SafeTxHistory,
  type InsertSafeSigner,
  type SafeSigner,
  type GeneratedWallet,
  type InsertGeneratedWallet,
  type NftTradingJob,
  type InsertNftTradingJob,
  type InsertNftTradingLog,
  type InsertNftTradingSession,
  type InsertNftFloorSnapshot,
} from "@shared/schema";

export const storage = {
  // ==================== USER OPERATIONS ====================
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  },

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  },

  async createUser(data: Omit<UpsertUser, "id">): Promise<User> {
    const [user] = await db.insert(users).values(data).returning();
    return user;
  },

  async updateUser(
    id: string,
    data: Partial<UpsertUser>,
  ): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  },

  async getAllUsers(): Promise<User[]> {
    return db.select().from(users);
  },

  // ==================== COLLECTION OPERATIONS ====================
  async getCollections(): Promise<Collection[]> {
    return db.select().from(collections).orderBy(desc(collections.createdAt));
  },

  async getCollection(id: number): Promise<Collection | undefined> {
    const [collection] = await db
      .select()
      .from(collections)
      .where(eq(collections.id, id));
    return collection;
  },

  async createCollection(data: InsertCollection): Promise<Collection> {
    const [collection] = await db.insert(collections).values(data).returning();
    return collection;
  },

  async deleteCollection(id: number): Promise<void> {
    await db.delete(collections).where(eq(collections.id, id));
  },

  // ==================== MINTED ADDRESS OPERATIONS ====================
  async getMintedAddresses(collectionId: number): Promise<string[]> {
    const addresses = await db
      .select({ address: mintedAddresses.address })
      .from(mintedAddresses)
      .where(eq(mintedAddresses.collectionId, collectionId));
    return addresses.map((a) => a.address);
  },

  async getMintedAddressCount(collectionId: number): Promise<number> {
    const [result] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(mintedAddresses)
      .where(eq(mintedAddresses.collectionId, collectionId));
    return result?.count || 0;
  },

  async addMintedAddresses(
    collectionId: number,
    addresses: string[],
  ): Promise<number> {
    if (addresses.length === 0) return 0;

    const existing = await this.getMintedAddresses(collectionId);
    const existingSet = new Set(existing.map((a) => a.toLowerCase()));
    const newAddresses = addresses.filter(
      (a) => !existingSet.has(a.toLowerCase()),
    );

    if (newAddresses.length === 0) return 0;

    await db.insert(mintedAddresses).values(
      newAddresses.map((address) => ({
        collectionId,
        address: address.toLowerCase(),
      })),
    );

    return newAddresses.length;
  },

  async removeMintedAddress(
    collectionId: number,
    address: string,
  ): Promise<void> {
    await db
      .delete(mintedAddresses)
      .where(
        and(
          eq(mintedAddresses.collectionId, collectionId),
          eq(mintedAddresses.address, address.toLowerCase()),
        ),
      );
  },

  // ==================== COMPARISON OPERATIONS ====================
  async getComparisons(limit: number = 50): Promise<Comparison[]> {
    return db
      .select()
      .from(comparisons)
      .orderBy(desc(comparisons.createdAt))
      .limit(limit);
  },

  async getComparison(id: number): Promise<Comparison | undefined> {
    const [comparison] = await db
      .select()
      .from(comparisons)
      .where(eq(comparisons.id, id));
    return comparison;
  },

  async createComparison(data: InsertComparison): Promise<Comparison> {
    const [comparison] = await db.insert(comparisons).values(data).returning();
    return comparison;
  },

  async deleteComparison(id: number): Promise<void> {
    await db.delete(comparisons).where(eq(comparisons.id, id));
  },

  // ==================== SAFE WALLET OPERATIONS ====================
  async getSafeWallets(): Promise<SafeWallet[]> {
    return db.select().from(safeWallets).orderBy(desc(safeWallets.createdAt));
  },

  async getSafeWallet(id: number): Promise<SafeWallet | undefined> {
    const [wallet] = await db
      .select()
      .from(safeWallets)
      .where(eq(safeWallets.id, id));
    return wallet;
  },

  async getSafeWalletByAddress(
    address: string,
    chainId: number,
  ): Promise<SafeWallet | undefined> {
    const [wallet] = await db
      .select()
      .from(safeWallets)
      .where(
        and(
          eq(safeWallets.address, address.toLowerCase()),
          eq(safeWallets.chainId, chainId),
        ),
      );
    return wallet;
  },

  async createSafeWallet(data: InsertSafeWallet): Promise<SafeWallet> {
    const [wallet] = await db
      .insert(safeWallets)
      .values({ ...data, address: data.address.toLowerCase() })
      .returning();
    return wallet;
  },

  async updateSafeWallet(
    id: number,
    data: Partial<InsertSafeWallet>,
  ): Promise<SafeWallet | undefined> {
    const [wallet] = await db
      .update(safeWallets)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(safeWallets.id, id))
      .returning();
    return wallet;
  },

  async deleteSafeWallet(id: number): Promise<void> {
    await db.delete(safeWallets).where(eq(safeWallets.id, id));
  },

  // ==================== SAFE BALANCE OPERATIONS ====================
  async upsertSafeBalances(
    walletId: number,
    balances: InsertSafeBalance[],
  ): Promise<void> {
    await db.delete(safeBalances).where(eq(safeBalances.walletId, walletId));
    if (balances.length > 0) {
      await db.insert(safeBalances).values(balances);
    }
  },

  async getSafeBalances(walletId: number) {
    return db
      .select()
      .from(safeBalances)
      .where(eq(safeBalances.walletId, walletId));
  },

  // ==================== SAFE TX HISTORY OPERATIONS ====================
  async getSafeTxHistory(
    walletId: number,
    options?: { status?: string; limit?: number; offset?: number },
  ): Promise<SafeTxHistory[]> {
    let query = db
      .select()
      .from(safeTxHistory)
      .where(eq(safeTxHistory.walletId, walletId));

    if (options?.status) {
      query = query.where(
        eq(safeTxHistory.status, options.status as any),
      ) as any;
    }

    return query
      .orderBy(desc(safeTxHistory.submittedAt))
      .limit(options?.limit || 50)
      .offset(options?.offset || 0);
  },

  async getSafeTxByHash(
    safeTxHash: string,
  ): Promise<SafeTxHistory | undefined> {
    const [tx] = await db
      .select()
      .from(safeTxHistory)
      .where(eq(safeTxHistory.safeTxHash, safeTxHash));
    return tx;
  },

  async upsertSafeTxHistory(data: InsertSafeTxHistory): Promise<SafeTxHistory> {
    const existing = await this.getSafeTxByHash(data.safeTxHash);

    if (existing) {
      const [updated] = await db
        .update(safeTxHistory)
        .set({ ...data, lastSyncedAt: new Date() })
        .where(eq(safeTxHistory.safeTxHash, data.safeTxHash))
        .returning();
      return updated;
    }

    const [created] = await db.insert(safeTxHistory).values(data).returning();
    return created;
  },

  async getRecentSafeTxs(limit: number = 10): Promise<SafeTxHistory[]> {
    return db
      .select()
      .from(safeTxHistory)
      .orderBy(desc(safeTxHistory.submittedAt))
      .limit(limit);
  },

  async getPendingSignatureTxs(): Promise<SafeTxHistory[]> {
    return db
      .select()
      .from(safeTxHistory)
      .where(eq(safeTxHistory.status, "awaiting_confirmations"))
      .orderBy(desc(safeTxHistory.submittedAt));
  },

  // ==================== SAFE SIGNER OPERATIONS ====================
  async getSafeSigners(walletId: number): Promise<SafeSigner[]> {
    return db
      .select()
      .from(safeSigners)
      .where(eq(safeSigners.walletId, walletId));
  },

  async upsertSafeSigner(data: InsertSafeSigner): Promise<SafeSigner> {
    const [existing] = await db
      .select()
      .from(safeSigners)
      .where(
        and(
          eq(safeSigners.walletId, data.walletId),
          eq(safeSigners.signerAddress, data.signerAddress.toLowerCase()),
        ),
      );

    if (existing) {
      const [updated] = await db
        .update(safeSigners)
        .set({
          ...data,
          signerAddress: data.signerAddress.toLowerCase(),
          updatedAt: new Date(),
        })
        .where(eq(safeSigners.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(safeSigners)
      .values({ ...data, signerAddress: data.signerAddress.toLowerCase() })
      .returning();
    return created;
  },

  async syncWalletSigners(
    walletId: number,
    ownerAddresses: string[],
  ): Promise<void> {
    const normalized = ownerAddresses.map((a) => a.toLowerCase());

    await db
      .update(safeSigners)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(safeSigners.walletId, walletId));

    for (const address of normalized) {
      await this.upsertSafeSigner({
        walletId,
        signerAddress: address,
        isActive: true,
      });
    }
  },

  async linkSignerToUser(
    signerId: number,
    userId: string,
  ): Promise<SafeSigner | undefined> {
    const [signer] = await db
      .update(safeSigners)
      .set({ platformUserId: userId, updatedAt: new Date() })
      .where(eq(safeSigners.id, signerId))
      .returning();
    return signer;
  },

  // ==================== NFT TRADING OPERATIONS ====================
  async getGeneratedWallets(): Promise<GeneratedWallet[]> {
    return db
      .select()
      .from(generatedWallets)
      .orderBy(desc(generatedWallets.createdAt));
  },

  async getGeneratedWallet(id: number): Promise<GeneratedWallet | undefined> {
    const [wallet] = await db
      .select()
      .from(generatedWallets)
      .where(eq(generatedWallets.id, id));
    return wallet;
  },

  async createGeneratedWallet(
    data: InsertGeneratedWallet,
  ): Promise<GeneratedWallet> {
    const [wallet] = await db.insert(generatedWallets).values(data).returning();
    return wallet;
  },

  async updateGeneratedWallet(
    id: number,
    data: Partial<InsertGeneratedWallet>,
  ): Promise<GeneratedWallet | undefined> {
    const [wallet] = await db
      .update(generatedWallets)
      .set(data)
      .where(eq(generatedWallets.id, id))
      .returning();
    return wallet;
  },

  async deleteGeneratedWallet(id: number): Promise<void> {
    await db.delete(generatedWallets).where(eq(generatedWallets.id, id));
  },

  // NFT Trading Jobs
  async getNftTradingJobs(): Promise<NftTradingJob[]> {
    return db
      .select()
      .from(nftTradingJobs)
      .orderBy(desc(nftTradingJobs.createdAt));
  },

  async getNftTradingJob(id: number): Promise<NftTradingJob | undefined> {
    const [job] = await db
      .select()
      .from(nftTradingJobs)
      .where(eq(nftTradingJobs.id, id));
    return job;
  },

  async createNftTradingJob(data: InsertNftTradingJob): Promise<NftTradingJob> {
    const [job] = await db.insert(nftTradingJobs).values(data).returning();
    return job;
  },

  async updateNftTradingJob(
    id: number,
    data: Partial<InsertNftTradingJob>,
  ): Promise<NftTradingJob | undefined> {
    const [job] = await db
      .update(nftTradingJobs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(nftTradingJobs.id, id))
      .returning();
    return job;
  },

  async deleteNftTradingJob(id: number): Promise<void> {
    await db.delete(nftTradingJobs).where(eq(nftTradingJobs.id, id));
  },

  // NFT Trading Logs
  async createNftTradingLog(data: InsertNftTradingLog) {
    const [log] = await db.insert(nftTradingLogs).values(data).returning();
    return log;
  },

  async getNftTradingLogs(jobId: number, limit: number = 50) {
    return db
      .select()
      .from(nftTradingLogs)
      .where(eq(nftTradingLogs.jobId, jobId))
      .orderBy(desc(nftTradingLogs.createdAt))
      .limit(limit);
  },

  // NFT Trading Sessions
  async createNftTradingSession(data: InsertNftTradingSession) {
    const [session] = await db
      .insert(nftTradingSessions)
      .values(data)
      .returning();
    return session;
  },

  async updateNftTradingSession(
    id: number,
    data: Partial<InsertNftTradingSession>,
  ) {
    const [session] = await db
      .update(nftTradingSessions)
      .set(data)
      .where(eq(nftTradingSessions.id, id))
      .returning();
    return session;
  },

  async getNftTradingSessions(jobId: number, limit: number = 10) {
    return db
      .select()
      .from(nftTradingSessions)
      .where(eq(nftTradingSessions.jobId, jobId))
      .orderBy(desc(nftTradingSessions.startedAt))
      .limit(limit);
  },

  // Floor Snapshots
  async createNftFloorSnapshot(data: InsertNftFloorSnapshot) {
    const [snapshot] = await db
      .insert(nftFloorSnapshots)
      .values(data)
      .returning();
    return snapshot;
  },

  async getNftFloorSnapshots(jobId: number, limit: number = 100) {
    return db
      .select()
      .from(nftFloorSnapshots)
      .where(eq(nftFloorSnapshots.jobId, jobId))
      .orderBy(desc(nftFloorSnapshots.capturedAt))
      .limit(limit);
  },
};
