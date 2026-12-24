/**
 * Core Type Definitions for zk-state-diff-accumulator
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

export interface X402PaymentRequirement {
  scheme: "x402";
  network: "kite-testnet" | "kite-mainnet";
  chainId: number; // 2368 for Kite Testnet
  payee: string;
  amount: bigint;
  tokenAddress: string;
  nonce: string;
  expiry: number;
}

export interface X402Receipt {
  receiptId: string;
  payer: string;
  payee: string;
  amount: bigint;
  signature: string;
  timestamp: number;
  blockNumber?: number;
}

export interface AgentConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

export interface ExecutionRecord {
  id: string;
  status: "PENDING" | "VERIFIED" | "FAILED";
  timestamp: number;
  payloadDigest: string;
  receipt?: X402Receipt;
}

const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
const NON_EMPTY_PATTERN = /\S/;
const VALID_NETWORKS: ReadonlyArray<X402PaymentRequirement["network"]> = [
  "kite-testnet",
  "kite-mainnet",
];
const VALID_STATUSES: ReadonlyArray<ExecutionRecord["status"]> = [
  "PENDING",
  "VERIFIED",
  "FAILED",
];

function assertNonEmptyString(value: unknown, field: string): asserts value is string {
  if (typeof value !== "string" || !NON_EMPTY_PATTERN.test(value)) {
    throw new TypeError(`${field} must be a non-empty string`);
  }
}

function assertAddress(value: unknown, field: string): asserts value is string {
  assertNonEmptyString(value, field);
  if (!ADDRESS_PATTERN.test(value)) {
    throw new RangeError(`${field} must be a valid 0x-prefixed 20-byte address`);
  }
}

function assertFiniteNumber(value: unknown, field: string): asserts value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${field} must be a finite number`);
  }
}

function assertPositiveBigInt(value: unknown, field: string): asserts value is bigint {
  if (typeof value !== "bigint") {
    throw new TypeError(`${field} must be a bigint`);
  }
  if (value <= 0n) {
    throw new RangeError(`${field} must be greater than zero`);
  }
}

/**
 * Validates an X402 payment requirement at the boundary before it is used for
 * settlement or proof construction. Throws on malformed input.
 */
export function assertValidPaymentRequirement(
  requirement: X402PaymentRequirement,
  now: number = Date.now(),
): void {
  if (requirement.scheme !== "x402") {
    throw new RangeError(`scheme must be "x402", received ${String(requirement.scheme)}`);
  }
  if (!VALID_NETWORKS.includes(requirement.network)) {
    throw new RangeError(`network must be one of ${VALID_NETWORKS.join(", ")}`);
  }
  assertFiniteNumber(requirement.chainId, "chainId");
  if (!Number.isInteger(requirement.chainId) || requirement.chainId <= 0) {
    throw new RangeError("chainId must be a positive integer");
  }
  assertAddress(requirement.payee, "payee");
  assertAddress(requirement.tokenAddress, "tokenAddress");
  assertPositiveBigInt(requirement.amount, "amount");
  assertNonEmptyString(requirement.nonce, "nonce");
  assertFiniteNumber(requirement.expiry, "expiry");
  if (requirement.expiry <= now) {
    throw new RangeError("expiry must be in the future");
  }
}

/**
 * Validates an X402 receipt before it is attached to an execution record.
 */
export function assertValidReceipt(receipt: X402Receipt): void {
  assertNonEmptyString(receipt.receiptId, "receiptId");
  assertAddress(receipt.payer, "payer");
  assertAddress(receipt.payee, "payee");
  assertPositiveBigInt(receipt.amount, "amount");
  assertNonEmptyString(receipt.signature, "signature");
  assertFiniteNumber(receipt.timestamp, "timestamp");
  if (receipt.timestamp < 0) {
    throw new RangeError("timestamp must not be negative");
  }
  if (receipt.blockNumber !== undefined) {
    assertFiniteNumber(receipt.blockNumber, "blockNumber");
    if (!Number.isInteger(receipt.blockNumber) || receipt.blockNumber < 0) {
      throw new RangeError("blockNumber must be a non-negative integer");
    }
  }
}

/**
 * Validates an execution record and, when present, its nested receipt.
 */
export function assertValidExecutionRecord(record: ExecutionRecord): void {
  assertNonEmptyString(record.id, "id");
  if (!VALID_STATUSES.includes(record.status)) {
    throw new RangeError(`status must be one of ${VALID_STATUSES.join(", ")}`);
  }
  assertFiniteNumber(record.timestamp, "timestamp");
  if (record.timestamp < 0) {
    throw new RangeError("timestamp must not be negative");
  }
  assertNonEmptyString(record.payloadDigest, "payloadDigest");
  if (record.receipt !== undefined) {
    assertValidReceipt(record.receipt);
  }
}
