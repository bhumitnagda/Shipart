import { ethers } from "hardhat";
import fs from "fs";
import path from "path";

// Grants roles to Hardhat accounts #1-#3 and creates demo products in different states.
// Run after deploy.ts against the same network.
async function main() {
  const deployment = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../../frontend/src/contracts/SupplyChain.json"), "utf8"),
  );
  const [admin, manufacturer, distributor, retailer] = await ethers.getSigners();
  const sc = await ethers.getContractAt("SupplyChain", deployment.address, admin);

  await (await sc.grantRole(await sc.MANUFACTURER_ROLE(), manufacturer.address)).wait();
  await (await sc.grantRole(await sc.DISTRIBUTOR_ROLE(), distributor.address)).wait();
  await (await sc.grantRole(await sc.RETAILER_ROLE(), retailer.address)).wait();

  // Demo metadata is stored as on-chain data URIs (the app's offline mode), so the
  // seeded products display without a Pinata account. Real products use IPFS CIDs.
  const dataUri = (meta: object) =>
    "data:application/json;base64," + Buffer.from(JSON.stringify(meta)).toString("base64");
  const demo = [
    {
      cid: dataUri({ name: "Organic Basmati Rice 5kg", batch: "BR-2026-0412", mfgDate: "2026-11-02", description: "Aged long-grain rice." }),
      secret: "DEMO-SECRET-0001",
      stage: 0,
    },
    {
      cid: dataUri({ name: "Ayurvedic Herbal Tea 250g", batch: "HT-2026-0077", mfgDate: "2026-10-18", description: "Tulsi and ginger blend." }),
      secret: "DEMO-SECRET-0002",
      stage: 2,
    },
    {
      cid: dataUri({ name: "Leather Wallet – Tan", batch: "LW-2026-0150", mfgDate: "2026-09-30", description: "Handmade full-grain leather." }),
      secret: "DEMO-SECRET-0003",
      stage: 3,
    },
  ];
  const m = sc.connect(manufacturer);
  const d = sc.connect(distributor);
  const r = sc.connect(retailer);

  for (const item of demo) {
    await (await m.registerProduct(item.cid, ethers.keccak256(ethers.toUtf8Bytes(item.secret)))).wait();
    const id = await sc.productCount();
    if (item.stage >= 1) await (await m.transferCustody(id, distributor.address, "Central warehouse")).wait();
    if (item.stage >= 2) await (await d.transferCustody(id, retailer.address, "City store")).wait();
    if (item.stage >= 3) await (await r.sellProduct(id, item.secret)).wait();
    console.log(`Product #${id} seeded at stage ${item.stage} (secret ${item.secret})`);
  }

  console.log("\nRoles:");
  console.log(`  Admin        ${admin.address}`);
  console.log(`  Manufacturer ${manufacturer.address}`);
  console.log(`  Distributor  ${distributor.address}`);
  console.log(`  Retailer     ${retailer.address}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
