// Textile FX RFQ API v2 client — Celo mainnet (chain 42220), USDT -> IDRX.
// Docs: https://fx-docs.textilecredit.com/api/v2/rfq.html
//        https://fx-docs.textilecredit.com/api/v2/authentication.html
//
// Flow (keyless / wallet session — no API key needed):
//   1. POST /v2/rfq/preview           — free indicative price, no wallet needed.
//   2. POST /v2/rfq/request           — firm quote, bound to `taker`.
//      First call goes out WITHOUT takerProof; if the API answers
//      401 proof_of_control_required, sign the EIP-712 `TakerControl`
//      challenge with the taker wallet and retry once. A verified proof earns
//      a ~12h grant (bound to this client IP), so later requests omit it.
//      With a partner API key (Authorization: Bearer), NEVER send takerProof.
//   3. Approve `quote.takerPays` of the sell token to `quote.reactor`
//      (reset a non-zero allowance to 0 first — USDT-style tokens reject
//      nonzero -> nonzero). Wait for the approval receipt BEFORE the swap.
//   4. Send `transactions.swap` from the taker wallet BEFORE `quote.expiresAt`
//      (quotes live ~60s). Always broadcast `transactions.swap` itself — the
//      top-level encodedOrder/signature are only the FIRST order of a bundle.
//   5. POST /v2/rfq/{id}/submit { txHash } with X-Rfq-Claim: <claimToken>
//      (or the API key), then poll GET /v2/rfq/{id} until `filled`.
//
// Attribution: with a partner key you may set includeAttribution:true, but this
// agent NEVER does that — our own ERC-8021 tag is appended locally to
// transactions.swap.data before broadcast (see scripts/lib/attribution.mjs),
// so our tag is the only one. `includeAttribution` is left OFF on purpose.
//
// Amounts are DECIMAL STRINGS in base units. Minimum firm size on the
// USDT->IDRX corridor is 1,000,000 base units = 1 USDT (live levels,
// 28 Nov 2026) — the 0.10 USDT faucet grant is BELOW the floor, so the first
// real swap needs a ~1 USDT top-up to the agent wallet. Preview works below
// the floor; a firm request below it comes back 400.
import crypto from "node:crypto";

export const TEXTILE_API = "https://api.textilecredit.com/v2";
export const CHAIN_ID = 42220;
export const USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
export const IDRX = "0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22";
export const TEXTILE_REACTOR = "0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3";

// Live levels, 28 Nov 2026 (GET /v2/rfq/levels?chainId=42220):
//   USDT -> IDRX  minSellAmount 1,000,000 (1 USDT), maxSellAmount 401,965,805,457
//   IDRX -> USDT  minSellAmount 1,849,900 base units IDRX (~18,499 IDR)
export const MIN_SELL_USDT_BASE = 1_000_000n;

export class TextileError extends Error {
  constructor(message, { status = null, reason = null, body = null } = {}) {
    super(message);
    this.name = "TextileError";
    this.status = status;
    this.reason = reason;
    this.body = body;
  }
}

function authHeaders(apiKey, claimToken) {
  const headers = { "Content-Type": "application/json" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  else if (claimToken) headers["X-Rfq-Claim"] = claimToken;
  return headers;
}

async function postJson(path, { body, apiKey = null, claimToken = null, timeoutMs = 30_000 }) {
  const res = await fetch(`${TEXTILE_API}${path}`, {
    method: "POST",
    headers: authHeaders(apiKey, claimToken),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await res.json().catch(() => null);
  return { res, json };
}

async function getJson(path, { apiKey = null, claimToken = null, timeoutMs = 30_000 }) {
  const res = await fetch(`${TEXTILE_API}${path}`, {
    headers: authHeaders(apiKey, claimToken),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await res.json().catch(() => null);
  return { res, json };
}

/** Indicative price, no wallet needed. Same body as request, minus `taker`. */
export async function previewQuote({ sellAmount = null, buyAmount = null }) {
  if ((sellAmount == null) === (buyAmount == null)) {
    throw new Error("previewQuote: send exactly one of sellAmount / buyAmount");
  }
  const body = { chainId: CHAIN_ID, sellToken: USDT, buyToken: IDRX };
  if (sellAmount != null) body.sellAmount = String(sellAmount);
  else body.buyAmount = String(buyAmount);
  const { res, json } = await postJson("/rfq/preview", { body });
  if (!res.ok) {
    throw new TextileError(`preview failed: HTTP ${res.status}`, {
      status: res.status,
      body: json,
    });
  }
  return json.data; // { status: "preview"|"no_quote", sellAmount, buyAmount, feeAmount, takerPays, rateRay, ... }
}

/** Price ladder per pair, with min/max size. No auth. */
export async function getLevels() {
  const { res, json } = await getJson(`/rfq/levels?chainId=${CHAIN_ID}`);
  if (!res.ok) {
    throw new TextileError(`levels failed: HTTP ${res.status}`, {
      status: res.status,
      body: json,
    });
  }
  return json.data;
}

// --- Proof of control (keyless callers only) -------------------------------
// EIP-712, domain { name: "Textile Taker Control", version: "1", chainId },
// type TakerControl { taker: address, chainId: uint256, nonce: bytes32,
//                      issuedAt: uint256 }, issuedAt = Unix milliseconds,
// valid 60s. `signer` is any ethers v6 Signer (only signTypedData is used).
export const TAKER_CONTROL_DOMAIN = (chainId) => ({
  name: "Textile Taker Control",
  version: "1",
  chainId,
});
export const TAKER_CONTROL_TYPES = {
  TakerControl: [
    { name: "taker", type: "address" },
    { name: "chainId", type: "uint256" },
    { name: "nonce", type: "bytes32" },
    { name: "issuedAt", type: "uint256" },
  ],
};

export async function signTakerProof(signer, chainId = CHAIN_ID) {
  const taker = await signer.getAddress();
  const nonce = "0x" + crypto.randomBytes(32).toString("hex");
  const issuedAt = Date.now();
  const signature = await signer.signTypedData(
    TAKER_CONTROL_DOMAIN(chainId),
    TAKER_CONTROL_TYPES,
    { taker, chainId: BigInt(chainId), nonce, issuedAt: BigInt(issuedAt) },
  );
  return { nonce, issuedAt, signature };
}

/**
 * Firm quote. Blocks while makers answer (reply budget ~750ms, worst case
 * ~70s with the decimals preflight — client timeout is 75s per the docs).
 * With an API key: Bearer auth, no takerProof. Without one: try unsigned
 * first, sign TakerControl only if asked (401 proof_of_control_required).
 */
export async function requestFirmQuote({
  sellAmount = null,
  buyAmount = null,
  taker,
  signer = null,
  apiKey = null,
}) {
  if ((sellAmount == null) === (buyAmount == null)) {
    throw new Error("requestFirmQuote: send exactly one of sellAmount / buyAmount");
  }
  if (!taker) throw new Error("requestFirmQuote: taker address required");
  if (!apiKey && !signer) {
    throw new Error("requestFirmQuote: keyless requests need a signer for takerProof");
  }
  const body = { chainId: CHAIN_ID, sellToken: USDT, buyToken: IDRX, taker };
  if (sellAmount != null) body.sellAmount = String(sellAmount);
  else body.buyAmount = String(buyAmount);
  // NOTE: includeAttribution is deliberately NOT set — our ERC-8021 tag is
  // appended locally to transactions.swap.data (see attribution.mjs).
  const send = (extra = {}) =>
    postJson("/rfq/request", { body: { ...body, ...extra }, apiKey, timeoutMs: 75_000 });

  let { res, json } = await send();
  if (res.status === 401 && json?.error?.details?.reason === "proof_of_control_required") {
    const takerProof = await signTakerProof(signer, CHAIN_ID);
    ({ res, json } = await send({ takerProof }));
  }
  if (!res.ok) {
    const reason = json?.error?.details?.reason ?? json?.error?.message ?? `HTTP ${res.status}`;
    throw new TextileError(`firm quote failed: ${reason}`, {
      status: res.status,
      reason,
      body: json,
    });
  }
  const data = json.data;
  if (data.status === "no_quote") {
    throw new TextileError(`no_quote: ${data.reason ?? "no maker priced this size"}`, {
      reason: data.reason ?? "no_quote",
      body: json,
    });
  }
  return data; // { rfqId, claimToken, status: "quoted", quote: {...}, transactions: { approval, swap }, routing }
}

/** Report the broadcast swap hash. Idempotent on the same hash. */
export async function submitTx({ rfqId, txHash, claimToken = null, apiKey = null }) {
  const { res, json } = await postJson(`/rfq/${rfqId}/submit`, {
    body: { txHash },
    apiKey,
    claimToken,
  });
  if (!res.ok) {
    throw new TextileError(`submit failed: HTTP ${res.status}`, {
      status: res.status,
      body: json,
    });
  }
  return json.data;
}

/** Poll the RFQ status until it leaves `quoted`/`submitted` (or timeout). */
export async function getStatus({ rfqId, claimToken = null, apiKey = null }) {
  const { res, json } = await getJson(`/rfq/${rfqId}`, { apiKey, claimToken });
  if (!res.ok) {
    throw new TextileError(`status failed: HTTP ${res.status}`, {
      status: res.status,
      body: json,
    });
  }
  return json.data; // { status: quoted|submitted|filled|failed|expired|no_quote, ... }
}

/** Release a live quote (frees the maker reservation; slot stays held). */
export async function cancelQuote({ rfqId, claimToken = null, apiKey = null }) {
  const { res, json } = await postJson(`/rfq/${rfqId}/cancel`, {
    body: {},
    apiKey,
    claimToken,
  });
  if (!res.ok) {
    throw new TextileError(`cancel failed: HTTP ${res.status}`, {
      status: res.status,
      body: json,
    });
  }
  return json.data;
}
