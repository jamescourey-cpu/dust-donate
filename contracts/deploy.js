/**
 * MVP Deployment Script
 * Target: Polygon Amoy testnet first, then mainnet
 *
 * Usage:
 *   export PRIVATE_KEY="0x..."
 *   npx hardhat run deploy.js --network polygonAmoy
 *
 * Dependencies (add to package.json):
 *   - hardhat
 *   - @openzeppelin/contracts
 *   - @nomicfoundation/hardhat-toolbox
 */

const hre = require("hardhat");

async function main() {
  console.log("Deploying DustDonateAggregator...\n");

  // ── Configuration (MVP defaults) ───────────────────────────────

  // Charity wallet (GiveDirectly main wallet as example — replace with real one)
  // For testnet: use deployer or a test address
  const [deployer] = await hre.ethers.getSigners();
  const CHARITY_ADDRESS = deployer.address; // 🔁 Replace for mainnet

  // Sweep threshold: 50 USDC on Polygon (USDC has 6 decimals = 50_000_000)
  const SWEEP_THRESHOLD = hre.ethers.parseUnits("50", 6);

  // Protocol fee: 0.5% = 50 basis points
  const FEE_BPS = 50;

  console.log(`  Charity:         ${CHARITY_ADDRESS}`);
  console.log(`  Sweep threshold: ${hre.ethers.formatUnits(SWEEP_THRESHOLD, 6)} USDC`);
  console.log(`  Protocol fee:    ${FEE_BPS / 100}%\n`);

  // ── Deploy ─────────────────────────────────────────────────────

  const Factory = await hre.ethers.getContractFactory("DustDonateAggregator");
  const contract = await Factory.deploy(
    CHARITY_ADDRESS,
    SWEEP_THRESHOLD,
    FEE_BPS
  );

  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log(`  ✅ Deployed at: ${address}\n`);

  // ── Verify on Polygonscan ──────────────────────────────────────
  //
  // npx hardhat verify --network polygonAmoy <address> <charity> <threshold> <feeBps>
  //
  console.log("  To verify:");
  console.log(`  npx hardhat verify --network polygonAmoy ${address} ${CHARITY_ADDRESS} ${SWEEP_THRESHOLD} ${FEE_BPS}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
