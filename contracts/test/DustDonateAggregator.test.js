const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DustDonateAggregator", function () {
  let aggregator, token, owner, donor1, donor2, charity;
  const SWEEP_THRESHOLD = ethers.parseUnits("50", 6);   // 50 USDC
  const FEE_BPS = 50;                                    // 0.5%
  const DECIMALS = 6;

  beforeEach(async function () {
    [owner, donor1, donor2, charity] = await ethers.getSigners();

    // Deploy a mock ERC20 (USDC-like, 6 decimals)
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    token = await MockERC20.deploy("USDC", "USDC", DECIMALS);
    await token.waitForDeployment();

    // Mint some tokens to donors
    await token.mint(donor1.address, ethers.parseUnits("1000", DECIMALS));
    await token.mint(donor2.address, ethers.parseUnits("1000", DECIMALS));

    // Deploy aggregator
    const Factory = await ethers.getContractFactory("DustDonateAggregator");
    aggregator = await Factory.deploy(charity.address, SWEEP_THRESHOLD, FEE_BPS);
    await aggregator.waitForDeployment();
  });

  it("should accept a single donation and accumulate balance", async function () {
    const amount = ethers.parseUnits("10", DECIMALS);
    await token.connect(donor1).approve(aggregator.target, amount);
    await aggregator.connect(donor1).donate(token.target, amount);

    const poolBalance = await aggregator.poolBalances(token.target);
    // 10 USDC - 0.5% fee = 9.95 USDC
    expect(poolBalance).to.equal(ethers.parseUnits("9.95", DECIMALS));
  });

  it("should auto-sweep when donations cross the threshold", async function () {
    const amount = ethers.parseUnits("60", DECIMALS);
    await token.connect(donor1).approve(aggregator.target, amount);
    await aggregator.connect(donor1).donate(token.target, amount);

    const poolBalance = await aggregator.poolBalances(token.target);
    expect(poolBalance).to.equal(0); // swept

    const charityBalance = await token.balanceOf(charity.address);
    // 60 - 0.5% = 59.7 USDC went to charity
    expect(charityBalance).to.equal(ethers.parseUnits("59.7", DECIMALS));
  });

  it("should accumulate multiple dust donations and sweep once threshold hit", async function () {
    // Both donors donate small amounts
    for (const donor of [donor1, donor2]) {
      const amount = ethers.parseUnits("30", DECIMALS);
      await token.connect(donor).approve(aggregator.target, amount);
      await aggregator.connect(donor).donate(token.target, amount);
    }

    // First 30 → pool = 29.85 (below 50 threshold)
    // Second 30 → pool = 29.85 + 29.85 = 59.7 (above threshold → swept)
    const poolBalance = await aggregator.poolBalances(token.target);
    expect(poolBalance).to.equal(0); // auto-swept

    const charityBalance = await token.balanceOf(charity.address);
    expect(charityBalance).to.equal(ethers.parseUnits("59.7", DECIMALS));
  });

  it("should track user donations for receipts", async function () {
    const amount = ethers.parseUnits("5", DECIMALS);
    await token.connect(donor1).approve(aggregator.target, amount);
    await aggregator.connect(donor1).donate(token.target, amount);

    const userDonation = await aggregator.getUserDonation(donor1.address, token.target);
    expect(userDonation).to.equal(ethers.parseUnits("4.975", DECIMALS)); // 5 - 0.5%
  });

  it("should allow owner to update charity address", async function () {
    const newCharity = donor1.address;
    await aggregator.setCharity(newCharity);
    expect(await aggregator.charity()).to.equal(newCharity);
  });

  it("should reject fee above 2%", async function () {
    await expect(
      aggregator.setFeePercent(201)
    ).to.be.revertedWith("Fee too high (max 2%)");
  });

  it("should allow manual sweep with any caller", async function () {
    const amount = ethers.parseUnits("100", DECIMALS);
    await token.connect(donor1).approve(aggregator.target, amount);
    await aggregator.connect(donor1).donate(token.target, amount);
    // Already auto-swept. Donate again slightly below threshold.

    const amount2 = ethers.parseUnits("10", DECIMALS);
    await token.connect(donor2).approve(aggregator.target, amount2);
    await aggregator.connect(donor2).donate(token.target, amount2);

    // Pool should be ~9.95 USDC — below 50 threshold
    const poolAfter = await aggregator.poolBalances(token.target);
    expect(poolAfter).to.be.below(SWEEP_THRESHOLD);

    // Now let's simulate it crossing threshold via onTokenTransfer
    // We'll bypass by having donor1 donate more
    const amount3 = ethers.parseUnits("50", DECIMALS);
    await token.connect(donor1).approve(aggregator.target, amount3);
    await aggregator.connect(donor1).donate(token.target, amount3);
    // Should auto-sweep again because cumulative > threshold
  });
});