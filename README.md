# Shipart

Decentralized supply chain provenance and anti-counterfeit verification.

Products move **Manufacturer → Distributor → Retailer → Sold** on an Ethereum smart contract.
Heavy metadata (image, batch, certificate PDF) lives on IPFS via Pinata; only the CID is stored on-chain.
Each item carries a one-time scratch-off secret: only its hash is stored at registration, and the
Retailer must reveal the secret to mark the item **Sold**. After that, any scan of a copied QR code
shows the item as already sold.

## Repository layout

| Folder       | Contents                                                                 |
|--------------|--------------------------------------------------------------------------|
| `contracts/` | Hardhat project: `SupplyChain.sol`, tests, deploy & seed scripts         |
| `frontend/`  | React + Vite app; `src/contracts/` holds the ABI + address written by the deploy script |

## Quick start (three terminals)

```bash
# Terminal 1: local blockchain on :8545 (chainId 31337)
cd contracts
npm install
npm run node
```

```bash
# Terminal 2: deploy, then seed roles and 3 demo products
cd contracts
npm run deploy
npm run seed
```

```bash
# Terminal 3: web app on http://localhost:5173
cd frontend
npm install
npm run dev
```

Run the contract tests with `cd contracts && npm test` (14 tests).

### Watching the blockchain in the terminal

```bash
cd contracts
npm run explorer             # every block: hash, parentHash link check, decoded transactions
LAST=5 npm run explorer      # only the last 5 blocks
WATCH=1 npm run explorer     # keep running and print each new block as you use the app
```

For each block the explorer checks that `parentHash` equals the previous block's hash, recomputes
`keccak256(RLP(header))` to prove the hash covers the block's contents, and decodes the
SupplyChain function call and events (e.g. `transferCustody(3, Retailer, "City store")`).
If the Solidity compiler download is blocked on your network, prefix the contract commands with
`USE_SOLCJS=1` to compile with the bundled `solc` npm package instead.

### Demo accounts (Hardhat defaults)

| Role         | Account | Address                                      |
|--------------|---------|----------------------------------------------|
| Admin        | #0      | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` |
| Manufacturer | #1      | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` |
| Distributor  | #2      | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` |
| Retailer     | #3      | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` |

Import their private keys (printed by `npm run node`) into MetaMask. The app asks MetaMask to add
the `Hardhat Local` network (`http://127.0.0.1:8545`, chain ID `31337`) on first connect.
After restarting the node, clear MetaMask's activity data (Settings → Advanced) so nonces reset.

Seeded products: **#1** at the manufacturer, **#2** at the retailer (scratch-off code
`DEMO-SECRET-0002`), **#3** already sold.

## Using the app

| Page            | Who          | What it does                                                         |
|-----------------|--------------|----------------------------------------------------------------------|
| `/scan`         | Anyone       | Scans the QR with the camera (or a photo) and opens the verify page  |
| `/verify?id=N`  | Anyone       | Genuine / already sold / counterfeit verdict, product details, journey timeline, scratch-off check |
| `/admin`        | Admin        | Grants and revokes the three roles                                   |
| `/manufacturer` | Manufacturer | Uploads details to IPFS, registers the product, prints the QR label with its scratch-off code, ships to a distributor |
| `/distributor`  | Distributor  | Forwards products to a retailer                                      |
| `/retailer`     | Retailer     | Enters the scratch-off code at checkout to mark the item sold        |

Customers never need a wallet: the verify page reads the chain through the app's `/rpc` proxy.

### Pinata (IPFS)

Copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_PINATA_JWT` to a Pinata
JWT with pinning scopes only. Without it the app runs in **offline demo mode**: the metadata JSON
is stored on-chain as a data URI and image/PDF uploads are disabled.

### Scanning from a phone

Phone browsers only allow the camera on HTTPS pages, so start the app with a self-signed certificate:

```bash
cd frontend
HTTPS=1 npm run dev
```

1. Set `VITE_PUBLIC_URL=https://<laptop-LAN-IP>:5173` in `.env.local` so printed QR codes point at your laptop.
2. Put the phone on the same Wi-Fi and open that URL once to accept the certificate warning.
3. Scan a label with the phone's normal camera app or the `/scan` page.

Blockchain calls go through the dev server's `/rpc` proxy, so the phone never contacts port 8545 directly.

## Known limitations

- On a public chain the scratch-off secret is visible in the mempool when the Retailer submits it,
  so it could be front-run; a commit-reveal scheme would fix this.
- A Pinata JWT in a frontend env file can be read by anyone who opens the app; a small upload
  backend would keep it private.
- The deployer is a single admin who grants all roles.
- The chain records whatever humans enter; it cannot prove the physical item matches the data.
