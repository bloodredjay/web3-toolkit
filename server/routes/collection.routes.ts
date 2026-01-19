import { Router } from "express";
import multer from "multer";
import { requireRole } from "../auth";
import { storage } from "../storage";
import Papa from "papaparse";
import * as XLSX from "xlsx";

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

function isValidEvmAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

function parseFile(
  filename: string,
  buffer: Buffer,
): { addresses: Array<{ address: string }>; invalidCount: number } {
  const ext = filename.toLowerCase().split(".").pop();
  const addresses: Array<{ address: string }> = [];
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
            addresses.push({ address: trimmed.toLowerCase() });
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
          addresses.push({ address: addr.trim().toLowerCase() });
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
              addresses.push({ address: trimmed.toLowerCase() });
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

// Get all collections
router.get("/", requireRole("web3"), async (req, res) => {
  try {
    const collections = await storage.getCollections();
    const collectionsWithCounts = await Promise.all(
      collections.map(async (collection) => ({
        ...collection,
        addressCount: await storage.getMintedAddressCount(collection.id),
      })),
    );
    res.json(collectionsWithCounts);
  } catch (error) {
    console.error("Error fetching collections:", error);
    res.status(500).json({
      error: "Failed to fetch collections",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get single collection with addresses
router.get("/:id", requireRole("web3"), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const collection = await storage.getCollection(id);

    if (!collection) {
      return res.status(404).json({ error: "Collection not found" });
    }

    const addresses = await storage.getMintedAddresses(id);
    res.json({
      ...collection,
      addresses,
      addressCount: addresses.length,
    });
  } catch (error) {
    console.error("Error fetching collection:", error);
    res.status(500).json({
      error: "Failed to fetch collection",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Create new collection
router.post("/", requireRole("web3"), async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return res.status(400).json({ error: "Collection name is required" });
    }

    const collection = await storage.createCollection({
      name: name.trim(),
      description: description?.trim() || null,
    });

    res.status(201).json({ ...collection, addressCount: 0 });
  } catch (error: any) {
    console.error("Error creating collection:", error);
    if (error.code === "23505") {
      return res
        .status(409)
        .json({ error: "A collection with this name already exists" });
    }
    res.status(500).json({
      error: "Failed to create collection",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Delete collection
router.delete("/:id", requireRole("web3"), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const collection = await storage.getCollection(id);

    if (!collection) {
      return res.status(404).json({ error: "Collection not found" });
    }

    await storage.deleteCollection(id);
    res.status(204).send();
  } catch (error) {
    console.error("Error deleting collection:", error);
    res.status(500).json({
      error: "Failed to delete collection",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Add addresses to collection from text/paste
router.post("/:id/addresses", requireRole("web3"), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { addresses } = req.body;

    const collection = await storage.getCollection(id);
    if (!collection) {
      return res.status(404).json({ error: "Collection not found" });
    }

    if (!addresses || !Array.isArray(addresses)) {
      return res.status(400).json({ error: "Addresses array is required" });
    }

    const validAddresses: string[] = [];
    const invalidAddresses: { address: string; error: string }[] = [];

    for (const addr of addresses) {
      if (typeof addr !== "string") continue;
      const trimmed = addr.trim();
      if (!trimmed) continue;

      if (isValidEvmAddress(trimmed)) {
        validAddresses.push(trimmed.toLowerCase());
      } else {
        invalidAddresses.push({
          address: trimmed,
          error: "Invalid EVM address format",
        });
      }
    }

    const addedCount = await storage.addMintedAddresses(id, validAddresses);
    const totalCount = await storage.getMintedAddressCount(id);

    res.json({
      added: addedCount,
      skipped: validAddresses.length - addedCount,
      invalid: invalidAddresses.length,
      totalInCollection: totalCount,
      invalidAddresses: invalidAddresses.slice(0, 10),
    });
  } catch (error) {
    console.error("Error adding addresses:", error);
    res.status(500).json({
      error: "Failed to add addresses",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Upload file to add addresses to collection
router.post(
  "/:id/upload",
  requireRole("web3"),
  upload.single("file"),
  async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const file = req.file;

      const collection = await storage.getCollection(id);
      if (!collection) {
        return res.status(404).json({ error: "Collection not found" });
      }

      if (!file) {
        return res.status(400).json({ error: "File is required" });
      }

      const parsed = parseFile(file.originalname, file.buffer);
      const validAddresses = parsed.addresses.map((a) =>
        a.address.toLowerCase(),
      );

      const addedCount = await storage.addMintedAddresses(id, validAddresses);
      const totalCount = await storage.getMintedAddressCount(id);

      res.json({
        filename: file.originalname,
        found: parsed.addresses.length,
        added: addedCount,
        skipped: validAddresses.length - addedCount,
        invalid: parsed.invalidCount,
        totalInCollection: totalCount,
      });
    } catch (error) {
      console.error("Error uploading file to collection:", error);
      res.status(500).json({
        error: "Failed to upload file",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
);

// Remove address from collection
router.delete(
  "/:id/addresses/:address",
  requireRole("web3"),
  async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const address = req.params.address;

      const collection = await storage.getCollection(id);
      if (!collection) {
        return res.status(404).json({ error: "Collection not found" });
      }

      await storage.removeMintedAddress(id, address);
      res.status(204).send();
    } catch (error) {
      console.error("Error removing address:", error);
      res.status(500).json({
        error: "Failed to remove address",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
);

// Download collection addresses as CSV
router.get("/:id/download", requireRole("web3"), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const collection = await storage.getCollection(id);

    if (!collection) {
      return res.status(404).json({ error: "Collection not found" });
    }

    const addresses = await storage.getMintedAddresses(id);
    const csv = addresses.join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${collection.name}_minted_addresses.csv"`,
    );
    res.send(csv);
  } catch (error) {
    console.error("Error downloading collection:", error);
    res.status(500).json({
      error: "Failed to download collection",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

export default router;
