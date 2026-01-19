import { Router } from "express";
import multer from "multer";
import { requireRole } from "../auth";
import { storage } from "../storage";
import { isValidEthereumAddress } from "@shared/ethereum";
import Papa from "papaparse";
import * as XLSX from "xlsx";

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// Extract EVM addresses from text content
function extractEvmAddresses(text: string): string[] {
  const addressRegex = /0x[a-fA-F0-9]{40}/g;
  const matches = text.match(addressRegex) || [];
  return [...new Set(matches.map((addr) => addr.toLowerCase()))];
}

// Check if address is valid EVM format
function isValidEvmAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

// Convert file buffer to text
async function fileToText(filename: string, buffer: Buffer): Promise<string> {
  const ext = filename.toLowerCase().split(".").pop();

  if (ext === "csv" || ext === "txt") {
    return buffer.toString("utf-8");
  }

  if (ext === "json") {
    return buffer.toString("utf-8");
  }

  if (ext === "xlsx" || ext === "xls") {
    const workbook = XLSX.read(buffer);
    let text = "";
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      text += XLSX.utils.sheet_to_csv(sheet) + "\n";
    }
    return text;
  }

  return buffer.toString("utf-8");
}

// Parse file and extract addresses
function parseFile(
  filename: string,
  buffer: Buffer,
): {
  addresses: Array<{
    address: string;
    username?: string;
    points?: number;
    rank?: number;
  }>;
  invalidCount: number;
} {
  const ext = filename.toLowerCase().split(".").pop();
  const addresses: Array<{
    address: string;
    username?: string;
    points?: number;
    rank?: number;
  }> = [];
  let invalidCount = 0;

  try {
    if (ext === "csv" || ext === "txt") {
      const content = buffer.toString("utf-8");
      const parsed = Papa.parse(content, {
        header: true,
        skipEmptyLines: true,
      });

      for (const row of parsed.data as any[]) {
        const addressField =
          row.address ||
          row.Address ||
          row.wallet ||
          row.Wallet ||
          Object.values(row)[0];
        if (addressField && typeof addressField === "string") {
          const trimmed = addressField.trim();
          if (isValidEvmAddress(trimmed)) {
            addresses.push({
              address: trimmed.toLowerCase(),
              username: row.username || row.Username || row.name || row.Name,
              points:
                parseFloat(
                  row.points || row.Points || row.score || row.Score,
                ) || undefined,
              rank: parseInt(row.rank || row.Rank) || undefined,
            });
          } else {
            invalidCount++;
          }
        }
      }
    } else if (ext === "json") {
      const content = buffer.toString("utf-8");
      const data = JSON.parse(content);
      const items = Array.isArray(data) ? data : [data];

      for (const item of items) {
        const addr = item.address || item.wallet || item;
        if (typeof addr === "string" && isValidEvmAddress(addr.trim())) {
          addresses.push({
            address: addr.trim().toLowerCase(),
            username: item.username || item.name,
            points: item.points || item.score,
            rank: item.rank,
          });
        } else if (typeof addr === "string") {
          invalidCount++;
        }
      }
    } else if (ext === "xlsx" || ext === "xls") {
      const workbook = XLSX.read(buffer);
      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet) as any[];

        for (const row of rows) {
          const addressField =
            row.address ||
            row.Address ||
            row.wallet ||
            row.Wallet ||
            Object.values(row)[0];
          if (addressField && typeof addressField === "string") {
            const trimmed = addressField.trim();
            if (isValidEvmAddress(trimmed)) {
              addresses.push({
                address: trimmed.toLowerCase(),
                username: row.username || row.Username || row.name || row.Name,
                points:
                  parseFloat(
                    row.points || row.Points || row.score || row.Score,
                  ) || undefined,
                rank: parseInt(row.rank || row.Rank) || undefined,
              });
            } else {
              invalidCount++;
            }
          }
        }
      }
    }
  } catch (error) {
    console.error("Error parsing file:", error);
  }

  return { addresses, invalidCount };
}

// Compare two files
router.post(
  "/compare",
  requireRole("web3"),
  upload.fields([{ name: "minted" }, { name: "eligible" }]),
  async (req: any, res) => {
    try {
      const files = req.files as {
        minted?: Express.Multer.File[];
        eligible?: Express.Multer.File[];
      };

      if (!files.minted?.[0] || !files.eligible?.[0]) {
        return res
          .status(400)
          .json({ error: "Both minted and eligible files are required" });
      }

      const mintedFile = files.minted[0];
      const eligibleFile = files.eligible[0];

      const mintedParsed = parseFile(
        mintedFile.originalname,
        mintedFile.buffer,
      );
      const eligibleParsed = parseFile(
        eligibleFile.originalname,
        eligibleFile.buffer,
      );

      const mintedSet = new Set(
        mintedParsed.addresses.map((a) => a.address.toLowerCase()),
      );

      const notMinted = eligibleParsed.addresses.filter(
        (addr) => !mintedSet.has(addr.address.toLowerCase()),
      );

      const result = {
        notMinted,
        stats: {
          totalEligible: eligibleParsed.addresses.length,
          totalMinted: mintedParsed.addresses.length,
          remaining: notMinted.length,
          invalidAddresses:
            mintedParsed.invalidCount + eligibleParsed.invalidCount,
        },
      };

      // Save comparison to history
      await storage.createComparison({
        mintedFileName: mintedFile.originalname,
        eligibleFileName: eligibleFile.originalname,
        totalEligible: result.stats.totalEligible,
        totalMinted: result.stats.totalMinted,
        remaining: result.stats.remaining,
        invalidAddresses: result.stats.invalidAddresses,
        results: result,
      });

      res.json(result);
    } catch (error) {
      console.error("Error comparing files:", error);
      res.status(500).json({
        error: "Failed to compare files",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
);

// Compare with collection
router.post(
  "/compare-collection",
  requireRole("web3"),
  upload.single("eligible"),
  async (req: any, res) => {
    try {
      const file = req.file;
      const { collectionId } = req.body;

      if (!file) {
        return res.status(400).json({ error: "Eligible file is required" });
      }

      if (!collectionId) {
        return res.status(400).json({ error: "Collection ID is required" });
      }

      const collection = await storage.getCollection(parseInt(collectionId));
      if (!collection) {
        return res.status(404).json({ error: "Collection not found" });
      }

      const mintedAddresses = await storage.getMintedAddresses(collection.id);
      const eligibleParsed = parseFile(file.originalname, file.buffer);

      const mintedSet = new Set(mintedAddresses.map((a) => a.toLowerCase()));

      const notMinted = eligibleParsed.addresses.filter(
        (addr) => !mintedSet.has(addr.address.toLowerCase()),
      );

      const result = {
        notMinted,
        stats: {
          totalEligible: eligibleParsed.addresses.length,
          totalMinted: mintedAddresses.length,
          remaining: notMinted.length,
          invalidAddresses: eligibleParsed.invalidCount,
        },
      };

      await storage.createComparison({
        collectionId: collection.id,
        mintedFileName: collection.name,
        eligibleFileName: file.originalname,
        totalEligible: result.stats.totalEligible,
        totalMinted: result.stats.totalMinted,
        remaining: result.stats.remaining,
        invalidAddresses: result.stats.invalidAddresses,
        results: result,
      });

      res.json(result);
    } catch (error) {
      console.error("Error comparing with collection:", error);
      res.status(500).json({
        error: "Failed to compare with collection",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
);

// Get comparison history
router.get("/comparisons", requireRole("web3"), async (req, res) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const comparisons = await storage.getComparisons(limit);
    res.json(comparisons);
  } catch (error) {
    console.error("Error fetching comparisons:", error);
    res.status(500).json({
      error: "Failed to fetch comparison history",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get single comparison
router.get("/comparisons/:id", requireRole("web3"), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const comparison = await storage.getComparison(id);

    if (!comparison) {
      return res.status(404).json({ error: "Comparison not found" });
    }

    res.json(comparison);
  } catch (error) {
    console.error("Error fetching comparison:", error);
    res.status(500).json({
      error: "Failed to fetch comparison",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Extract addresses from files
router.post(
  "/extract",
  requireRole("web3"),
  upload.array("files", 100),
  async (req: any, res) => {
    try {
      const files = req.files as Express.Multer.File[];

      if (!files || files.length === 0) {
        return res.status(400).json({ error: "At least one file is required" });
      }

      if (files.length > 100) {
        return res
          .status(400)
          .json({ error: "Maximum 100 files allowed per extraction" });
      }

      const allAddresses = new Set<string>();
      const processedFiles: string[] = [];
      let filesWithAddresses = 0;

      for (const file of files) {
        try {
          const textContent = await fileToText(file.originalname, file.buffer);

          if (textContent && textContent.length > 0) {
            const addresses = extractEvmAddresses(textContent);
            if (addresses.length > 0) {
              filesWithAddresses++;
              addresses.forEach((addr) => allAddresses.add(addr));
            }
            processedFiles.push(file.originalname);
          }
        } catch (e) {
          console.error(`Error processing file ${file.originalname}:`, e);
        }
      }

      const uniqueAddresses = Array.from(allAddresses);
      const displayName =
        files.length === 1
          ? files[0].originalname
          : `${files.length} files (${filesWithAddresses} with addresses)`;

      res.json({
        filename: displayName,
        totalFound: uniqueAddresses.length,
        addresses: uniqueAddresses,
        filesProcessed: processedFiles.length,
        filesWithAddresses: filesWithAddresses,
      });
    } catch (error) {
      console.error("Error extracting addresses:", error);
      res.status(500).json({
        error: "Failed to extract addresses",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
);

// Merge addresses from multiple files
router.post(
  "/merge",
  requireRole("web3"),
  upload.array("files", 100),
  async (req: any, res) => {
    try {
      const files = req.files as Express.Multer.File[];
      const { dedup } = req.body;
      const shouldDedup = dedup !== "false";

      if (!files || files.length === 0) {
        return res.status(400).json({ error: "At least one file is required" });
      }

      const allAddresses: string[] = [];

      for (const file of files) {
        const parsed = parseFile(file.originalname, file.buffer);
        allAddresses.push(...parsed.addresses.map((a) => a.address));
      }

      const result = shouldDedup ? [...new Set(allAddresses)] : allAddresses;

      res.json({
        totalFiles: files.length,
        totalAddresses: allAddresses.length,
        uniqueAddresses: new Set(allAddresses).size,
        result: result,
        deduped: shouldDedup,
      });
    } catch (error) {
      console.error("Error merging files:", error);
      res.status(500).json({
        error: "Failed to merge files",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
);

// Find duplicates across files
router.post(
  "/duplicates",
  requireRole("web3"),
  upload.array("files", 100),
  async (req: any, res) => {
    try {
      const files = req.files as Express.Multer.File[];

      if (!files || files.length < 2) {
        return res
          .status(400)
          .json({
            error: "At least two files are required to check duplicates",
          });
      }

      const fileAddresses: Map<string, Set<string>> = new Map();
      const addressCount: Map<string, number> = new Map();

      for (const file of files) {
        const parsed = parseFile(file.originalname, file.buffer);
        const addresses = new Set(
          parsed.addresses.map((a) => a.address.toLowerCase()),
        );
        fileAddresses.set(file.originalname, addresses);

        for (const addr of addresses) {
          addressCount.set(addr, (addressCount.get(addr) || 0) + 1);
        }
      }

      const duplicates = Array.from(addressCount.entries())
        .filter(([_, count]) => count > 1)
        .map(([address, count]) => ({
          address,
          appearsIn: count,
          files: Array.from(fileAddresses.entries())
            .filter(([_, addrs]) => addrs.has(address))
            .map(([name]) => name),
        }));

      res.json({
        totalFiles: files.length,
        totalDuplicates: duplicates.length,
        duplicates: duplicates.sort((a, b) => b.appearsIn - a.appearsIn),
      });
    } catch (error) {
      console.error("Error checking duplicates:", error);
      res.status(500).json({
        error: "Failed to check duplicates",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
);

export default router;
