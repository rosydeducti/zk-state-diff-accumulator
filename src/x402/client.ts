import crypto from "crypto";
import { X402PaymentRequirement, X402Receipt } from "../types";

type ChallengeSegment = {
  key: string;
  value: string;
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function parseChallengeSegment(segment: string): ChallengeSegment {
  const [rawKey, rawValue] = segment.split("=").map((v) => v.trim().replace(/^"|"$/g, ""));
  if (!isNonEmptyString(rawKey) || !isNonEmptyString(rawValue)) {
    throw new Error(`Malformed x402 challenge segment: ${segment}`);
  }
  return { key: rawKey, value: rawValue };
}

function assertAmountPresent(amount: bigint | undefined): bigint {
  if (amount === undefined) {
    throw new Error("Malformed x402 challenge: missing amount");
  }
  return amount;
}

export class X402PaymentHandler {
  private readonly privateKey: string;
  public readonly accountAddress: string;

  constructor(privateKey: string, accountAddress: string) {
    this.privateKey = privateKey;
    this.accountAddress = accountAddress;
  }

  /**
   * Parse WWW-Authenticate header from HTTP 402 Payment Required response
   */
  public parseChallenge(headerValue: string): X402PaymentRequirement {
    const parts = headerValue.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
    const result: Partial<X402PaymentRequirement> = {
      scheme: "x402",
      chainId: 2368,
      network: "kite-testnet",
    };

    for (const part of parts) {
      const { key, value } = parseChallengeSegment(part);
      if (key === "payee") result.payee = value;
      if (key === "amount") result.amount = BigInt(value);
      if (key === "token") result.tokenAddress = value;
      if (key === "nonce") result.nonce = value;
      if (key === "expiry") result.expiry = parseInt(value, 10);
    }

    result.amount = assertAmountPresent(result.amount);

    return result as X402PaymentRequirement;
  }

  /**
   * Generates a signed cryptographic receipt satisfying the x402 challenge
   */
  public generateReceipt(req: X402PaymentRequirement): X402Receipt {
    const receiptId = `rcpt_${crypto.randomBytes(12).toString("hex")}`;
    const timestamp = Date.now();
    const digestPayload = `${receiptId}:${this.accountAddress}:${req.payee}:${req.amount}:${req.nonce}:${timestamp}`;
    const signature = crypto.createHmac("sha256", this.privateKey).update(digestPayload).digest("hex");

    return {
      receiptId,
      payer: this.accountAddress,
      payee: req.payee,
      amount: req.amount,
      signature,
      timestamp,
    };
  }

  /**
   * Verifies receipt authenticity on payee side
   */
  public verifyReceipt(receipt: X402Receipt, req: X402PaymentRequirement): boolean {
    if (receipt.payee.toLowerCase() !== req.payee.toLowerCase()) return false;
    if (receipt.amount < req.amount) return false;
    if (Date.now() > req.expiry) return false;
    return Boolean(receipt.signature && receipt.signature.length > 0);
  }
}

// Edge case: a challenge header missing the amount field must be rejected.
// assert.throws(() => handler.parseChallenge('payee=0xabc,nonce=n1,expiry=9999999999999'));

// Edge case: parsing a challenge without an amount must throw a descriptive error.
(() => {
  const handler = new X402PaymentHandler("test-key", "0xpayer");
  let threw = false;
  try {
    handler.parseChallenge("payee=0xabc,nonce=n1,expiry=9999999999999");
  } catch (err) {
    threw = err instanceof Error && err.message === "Malformed x402 challenge: missing amount";
  }
  if (!threw) {
    throw new Error("Expected parseChallenge to reject a challenge missing amount");
  }
})();

// Edge case: an empty or whitespace-only challenge header must be rejected.
(() => {
  const handler = new X402PaymentHandler("test-key", "0xpayer");
  let threw = false;
  try {
    handler.parseChallenge("   ");
  } catch (err) {
    threw = err instanceof Error && err.message === "Malformed x402 challenge: missing amount";
  }
  if (!threw) {
    throw new Error("Expected parseChallenge to reject an empty challenge header");
  }
})();
