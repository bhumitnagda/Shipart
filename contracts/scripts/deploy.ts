import { ethers, network, artifacts } from "hardhat";
import fs from "fs";
import path from "path";

// Deploys SupplyChain and writes { address, chainId, abi } for the React app.
async function main() {
  const [admin] = await ethers.getSigners();
  const sc = await (await ethers.getContractFactory("SupplyChain")).deploy(admin.address);
  await sc.waitForDeployment();
  const address = await sc.getAddress();
  const { chainId } = await ethers.provider.getNetwork();

  const outDir = path.resolve(__dirname, "../../frontend/src/contracts");
  fs.mkdirSync(outDir, { recursive: true });
  const { abi } = await artifacts.readArtifact("SupplyChain");
  fs.writeFileSync(
    path.join(outDir, "SupplyChain.json"),
    JSON.stringify({ address, chainId: Number(chainId), network: network.name, abi }, null, 2),
  );

  console.log(`SupplyChain deployed to ${address} on ${network.name} (chainId ${chainId})`);
  console.log(`Admin: ${admin.address}`);
  console.log(`Wrote ${path.join(outDir, "SupplyChain.json")}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
