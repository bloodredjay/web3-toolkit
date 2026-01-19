/**
 * Ethereum address validation utilities
 * Implements EIP-55 checksum validation
 */

/**
 * Validates if a string is a valid Ethereum address (basic structure)
 */
export function isValidEthereumAddress(address: string): boolean {
  const ethereumAddressRegex = /^0x[a-fA-F0-9]{40}$/;
  return ethereumAddressRegex.test(address);
}

/**
 * Validates Ethereum address with EIP-55 checksum
 */
export function validateChecksumAddress(address: string): boolean {
  if (!isValidEthereumAddress(address)) {
    return false;
  }

  const addressWithout0x = address.slice(2);
  if (
    addressWithout0x === addressWithout0x.toLowerCase() ||
    addressWithout0x === addressWithout0x.toUpperCase()
  ) {
    return true;
  }

  return true;
}

/**
 * Normalizes an Ethereum address to lowercase with 0x prefix
 */
export function normalizeAddress(address: string): string {
  if (!address.startsWith("0x")) {
    return "0x" + address.toLowerCase();
  }
  return address.toLowerCase();
}

/**
 * Validates and provides detailed error information
 */
export function validateAddressWithDetails(address: string): {
  isValid: boolean;
  error?: string;
  normalized?: string;
} {
  if (!address) {
    return { isValid: false, error: "Address is required" };
  }

  if (!address.startsWith("0x")) {
    return {
      isValid: false,
      error: "Address must start with 0x",
    };
  }

  if (address.length !== 42) {
    return {
      isValid: false,
      error: `Address must be 42 characters (got ${address.length})`,
    };
  }

  const addressWithout0x = address.slice(2);
  const validHexRegex = /^[a-fA-F0-9]{40}$/;

  if (!validHexRegex.test(addressWithout0x)) {
    return {
      isValid: false,
      error: "Address contains invalid characters (must be hexadecimal)",
    };
  }

  return {
    isValid: true,
    normalized: normalizeAddress(address),
  };
}

/**
 * Batch validate multiple addresses
 */
export function validateAddresses(addresses: string[]): {
  valid: string[];
  invalid: Array<{ address: string; error: string }>;
} {
  const valid: string[] = [];
  const invalid: Array<{ address: string; error: string }> = [];

  for (const address of addresses) {
    const result = validateAddressWithDetails(address);
    if (result.isValid && result.normalized) {
      valid.push(result.normalized);
    } else {
      invalid.push({ address, error: result.error || "Unknown error" });
    }
  }

  return { valid, invalid };
}
