/**
 * Test the DustDonateAggregator on Polygon Amoy testnet
 *
 * Creates a test ERC20 token, mints 50 tokens to deployer,
 * then does a full approve → donate → sweep cycle.
 *
 * Usage:
 *   source .env && npx hardhat run test_testnet.js --network polygonAmoy
 */

const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const deployerAddr = deployer.address;
  console.log(`\n🧑 Deployer: ${deployerAddr}`);
  console.log(`   Balance: ${hre.ethers.formatEther(await hre.ethers.provider.getBalance(deployerAddr))} MATIC\n`);

  const AGGREGATOR = "0xBdaf11C2476D0f086cC199c87586253884fed7aa";

  // ── 1. Deploy a test ERC20 token ──────────────────────────
  console.log("📄 Deploying test ERC20 token...");
  const TestToken = await hre.ethers.getContractFactory("TestERC20");
  const token = await TestToken.deploy("Dust Test Token", "DUST", 18, hre.ethers.parseUnits("1000", 18));
  await token.waitForDeployment();
  const tokenAddr = await token.getAddress();
  console.log(`   ✅ Test token deployed: ${tokenAddr}`);
  console.log(`   🔗 https://amoy.polygonscan.com/address/${tokenAddr}`);

  // ── 2. Mint tokens to deployer ────────────────────────────
  console.log("\n💰 Minting 50 tokens to deployer...");
  const mintTx = await token.mint(deployerAddr, hre.ethers.parseUnits("50", 18));
  await mintTx.wait();
  console.log(`   ✅ Balance: ${hre.ethers.formatUnits(await token.balanceOf(deployerAddr), 18)} DUST`);

  // ── 3. Approve the aggregator ─────────────────────────────
  console.log("\n✅ Approving aggregator to spend 50 DUST...");
  const approveTx = await token.approve(AGGREGATOR, hre.ethers.parseUnits("50", 18));
  await approveTx.wait();
  console.log(`   ✅ Approval TX: https://amoy.polygonscan.com/tx/${approveTx.hash}`);

  // ── 4. Check pre-donate state ─────────────────────────────
  const aggregator = await hre.ethers.getContractAt("DustDonateAggregator", AGGREGATOR);
  const poolBefore = await aggregator.poolBalances(tokenAddr);
  console.log(`\n📊 Pre-donate pool balance: ${hre.ethers.formatUnits(poolBefore, 18)} DUST`);

  const sweepThreshold = await aggregator.sweepThreshold();
  console.log(`   Sweep threshold: ${hre.ethers.formatUnits(sweepThreshold, 6)} USDC`);
  console.log(`   (DUST is 18-decimals, sweep threshold is 6-decimal USDC — won't trigger sweep)`);

  // ── 5. Set sweep threshold to 1 (testing purposes) ────────
  console.log("\n⚙️ Setting sweep threshold to 1 wei (for test)...");
  const setThresholdTx = await aggregator.setSweepThreshold(1);
  await setThresholdTx.wait();
  console.log(`   ✅ Threshold set: https://amoy.polygonscan.com/tx/${setThresholdTx.hash}`);

  // ── 6. Donate 50 tokens ───────────────────────────────────
  console.log("\n🎁 Donating 50 DUST to the aggregator...");
  const donateTx = await aggregator.donate(tokenAddr, hre.ethers.parseUnits("50", 18));
  await donateTx.wait();
  console.log(`   ✅ Donate TX: https://amoy.polygonscan.com/tx/${donateTx.hash}`);

  // ── 7. Check post-donate state ────────────────────────────
  const poolAfter = await aggregator.poolBalances(tokenAddr);
  console.log(`\n📊 Post-donate pool balance: ${hre.ethers.formatUnits(poolAfter, 18)} DUST`);
  console.log(`   (Should be ~49.75 DUST after 0.5% fee)`);

  const userDonation = await aggregator.getUserDonation(deployerAddr, tokenAddr);
  console.log(`   Your donation total: ${hre.ethers.formatUnits(userDonation, 18)} DUST`);

  const isSweepable = await aggregator.isSweepable(tokenAddr);
  console.log(`   Is sweepable? ${isSweepable}`);

  const charity = await aggregator.charity();
  console.log(`   Charity address: ${charity}`);

  // ── 8. Check charity balance before sweep ─────────────────
  const charityBefore = await token.balanceOf(charity);
  console.log(`\n🙏 Charity balance before sweep: ${hre.ethers.formatUnits(charityBefore, 18)} DUST`);

  // ── 9. Sweep ──────────────────────────────────────────────
  console.log("\n🧹 Sweeping to charity...");
  const sweepTx = await aggregator.sweep(tokenAddr);
  await sweepTx.wait();
  console.log(`   ✅ Sweep TX: https://amoy.polygonscan.com/tx/${sweepTx.hash}`);

  // ── 10. Verify ────────────────────────────────────────────
  const charityAfter = await token.balanceOf(charity);
  const poolFinal = await aggregator.poolBalances(tokenAddr);
  console.log(`\n✅ FINAL STATE`);
  console.log(`   Pool balance: ${hre.ethers.formatUnits(poolFinal, 18)} DUST`);
  console.log(`   Charity balance: ${hre.ethers.formatUnits(charityAfter, 18)} DUST`);
  console.log(`   Charity received: ${hre.ethers.formatUnits(charityAfter - charityBefore, 18)} DUST`);

  if (poolFinal === 0n && charityAfter > charityBefore) {
    console.log("\n🎉 TEST PASSED: Pool swept successfully to charity!");
  } else {
    console.log("\n❌ TEST FAILED: Pool not swept or charity didn't receive funds");
  }
}

main().catch((error) => {
  console.error("❌ Error:", error.message);
  process.exitCode = 1;
});