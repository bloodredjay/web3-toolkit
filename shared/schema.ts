import { z } from "zod";
import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  serial,
  timestamp,
  jsonb,
  integer,
  varchar,
  index,
  boolean,
  real,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

// Session storage table for auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User roles - simplified for web3 toolkit
export const userRoles = ["web3", "admin"] as const;
export type UserRole = (typeof userRoles)[number];

// User storage table
export const users = pgTable("users", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: varchar("email").unique().notNull(),
  password: varchar("password").notNull(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role", { length: 50 }).$type<UserRole>().default("web3"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  profileImageUrl: true,
  role: true,
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().optional(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;

// Address schemas for validation
export const addressSchema = z.object({
  address: z.string(),
  username: z.string().optional(),
  points: z.number().optional(),
  rank: z.number().optional(),
});

export const validationErrorSchema = z.object({
  address: z.string(),
  error: z.string(),
  line: z.number().optional(),
});

export const comparisonResultSchema = z.object({
  notMinted: z.array(addressSchema),
  stats: z.object({
    totalEligible: z.number(),
    totalMinted: z.number(),
    remaining: z.number(),
    invalidAddresses: z.number().optional(),
  }),
  validationErrors: z.array(validationErrorSchema).optional(),
});

export type Address = z.infer<typeof addressSchema>;
export type ValidationError = z.infer<typeof validationErrorSchema>;
export type ComparisonResult = z.infer<typeof comparisonResultSchema>;

// NFT Collections
export const collections = pgTable("collections", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCollectionSchema = createInsertSchema(collections).omit({
  id: true,
  createdAt: true,
});

export type Collection = typeof collections.$inferSelect;
export type InsertCollection = z.infer<typeof insertCollectionSchema>;

// Minted addresses per collection
export const mintedAddresses = pgTable("minted_addresses", {
  id: serial("id").primaryKey(),
  collectionId: integer("collection_id")
    .notNull()
    .references(() => collections.id, { onDelete: "cascade" }),
  address: text("address").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertMintedAddressSchema = createInsertSchema(
  mintedAddresses,
).omit({
  id: true,
  createdAt: true,
});

export type MintedAddress = typeof mintedAddresses.$inferSelect;
export type InsertMintedAddress = z.infer<typeof insertMintedAddressSchema>;

// Comparison history
export const comparisons = pgTable("comparisons", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  collectionId: integer("collection_id").references(() => collections.id),
  mintedFileName: text("minted_file_name").notNull(),
  eligibleFileName: text("eligible_file_name").notNull(),
  totalEligible: integer("total_eligible").notNull(),
  totalMinted: integer("total_minted").notNull(),
  remaining: integer("remaining").notNull(),
  invalidAddresses: integer("invalid_addresses"),
  results: jsonb("results").notNull(),
});

export const insertComparisonSchema = createInsertSchema(comparisons).omit({
  id: true,
  createdAt: true,
});

export type Comparison = typeof comparisons.$inferSelect;
export type InsertComparison = z.infer<typeof insertComparisonSchema>;

// Web3 Onboarding
export const web3Onboarding = pgTable("web3_onboarding", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" })
    .unique(),
  hasSeenWelcome: boolean("has_seen_welcome").notNull().default(false),
  hasComparedAddresses: boolean("has_compared_addresses")
    .notNull()
    .default(false),
  hasExtractedAddresses: boolean("has_extracted_addresses")
    .notNull()
    .default(false),
  hasCreatedCollection: boolean("has_created_collection")
    .notNull()
    .default(false),
  hasViewedHistory: boolean("has_viewed_history").notNull().default(false),
  hasUsedMerge: boolean("has_used_merge").notNull().default(false),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertWeb3OnboardingSchema = createInsertSchema(
  web3Onboarding,
).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
});

export type InsertWeb3Onboarding = z.infer<typeof insertWeb3OnboardingSchema>;
export type Web3Onboarding = typeof web3Onboarding.$inferSelect;

// ==================== SAFE WALLET MANAGEMENT ====================

export const safeChains = [
  { id: 1, name: "Ethereum", shortName: "eth" },
  { id: 10, name: "Optimism", shortName: "oeth" },
  { id: 56, name: "BNB Smart Chain", shortName: "bnb" },
  { id: 100, name: "Gnosis", shortName: "gno" },
  { id: 137, name: "Polygon", shortName: "matic" },
  { id: 8453, name: "Base", shortName: "base" },
  { id: 42161, name: "Arbitrum One", shortName: "arb1" },
  { id: 43114, name: "Avalanche", shortName: "avax" },
  { id: 11155111, name: "Sepolia", shortName: "sep" },
] as const;

export type SafeChain = (typeof safeChains)[number];

// Safe Wallets
export const safeWallets = pgTable("safe_wallets", {
  id: serial("id").primaryKey(),
  address: varchar("address", { length: 42 }).notNull(),
  chainId: integer("chain_id").notNull(),
  label: varchar("label", { length: 100 }).notNull(),
  owners: text("owners"),
  threshold: integer("threshold"),
  nonce: integer("nonce").default(0),
  isActive: boolean("is_active").default(true),
  addedBy: varchar("added_by").references(() => users.id),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSafeWalletSchema = createInsertSchema(safeWallets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSafeWallet = z.infer<typeof insertSafeWalletSchema>;
export type SafeWallet = typeof safeWallets.$inferSelect;

// Safe Wallet Token Balances
export const safeBalances = pgTable("safe_balances", {
  id: serial("id").primaryKey(),
  walletId: integer("wallet_id")
    .notNull()
    .references(() => safeWallets.id, { onDelete: "cascade" }),
  tokenAddress: varchar("token_address", { length: 42 }),
  tokenSymbol: varchar("token_symbol", { length: 20 }).notNull(),
  tokenName: varchar("token_name", { length: 100 }),
  tokenDecimals: integer("token_decimals").default(18),
  balance: varchar("balance", { length: 78 }).notNull(),
  balanceUsd: real("balance_usd"),
  lastUpdatedAt: timestamp("last_updated_at").defaultNow(),
});

export const insertSafeBalanceSchema = createInsertSchema(safeBalances).omit({
  id: true,
  lastUpdatedAt: true,
});
export type InsertSafeBalance = z.infer<typeof insertSafeBalanceSchema>;
export type SafeBalance = typeof safeBalances.$inferSelect;

// Safe Pending Transactions
export const safeTxStatuses = [
  "awaiting_confirmations",
  "awaiting_execution",
  "executed",
  "failed",
  "cancelled",
] as const;
export type SafeTxStatus = (typeof safeTxStatuses)[number];

export const safePendingTxs = pgTable("safe_pending_txs", {
  id: serial("id").primaryKey(),
  walletId: integer("wallet_id")
    .notNull()
    .references(() => safeWallets.id, { onDelete: "cascade" }),
  safeTxHash: varchar("safe_tx_hash", { length: 66 }).notNull(),
  to: varchar("to", { length: 42 }).notNull(),
  value: varchar("value", { length: 78 }).default("0"),
  data: text("data"),
  operation: integer("operation").default(0),
  nonce: integer("nonce").notNull(),
  confirmationsRequired: integer("confirmations_required").notNull(),
  confirmationsCount: integer("confirmations_count").default(0),
  confirmations: text("confirmations"),
  status: varchar("status", { length: 30 })
    .$type<SafeTxStatus>()
    .default("awaiting_confirmations"),
  submissionDate: timestamp("submission_date"),
  executedAt: timestamp("executed_at"),
  proposedBy: varchar("proposed_by", { length: 42 }),
  description: text("description"),
  lastSyncedAt: timestamp("last_synced_at").defaultNow(),
});

export const insertSafePendingTxSchema = createInsertSchema(
  safePendingTxs,
).omit({ id: true, lastSyncedAt: true });
export type InsertSafePendingTx = z.infer<typeof insertSafePendingTxSchema>;
export type SafePendingTx = typeof safePendingTxs.$inferSelect;

// Transaction types
export const safeTxTypes = [
  "transfer",
  "contract_interaction",
  "module_transaction",
  "rejection",
  "settings_change",
] as const;
export type SafeTxType = (typeof safeTxTypes)[number];

// Safe Transaction History
export const safeTxHistory = pgTable("safe_tx_history", {
  id: serial("id").primaryKey(),
  walletId: integer("wallet_id")
    .notNull()
    .references(() => safeWallets.id, { onDelete: "cascade" }),
  safeTxHash: varchar("safe_tx_hash", { length: 66 }).notNull().unique(),
  txHash: varchar("tx_hash", { length: 66 }),
  chainId: integer("chain_id").notNull(),
  safeAddress: varchar("safe_address", { length: 42 }).notNull(),
  to: varchar("to", { length: 42 }).notNull(),
  value: varchar("value", { length: 78 }).default("0"),
  data: text("data"),
  dataDecoded: text("data_decoded"),
  operation: integer("operation").default(0),
  nonce: integer("nonce").notNull(),
  txType: varchar("tx_type", { length: 30 })
    .$type<SafeTxType>()
    .default("transfer"),
  status: varchar("status", { length: 30 })
    .$type<SafeTxStatus>()
    .default("awaiting_confirmations"),
  confirmationsRequired: integer("confirmations_required").notNull(),
  confirmationsCount: integer("confirmations_count").default(0),
  confirmations: jsonb("confirmations")
    .$type<
      {
        signer: string;
        signature: string;
        signatureType?: string;
        submittedAt?: string;
        platformUserId?: string;
      }[]
    >()
    .default([]),
  proposerAddress: varchar("proposer_address", { length: 42 }),
  proposerUserId: varchar("proposer_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  executorAddress: varchar("executor_address", { length: 42 }),
  executorUserId: varchar("executor_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  tokenSymbol: varchar("token_symbol", { length: 20 }),
  tokenDecimals: integer("token_decimals"),
  formattedValue: varchar("formatted_value", { length: 100 }),
  submittedAt: timestamp("submitted_at"),
  executedAt: timestamp("executed_at"),
  lastSyncedAt: timestamp("last_synced_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSafeTxHistorySchema = createInsertSchema(safeTxHistory).omit(
  { id: true, createdAt: true, lastSyncedAt: true },
);
export type InsertSafeTxHistory = z.infer<typeof insertSafeTxHistorySchema>;
export type SafeTxHistory = typeof safeTxHistory.$inferSelect;

// Safe Signers mapping
export const safeSigners = pgTable("safe_signers", {
  id: serial("id").primaryKey(),
  walletId: integer("wallet_id")
    .notNull()
    .references(() => safeWallets.id, { onDelete: "cascade" }),
  signerAddress: varchar("signer_address", { length: 42 }).notNull(),
  platformUserId: varchar("platform_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  label: varchar("label", { length: 100 }),
  isActive: boolean("is_active").default(true),
  lastSeenAt: timestamp("last_seen_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSafeSignerSchema = createInsertSchema(safeSigners).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSafeSigner = z.infer<typeof insertSafeSignerSchema>;
export type SafeSigner = typeof safeSigners.$inferSelect;

// ==================== NFT TRADING ====================

// Generated Wallets for NFT trading
export const generatedWallets = pgTable("generated_wallets", {
  id: serial("id").primaryKey(),
  label: varchar("label", { length: 100 }),
  publicAddress: varchar("public_address", { length: 42 }).notNull().unique(),
  encryptedPrivateKey: text("encrypted_private_key").notNull(),
  chain: varchar("chain", { length: 50 }).default("base"),
  createdBy: varchar("created_by").references(() => users.id, {
    onDelete: "set null",
  }),
  isActive: boolean("is_active").default(true),
  nftCount: integer("nft_count").default(0),
  ethBalance: varchar("eth_balance", { length: 50 }),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertGeneratedWalletSchema = createInsertSchema(
  generatedWallets,
).omit({
  id: true,
  createdAt: true,
  lastSyncedAt: true,
});
export type InsertGeneratedWallet = z.infer<typeof insertGeneratedWalletSchema>;
export type GeneratedWallet = typeof generatedWallets.$inferSelect;

// NFT Trading Jobs
export const nftTradingJobs = pgTable("nft_trading_jobs", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  contractAddress: varchar("contract_address", { length: 42 }).notNull(),
  chain: varchar("chain", { length: 50 }).default("base"),
  collectionName: varchar("collection_name", { length: 200 }),
  walletIds: jsonb("wallet_ids").$type<number[]>().default([]),
  tradingMode: varchar("trading_mode", { length: 50 }).default("cycle"),
  actionTypes: jsonb("action_types").$type<string[]>().default(["list", "buy"]),
  minPrice: varchar("min_price", { length: 50 }),
  maxPrice: varchar("max_price", { length: 50 }),
  delayBetweenActions: integer("delay_between_actions").default(60),
  maxActionsPerRun: integer("max_actions_per_run").default(10),
  status: varchar("status", { length: 50 }).default("idle"),
  lastRunAt: timestamp("last_run_at"),
  lastError: text("last_error"),
  totalTransactions: integer("total_transactions").default(0),
  floorPrice: varchar("floor_price", { length: 50 }),
  createdBy: varchar("created_by").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertNftTradingJobSchema = createInsertSchema(
  nftTradingJobs,
).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastRunAt: true,
});
export type InsertNftTradingJob = z.infer<typeof insertNftTradingJobSchema>;
export type NftTradingJob = typeof nftTradingJobs.$inferSelect;

// NFT Trading Logs
export const nftTradingLogs = pgTable("nft_trading_logs", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").references(() => nftTradingJobs.id, {
    onDelete: "cascade",
  }),
  walletId: integer("wallet_id").references(() => generatedWallets.id, {
    onDelete: "set null",
  }),
  action: varchar("action", { length: 50 }).notNull(),
  tokenId: varchar("token_id", { length: 100 }),
  fromAddress: varchar("from_address", { length: 42 }),
  toAddress: varchar("to_address", { length: 42 }),
  price: varchar("price", { length: 50 }),
  txHash: varchar("tx_hash", { length: 66 }),
  status: varchar("status", { length: 50 }).default("pending"),
  errorMessage: text("error_message"),
  gasUsed: varchar("gas_used", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertNftTradingLogSchema = createInsertSchema(
  nftTradingLogs,
).omit({
  id: true,
  createdAt: true,
});
export type InsertNftTradingLog = z.infer<typeof insertNftTradingLogSchema>;
export type NftTradingLog = typeof nftTradingLogs.$inferSelect;

// NFT Trading Sessions
export const nftTradingSessions = pgTable("nft_trading_sessions", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").references(() => nftTradingJobs.id, {
    onDelete: "cascade",
  }),
  status: varchar("status", { length: 50 }).default("running"),
  startedAt: timestamp("started_at").defaultNow(),
  endedAt: timestamp("ended_at"),
  startFloorPrice: varchar("start_floor_price", { length: 50 }),
  endFloorPrice: varchar("end_floor_price", { length: 50 }),
  lowestFloorPrice: varchar("lowest_floor_price", { length: 50 }),
  highestFloorPrice: varchar("highest_floor_price", { length: 50 }),
  totalTradesCompleted: integer("total_trades_completed").default(0),
  totalVolumeEth: varchar("total_volume_eth", { length: 50 }).default("0"),
  totalGasUsedEth: varchar("total_gas_used_eth", { length: 50 }).default("0"),
  lastError: text("last_error"),
});

export const insertNftTradingSessionSchema = createInsertSchema(
  nftTradingSessions,
).omit({
  id: true,
  startedAt: true,
});
export type InsertNftTradingSession = z.infer<
  typeof insertNftTradingSessionSchema
>;
export type NftTradingSession = typeof nftTradingSessions.$inferSelect;

// NFT Floor Price Snapshots
export const nftFloorSnapshots = pgTable("nft_floor_snapshots", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").references(() => nftTradingJobs.id, {
    onDelete: "cascade",
  }),
  sessionId: integer("session_id").references(() => nftTradingSessions.id, {
    onDelete: "cascade",
  }),
  floorPrice: varchar("floor_price", { length: 50 }).notNull(),
  source: varchar("source", { length: 50 }).default("opensea"),
  capturedAt: timestamp("captured_at").defaultNow(),
  tradeCount: integer("trade_count").default(0),
  trigger: varchar("trigger", { length: 50 }).default("periodic"),
});

export const insertNftFloorSnapshotSchema = createInsertSchema(
  nftFloorSnapshots,
).omit({
  id: true,
  capturedAt: true,
});
export type InsertNftFloorSnapshot = z.infer<
  typeof insertNftFloorSnapshotSchema
>;
export type NftFloorSnapshot = typeof nftFloorSnapshots.$inferSelect;
