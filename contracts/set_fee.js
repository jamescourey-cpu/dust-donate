const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const addr = deployer.address;
  const AGGREGATOR = "0xBdaf11C2476D0f086cC199c87586253884fed7aa";

  const agg = await hre.ethers.getContractAt("DustDonateAggregator", AGGREGATOR);
  const oldFee = await agg.feeBps();
  console.log(`Current fee: ${oldFee} bps (${Number(oldFee)/100}%)`);
  console.log(`MATIC balance: ${hre.ethers.formatEther(await hre.ethers.provider.getBalance(addr))}`);

  const tx = await agg.setFeePercent(200);
  console.log(`TX sent: https://amoy.polygonscan.com/tx/${tx.hash}`);
  await tx.wait();

  const newFee = await agg.feeBps();
  console.log(`\n✅ New fee: ${newFee} bps (${Number(newFee)/100}%)`);
}

main().catch(e => { console.error("❌", e.message); process.exitCode = 1; });
