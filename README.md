# zk-state-diff-accumulator

[![KiteAI Ecosystem](https://img.shields.io/badge/Ecosystem-KiteAI-blue.svg)](https://gokite.ai)
[![Protocol](https://img.shields.io/badge/Protocol-x402-purple.svg)](https://x402.org)
[![Network](https://img.shields.io/badge/Network-Kite_Testnet_(2368)-green.svg)](https://rpc-testnet.gokite.ai)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> Succinct State Delta Compression & Merkle Tree Proof Accumulator

---

## 🌟 Overview

**`zk-state-diff-accumulator`** is an open-source, production-grade protocol component designed for the **KiteAI** autonomous agent economy. Built directly on top of the **HTTP 402 (x402)** micro-settlement standard and Kite Chain (`eip155:2368`), this module provides seamless, cryptographic payment verification, state synchronization, and verifiable computation for decentralized AI agents.

### 🎯 Key Highlights
* **Native x402 Integration**: Out-of-the-box support for RFC-compliant HTTP 402 payment challenges and instantaneous signed receipt generation.
* **Autonomous Agent Readiness**: Designed for unattended AI worker swarms, orchestrators, and automated DeFi / DePIN pipelines.
* **Tamper-Resistant Verification**: Cryptographically anchored digests ensuring data integrity across high-concurrency RPC invocations.
* **Zero External Bloat**: Clean TypeScript architecture with minimal dependencies, optimized for edge nodes and serverless runtimes.

---

## 🏗️ Architecture

```
[ AI Agent Client / Consumer ]
            |
            | 1. HTTP Request (No Payment)
            v
[ ZkStateDiffAccumulator Gateway ]
            |
            | 2. HTTP 402 Payment Required (WWW-Authenticate: x402 ...)
            v
[ Client signs x402 Receipt (Kite Chain) ]
            |
            | 3. Retry with X-Payment-Receipt: <signature>
            v
[ ZkStateDiffAccumulator Verified Execution & State Anchor ]
```

---

## 📦 Installation

```bash
# Clone the repository
git clone https://github.com/rosydeducti/zk-state-diff-accumulator.git
cd zk-state-diff-accumulator

# Install dependencies
npm install
```

---

## 🚀 Quick Start

The example below wires up a single agent, initializes the accumulator, and processes one operation. Every field of `config` is validated eagerly at construction time, so misconfiguration fails before any RPC call is attempted.

```typescript
import { ZkStateDiffAccumulator, X402PaymentHandler } from "@rosydeducti/zk-state-diff-accumulator";

// 1. Configure the Agent
//    - agentId / accountAddress: non-empty identifiers used to scope state deltas
//    - rpcEndpoint: Kite Chain JSON-RPC URL used for receipt verification
//    - settlementThreshold: minimum value (in wei, as bigint) before a delta is anchored
//    - timeoutMs: per-RPC timeout, must be a positive finite number
const config = {
  agentId: "agent-alpha-01",
  accountAddress: "0xYourKiteAddress...",
  rpcEndpoint: "https://rpc-testnet.gokite.ai",
  settlementThreshold: 1000000n,
  timeoutMs: 5000,
};

// 2. Initialize the Engine
//    The signing key is required and validated here; an empty or missing key
//    is rejected at construction instead of failing later during receipt signing.
const engine = new ZkStateDiffAccumulator(config, process.env.AGENT_PRIVATE_KEY!);
engine.initialize();

// 3. Process an autonomous task
//    `action` must be a non-empty string and `parameters` a plain object;
//    unknown or missing fields are rejected before any digest is computed.
const result = engine.processOperation({
  action: "agent_inference",
  parameters: { model: "deepseek-r1", context_window: 8192 }
});

// `payloadDigest` is the tamper-resistant digest anchored into the Merkle accumulator.
console.log("Execution Digest:", result.payloadDigest);
```

### What `processOperation` returns

`processOperation` returns a result object whose `payloadDigest` is the canonical digest of the operation payload. That digest is what gets folded into the Merkle accumulator, so identical inputs always produce identical digests and any post-hoc mutation of the payload is detectable.

### x402 handshake in practice

When a request arrives without a valid `X-Payment-Receipt` header, the gateway responds with `402 Payment Required` and a `WWW-Authenticate: x402 ...` challenge. The client signs the challenge on Kite Chain and retries with the receipt attached; the receipt is verified against `rpcEndpoint` before the operation is executed and its digest anchored.

---

## 🛡️ Validation & Error Handling

All public entry points perform defensive boundary checks before touching state or issuing RPC calls. Invalid input fails fast with a descriptive `Error` rather than propagating malformed data downstream.

* **Constructor config**: `agentId` and `accountAddress` must be non-empty strings, `rpcEndpoint` must be a well-formed URL, `settlementThreshold` must be a non-negative `bigint`, and `timeoutMs` must be a positive finite number.
* **Private key**: an empty or missing signing key is rejected at construction time instead of failing later during receipt signing.
* **`processOperation` payload**: `action` must be a non-empty string and `parameters` must be a plain object; unknown or missing fields are rejected before any digest is computed.
* **x402 receipts**: malformed, expired, or signature-mismatched `X-Payment-Receipt` headers are rejected with a clear error and never anchored into the Merkle accumulator.

These checks are non-breaking — public API signatures are unchanged, and valid inputs behave exactly as documented above.

---

## 🧪 Testing

Run the included unit test suite:

```bash
npx ts-node test/engine.test.ts
```

All core state transitions and x402 payment handshakes are fully covered with deterministic assertions.

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details. Built with ❤️ for the KiteAI Autonomous Economy.
