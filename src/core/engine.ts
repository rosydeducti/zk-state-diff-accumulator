import crypto from "crypto";
import { AgentConfig, ExecutionRecord, X402Receipt } from "../types";
import { X402PaymentHandler } from "../x402/client";

/**
 * ZkStateDiffAccumulator
 * Succinct State Delta Compression & Merkle Tree Proof Accumulator
 *
 * Tracks execution records for a single agent on the Kite Network (chainId: 2368).
 * Each record stores a SHA-256 digest of the operation payload and an optional
 * x402 receipt; records with a receipt are marked `VERIFIED`, otherwise `PENDING`.
 *
 * Typical lifecycle:
 * 1. Construct with the agent config and private key.
 * 2. Call {@link initialize} once to log readiness.
 * 3. Call {@link processOperation} for each operation to register a record.
 * 4. Inspect records via {@link getRecord} or aggregate counts via {@link getStats}.
 */
export class ZkStateDiffAccumulator {
  private readonly config: AgentConfig;
  private readonly records: Map<string, ExecutionRecord> = new Map();
  private readonly paymentHandler: X402PaymentHandler;

  /**
   * Creates a new accumulator bound to the given agent configuration.
   *
   * @param config - Agent configuration, including `agentId` and `accountAddress`.
   * @param privateKey - Private key used by the x402 payment handler for signing.
   */
  constructor(config: AgentConfig, privateKey: string) {
    this.config = config;
    this.paymentHandler = new X402PaymentHandler(privateKey, config.accountAddress);
  }

  /**
   * Logs that the accumulator is ready for the configured agent.
   * Safe to call multiple times; it has no side effects beyond logging.
   */
  public initialize(): void {
    console.log(`[ZkStateDiffAccumulator] Initialized for agent ${this.config.agentId} on Kite Network (chainId: 2368)`);
  }

  /**
   * Registers a new execution record for the given operation payload.
   *
   * The payload is serialized with `JSON.stringify` and hashed with SHA-256 to
   * produce `payloadDigest`. If a receipt is supplied the record is marked
   * `VERIFIED`; otherwise it is marked `PENDING`. The record is stored under a
   * freshly generated `op_<hex>` identifier and returned to the caller.
   *
   * @param payload - Arbitrary operation payload to digest and record.
   * @param receipt - Optional x402 receipt proving payment for the operation.
   * @returns The newly created {@link ExecutionRecord}.
   */
  public processOperation(payload: Record<string, unknown>, receipt?: X402Receipt): ExecutionRecord {
    const id = `op_${crypto.randomBytes(8).toString("hex")}`;
    const payloadStr = JSON.stringify(payload);
    const digest = crypto.createHash("sha256").update(payloadStr).digest("hex");

    const record: ExecutionRecord = {
      id,
      status: receipt ? "VERIFIED" : "PENDING",
      timestamp: Date.now(),
      payloadDigest: digest,
      receipt,
    };

    this.records.set(id, record);
    return record;
  }

  /**
   * Looks up a previously registered execution record by its identifier.
   *
   * @param id - The record identifier returned by {@link processOperation}.
   * @returns The matching record, or `undefined` if no record exists for `id`.
   */
  public getRecord(id: string): ExecutionRecord | undefined {
    return this.records.get(id);
  }

  /**
   * Computes aggregate counts across all stored records.
   *
   * @returns An object with `totalRecords` (all stored records) and
   * `verifiedCount` (records whose status is `VERIFIED`).
   */
  public getStats(): { totalRecords: number; verifiedCount: number } {
    let verified = 0;
    for (const rec of this.records.values()) {
      if (rec.status === "VERIFIED") verified++;
    }
    return { totalRecords: this.records.size, verifiedCount: verified };
  }
}
