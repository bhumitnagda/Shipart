/**
 * Terminal block explorer for the local Shipart chain.
 *
 *   npm run explorer                 # print the whole chain
 *   LAST=5 npm run explorer          # only the last 5 blocks
 *   WATCH=1 npm run explorer         # print the chain, then follow new blocks live
 *
 * For every block it shows the hash, the parent hash, whether the parent hash
 * matches the previous block's hash (the "chain" link), a recomputed hash of the
 * header (proof the hash really is keccak256 of the block contents), and every
 * transaction decoded into the SupplyChain function / events it triggered.
 */
import { ethers, artifacts } from "hardhat";
import fs from "fs";
import path from "path";

const C = {
  reset: "\x1b[0m", dim: "\x1b[2m", bold: "\x1b[1m",
  red: "\x1b[31m", green: "\x1b[32m", yellow: "\x1b[33m", blue: "\x1b[34m", magenta: "\x1b[35m", cyan: "\x1b[36m", gray: "\x1b[90m",
};
const paint = (color: string, s: string) => `${color}${s}${C.reset}`;
const short = (h: string, n = 10) => (h.length > 2 * n + 2 ? `${h.slice(0, n + 2)}…${h.slice(-n)}` : h);

// Known accounts from the seed script, so addresses read as roles.
const NAMES: Record<string, string> = {
  "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266": "Admin",
  "0x70997970c51812dc3a010c7d01b50e0d17dc79c8": "Manufacturer",
  "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc": "Distributor",
  "0x90f79bf6eb2c4f870365e785982e1f101e93b906": "Retailer",
};
const who = (a?: string | null) => (a ? `${NAMES[a.toLowerCase()] ?? "Account"} ${paint(C.gray, short(a, 4))}` : "—");

const ROLE_NAMES: Record<string, string> = {
  [ethers.keccak256(ethers.toUtf8Bytes("MANUFACTURER_ROLE"))]: "MANUFACTURER_ROLE",
  [ethers.keccak256(ethers.toUtf8Bytes("DISTRIBUTOR_ROLE"))]: "DISTRIBUTOR_ROLE",
  [ethers.keccak256(ethers.toUtf8Bytes("RETAILER_ROLE"))]: "RETAILER_ROLE",
  [ethers.ZeroHash]: "DEFAULT_ADMIN_ROLE",
};
const STATUS = ["Manufactured", "WithDistributor", "WithRetailer", "Sold"];

/** Ethereum header fields in the order they are RLP-encoded for the block hash. */
const HEADER_FIELDS = [
  "parentHash", "sha3Uncles", "miner", "stateRoot", "transactionsRoot", "receiptsRoot", "logsBloom",
  "difficulty", "number", "gasLimit", "gasUsed", "timestamp", "extraData", "mixHash", "nonce",
  "baseFeePerGas", "withdrawalsRoot", "blobGasUsed", "excessBlobGas", "parentBeaconBlockRoot", "requestsHash",
];
const QUANTITIES = new Set(["difficulty", "number", "gasLimit", "gasUsed", "timestamp", "baseFeePerGas", "blobGasUsed", "excessBlobGas"]);

/** Recompute keccak256(RLP(header)) from the raw JSON-RPC block. */
function recomputeHash(raw: Record<string, string>): string {
  const items: string[] = [];
  for (const f of HEADER_FIELDS) {
    if (raw[f] === undefined || raw[f] === null) continue;
    items.push(QUANTITIES.has(f) ? ethers.toBeHex(BigInt(raw[f])).replace(/^0x0*$/, "0x") : raw[f]);
  }
  // A quantity of zero is encoded as the empty byte string.
  const fixed = items.map((v) => (v === "0x00" ? "0x" : v));
  return ethers.keccak256(ethers.encodeRlp(fixed));
}

function loadDeployment(): string | null {
  const p = path.resolve(__dirname, "../../frontend/src/contracts/SupplyChain.json");
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")).address : null;
}

function fmtArgs(fragmentName: string, args: ethers.Result): string {
  const parts = Array.from(args).map((a) => {
    if (typeof a === "string" && ROLE_NAMES[a]) return ROLE_NAMES[a];
    if (typeof a === "string" && a.startsWith("data:")) return '"<metadata data-URI>"';
    if (typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a)) return NAMES[a.toLowerCase()] ?? short(a, 4);
    if (typeof a === "string" && /^0x[0-9a-fA-F]{64}$/.test(a)) return short(a, 6);
    if (typeof a === "string") return JSON.stringify(a);
    return String(a);
  });
  return `${fragmentName}(${parts.join(", ")})`;
}

/** Labels the block by what its transactions did. */
function blockType(n: number, labels: string[]): string {
  if (n === 0) return paint(C.magenta, "GENESIS");
  if (labels.length === 0) return paint(C.gray, "EMPTY");
  return labels.join(" + ");
}

async function main() {
  const iface = new ethers.Interface((await artifacts.readArtifact("SupplyChain")).abi);
  const contract = loadDeployment()?.toLowerCase();
  const provider = ethers.provider;
  const latest = await provider.getBlockNumber();
  const last = process.env.LAST ? Number(process.env.LAST) : latest + 1;
  const from = Math.max(0, latest - last + 1);

  console.log(paint(C.bold, `\nShipart local chain · chainId ${(await provider.getNetwork()).chainId} · ${latest + 1} blocks`));
  console.log(paint(C.gray, `SupplyChain contract: ${contract ?? "not deployed yet"}\n`));

  let prevHash: string | null = from > 0 ? (await provider.getBlock(from - 1))!.hash : null;
  let links = 0, broken = 0;

  const printBlock = async (n: number) => {
    const raw = (await provider.send("eth_getBlockByNumber", [ethers.toQuantity(n), false])) as Record<string, string> & { transactions: string[] };
    const block = (await provider.getBlock(n, true))!;
    const linkOk = prevHash === null ? null : raw.parentHash === prevHash;
    const recomputed = recomputeHash(raw);
    const hashOk = recomputed === raw.hash;

    const txLines: string[] = [];
    const labels: string[] = [];
    for (const tx of block.prefetchedTransactions) {
      const receipt = (await provider.getTransactionReceipt(tx.hash))!;
      const ok = receipt.status === 1;
      let label = "Transfer ETH";
      let call = "";
      if (!tx.to) {
        label = paint(C.cyan, "DEPLOY");
        call = `created contract ${receipt.contractAddress}`;
      } else if (contract && tx.to.toLowerCase() === contract) {
        const parsed = iface.parseTransaction({ data: tx.data, value: tx.value });
        label = paint(C.yellow, parsed?.name ?? "contract call");
        call = parsed ? fmtArgs(parsed.name, parsed.args) : tx.data.slice(0, 10);
      }
      labels.push(label);
      txLines.push(`│   ${ok ? paint(C.green, "✔") : paint(C.red, "✘ reverted")} tx ${paint(C.gray, short(tx.hash, 6))}  from ${who(tx.from)}`);
      if (call) txLines.push(`│       ${call}`);
      for (const log of receipt.logs) {
        try {
          const ev = iface.parseLog(log);
          if (!ev) continue;
          const detail =
            ev.name === "CustodyTransferred" ? ` → ${STATUS[Number(ev.args.status)]}` :
            ev.name === "ProductRegistered" ? ` product #${ev.args.id}` :
            ev.name === "ProductSold" ? ` product #${ev.args.id}` : "";
          txLines.push(`│       ${paint(C.blue, "event")} ${ev.name}${detail}`);
        } catch {
          /* log from another contract */
        }
      }
      txLines.push(`│       gas used ${receipt.gasUsed}`);
    }

    const link =
      linkOk === null ? paint(C.gray, n === 0 ? "(genesis has no parent)" : "(previous block not shown)") :
      linkOk ? paint(C.green, `✔ matches hash of block #${n - 1}`) : paint(C.red, `✘ DOES NOT match block #${n - 1}`);
    if (linkOk) links++;
    if (linkOk === false) broken++;

    const bar = "─".repeat(64);
    console.log(`┌─ ${paint(C.bold, `Block #${n}`)}  ${blockType(n, labels)} ${bar.slice(0, 40)}`);
    console.log(`│ hash        ${raw.hash}`);
    console.log(`│ parentHash  ${raw.parentHash}`);
    console.log(`│             ${link}`);
    console.log(`│ recomputed  ${hashOk ? paint(C.green, "✔ keccak256(header) = hash") : paint(C.yellow, "≠ (header format differs on this hardfork)")}`);
    console.log(`│ time        ${new Date(Number(raw.timestamp) * 1000).toLocaleString()}   txs ${raw.transactions.length}   gasUsed ${BigInt(raw.gasUsed)}`);
    console.log(`│ stateRoot   ${paint(C.gray, short(raw.stateRoot, 12))}`);
    if (txLines.length) {
      console.log("│ transactions:");
      txLines.forEach((l) => console.log(l));
    }
    console.log(`└${bar}`);
    prevHash = raw.hash;
  };

  for (let n = from; n <= latest; n++) {
    await printBlock(n);
    if (n < latest) console.log(`        ${paint(C.gray, "│  parentHash points back ↑")}\n        ${paint(C.gray, "▼")}`);
  }
  console.log(
    `\n${paint(C.bold, "Chain check:")} ${links} links verified` +
      (broken ? paint(C.red, `, ${broken} BROKEN`) : paint(C.green, ", 0 broken — every block points to the one before it")),
  );

  if (process.env.WATCH === "1") {
    console.log(paint(C.gray, "\nWatching for new blocks… (Ctrl+C to stop). Use the web app to create transactions.\n"));
    let next = latest + 1;
    for (;;) {
      const head = await provider.getBlockNumber();
      while (next <= head) {
        console.log(`        ${paint(C.gray, "▼")}`);
        await printBlock(next++);
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
