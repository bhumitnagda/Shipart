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

  // Placeholder CIDs; real ones come from Pinata uploads in the app.
  const demo = [
    { cid: "bafkreidemoproductoneplaceholdercid000000000000000000000001", secret: "DEMO-SECRET-0001", stage: 0 },
    { cid: "bafkreidemoproducttwoplaceholdercid000000000000000000000002", secret: "DEMO-SECRET-0002", stage: 2 },
    { cid: "bafkreidemoproductthreeplaceholdercid0000000000000000000003", secret: "DEMO-SECRET-0003", stage: 3 },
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
