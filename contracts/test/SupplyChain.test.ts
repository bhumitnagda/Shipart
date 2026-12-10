import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";

const SECRET = "SCRATCH-7F3A-91C2";
const CID = "bafkreigh2akiscaildcexamplecid";
const hashSecret = (s: string) => ethers.keccak256(ethers.toUtf8Bytes(s));

enum Status {
  Manufactured,
  WithDistributor,
  WithRetailer,
  Sold,
}

describe("SupplyChain", () => {
  async function deploy() {
    const [admin, manufacturer, distributor, retailer, stranger] = await ethers.getSigners();
    const sc = await (await ethers.getContractFactory("SupplyChain")).deploy(admin.address);
    await sc.grantRole(await sc.MANUFACTURER_ROLE(), manufacturer.address);
    await sc.grantRole(await sc.DISTRIBUTOR_ROLE(), distributor.address);
    await sc.grantRole(await sc.RETAILER_ROLE(), retailer.address);
    return { sc, admin, manufacturer, distributor, retailer, stranger };
  }

  async function deployWithProduct() {
    const ctx = await deploy();
    await ctx.sc.connect(ctx.manufacturer).registerProduct(CID, hashSecret(SECRET));
    return ctx;
  }

  async function deployAtRetailer() {
    const ctx = await deployWithProduct();
    await ctx.sc.connect(ctx.manufacturer).transferCustody(1, ctx.distributor.address, "Mumbai warehouse");
    await ctx.sc.connect(ctx.distributor).transferCustody(1, ctx.retailer.address, "Pune store");
    return ctx;
  }

  describe("registration", () => {
    it("lets a manufacturer register and emits an event", async () => {
      const { sc, manufacturer } = await loadFixture(deploy);
      await expect(sc.connect(manufacturer).registerProduct(CID, hashSecret(SECRET)))
        .to.emit(sc, "ProductRegistered")
        .withArgs(1, manufacturer.address, CID);
      const p = await sc.getProduct(1);
      expect(p.currentOwner).to.equal(manufacturer.address);
      expect(p.status).to.equal(Status.Manufactured);
      expect(p.metadataCID).to.equal(CID);
      expect(await sc.productCount()).to.equal(1);
    });

    it("rejects non-manufacturers", async () => {
      const { sc, distributor } = await loadFixture(deploy);
      await expect(sc.connect(distributor).registerProduct(CID, hashSecret(SECRET)))
        .to.be.revertedWithCustomError(sc, "AccessControlUnauthorizedAccount");
    });

    it("rejects an empty CID", async () => {
      const { sc, manufacturer } = await loadFixture(deploy);
      await expect(sc.connect(manufacturer).registerProduct("", hashSecret(SECRET)))
        .to.be.revertedWithCustomError(sc, "EmptyCID");
    });
  });

  describe("custody transfer", () => {
    it("follows Manufacturer -> Distributor -> Retailer and records history", async () => {
      const { sc, manufacturer, distributor, retailer } = await loadFixture(deployAtRetailer);
      const p = await sc.getProduct(1);
      expect(p.currentOwner).to.equal(retailer.address);
      expect(p.status).to.equal(Status.WithRetailer);
      const h = await sc.getHistory(1);
      expect(h.map((c) => c.actor)).to.deep.equal([manufacturer.address, distributor.address, retailer.address]);
      expect(h[1].note).to.equal("Mumbai warehouse");
    });

    it("blocks skipping the distributor", async () => {
      const { sc, manufacturer, retailer } = await loadFixture(deployWithProduct);
      await expect(sc.connect(manufacturer).transferCustody(1, retailer.address, ""))
        .to.be.revertedWithCustomError(sc, "InvalidNextRole");
    });

    it("blocks non-owners", async () => {
      const { sc, distributor, stranger } = await loadFixture(deployWithProduct);
      await expect(sc.connect(stranger).transferCustody(1, distributor.address, ""))
        .to.be.revertedWithCustomError(sc, "NotOwner");
    });

    it("blocks transfers once at the retailer", async () => {
      const { sc, retailer, distributor } = await loadFixture(deployAtRetailer);
      await expect(sc.connect(retailer).transferCustody(1, distributor.address, ""))
        .to.be.revertedWithCustomError(sc, "InvalidStatus");
    });

    it("reverts for unknown products", async () => {
      const { sc, manufacturer, distributor } = await loadFixture(deploy);
      await expect(sc.connect(manufacturer).transferCustody(99, distributor.address, ""))
        .to.be.revertedWithCustomError(sc, "ProductNotFound");
    });
  });

  describe("sale and anti-counterfeit", () => {
    it("sells with the correct secret", async () => {
      const { sc, retailer } = await loadFixture(deployAtRetailer);
      await expect(sc.connect(retailer).sellProduct(1, SECRET)).to.emit(sc, "ProductSold");
      const v = await sc.verify(1);
      expect(v.found).to.equal(true);
      expect(v.sold).to.equal(true);
      expect(v.status).to.equal(Status.Sold);
      expect((await sc.getHistory(1)).length).to.equal(4);
    });

    it("rejects a wrong secret", async () => {
      const { sc, retailer } = await loadFixture(deployAtRetailer);
      await expect(sc.connect(retailer).sellProduct(1, "guess")).to.be.revertedWithCustomError(sc, "BadSecret");
    });

    it("rejects selling twice", async () => {
      const { sc, retailer } = await loadFixture(deployAtRetailer);
      await sc.connect(retailer).sellProduct(1, SECRET);
      await expect(sc.connect(retailer).sellProduct(1, SECRET)).to.be.revertedWithCustomError(sc, "AlreadySold");
    });

    it("rejects selling before it reaches the retailer", async () => {
      const { sc, manufacturer, retailer } = await loadFixture(deployWithProduct);
      await expect(sc.connect(retailer).sellProduct(1, SECRET)).to.be.revertedWithCustomError(sc, "NotOwner");
      await sc.grantRole(await sc.RETAILER_ROLE(), manufacturer.address);
      await expect(sc.connect(manufacturer).sellProduct(1, SECRET)).to.be.revertedWithCustomError(sc, "InvalidStatus");
    });

    it("verify() reports unknown ids without reverting", async () => {
      const { sc } = await loadFixture(deploy);
      const v = await sc.verify(42);
      expect(v.found).to.equal(false);
    });

    it("checkSecret() matches only the right secret", async () => {
      const { sc } = await loadFixture(deployWithProduct);
      expect(await sc.checkSecret(1, SECRET)).to.equal(true);
      expect(await sc.checkSecret(1, "nope")).to.equal(false);
    });
  });
});
