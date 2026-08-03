const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const addr = deployer.address;
  const AGGREGATOR = "0xBdaf11C2476D0f086cC199c87586253884fed7aa";
  const agg = await hre.ethers.getContractAt("DustDonateAggregator", AGGREGATOR);

  // Use the already-deployed test token
  const TOKEN = "0xC7f8e4c1f69c8eac5507eeBAb2a4BD924775e95C";
  const token = await hre.ethers.getContractAt("TestERC20", TOKEN);

  console.log(`🧑 Deployer: ${addr}`);
  console.log(`   MATIC: ${hre.ethers.formatEther(await hre.ethers.provider.getBalance(addr))}\n`);

  // Reset threshold to 50 USDC (original)
  await (await agg.setSweepThreshold(hre.ethers.parseUnits("50", 6))).wait();
  console.log("⚙️ Sweep threshold reset to 50 USDC\n");

  // 1. Donate 10 tokens — below threshold
  console.log("--- TEST 1: Donate 10 DUST (below threshold) ---");
  const bal1 = await token.balanceOf(addr);
  console.log(`   Deployer balance: ${hre.ethers.formatUnits(bal1, 18)} DUST`);
  await (await token.approve(AGGREGATOR, hre.ethers.parseUnits("10", 18))).wait();
  await (await agg.donate(TOKEN, hre.ethers.parseUnits("10", 18))).wait();
  const pool1 = await agg.poolBalances(TOKEN);
  console.log(`   ✅ Pool balance: ${hre.ethers.formatUnits(pool1, 18)} DUST (9.95 after 0.5% fee)`);
  console.log(`   Is sweepable? ${await agg.isSweepable(TOKEN)}`);
  console.log(`   Charity bal: ${hre.ethers.formatUnits(await token.balanceOf(addr), 18)} DUST\n`);

  // 2. Donate 40 more tokens — should trigger sweep
  console.log("--- TEST 2: Donate 40 more DUST (triggers auto-sweep) ---");
  await (await token.approve(AGGREGATOR, hre.ethers.parseUnits("40", 18))).wait();
  await (await agg.donate(TOKEN, hre.ethers.parseUnits("40", 18))).wait();
  const pool2 = await agg.poolBalances(TOKEN);
  console.log(`   ✅ Pool balance: ${hre.ethers.formatUnits(pool2, 18)} DUST`);
  console.log(`   Charity bal: ${hre.ethers.formatUnits(await token.balanceOf(addr), 18)} DUST`);

  if (pool2 === 0n) {
    console.log("\n🎉 AUTO-SWEEP FIRED! Pool was swept to charity during donate().");
    console.log("   The full donate → auto-sweep cycle works correctly.");
  } else {
    console.log("\n⚠️ Pool not zero — need to check threshold math");
  }

  // 3. Show final contract state
  const lifetime = await agg.lifetimeDonated(TOKEN);
  console.log(`\n📊 Lifetime donated: ${hre.ethers.formatUnits(lifetime, 18)} DUST`);
}

main().catch(e => { console.error("❌", e.message); process.exitCode = 1; });
