# Shipart

Decentralized supply chain provenance and anti-counterfeit verification.

Products move **Manufacturer → Distributor → Retailer → Sold** on an Ethereum smart contract.
Heavy metadata (image, batch, certificate PDF) lives on IPFS via Pinata; only the CID is stored on-chain.
Each item carries a one-time scratch-off secret: only its hash is stored at registration, and the
Retailer must reveal the secret to mark the item **Sold**. After that, any scan of a copied QR code
shows the item as already sold.

## Repository layout

| Folder       | Contents                                                        |
|--------------|-----------------------------------------------------------------|
| `contracts/` | Hardhat project: `SupplyChain.sol`, tests, deploy & seed scripts |
| `frontend/`  | React app (in progress); `src/contracts/` holds the ABI + address written by the deploy script |

## Running the contracts locally

```bash
cd contracts
npm install
npm test             # 14 unit tests
npm run node         # terminal 1: local chain on :8545 (chainId 31337)
npm run deploy       # terminal 2: deploys and writes frontend/src/contracts/SupplyChain.json
npm run seed         # grants roles to accounts #1-#3 and creates 3 demo products
```

If the Solidity compiler download is blocked on your network, prefix any command with
`USE_SOLCJS=1` to compile with the bundled `solc` npm package instead.

### Demo accounts (Hardhat defaults)

| Role         | Account | Address                                      |
|--------------|---------|----------------------------------------------|
| Admin        | #0      | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` |
| Manufacturer | #1      | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` |
| Distributor  | #2      | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` |
| Retailer     | #3      | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` |

Import their private keys (printed by `npm run node`) into MetaMask, and add the network
`http://127.0.0.1:8545`, chain ID `31337`. After restarting the node, clear MetaMask's activity
data (Settings → Advanced) so nonces reset.

## Known limitations

- On a public chain the scratch-off secret is visible in the mempool when the Retailer submits it,
  so it could be front-run; a commit-reveal scheme would fix this.
- The deployer is a single admin who grants all roles.
- The chain records whatever humans enter; it cannot prove the physical item matches the data.
