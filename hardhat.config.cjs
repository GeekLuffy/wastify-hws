require("@nomicfoundation/hardhat-toolbox");
const fs = require("fs");

// Try to read private key from file, fallback to environment variable, or use a default for local testing
let privateKey;
try {
  if (fs.existsSync("secrete.txt")) {
    privateKey = fs.readFileSync("secrete.txt").toString().trim();
  } else if (process.env.DEPLOYER_PRIVATE_KEY) {
    privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  } else {
    // For local testing only - DO NOT use in production
    console.warn("⚠️  WARNING: No private key file found. Using default test key. DO NOT use in production!");
    privateKey = "0x0000000000000000000000000000000000000000000000000000000000000000"; // Placeholder
  }
} catch (error) {
  console.error("Error reading private key:", error);
  privateKey = process.env.DEPLOYER_PRIVATE_KEY || "0x0000000000000000000000000000000000000000000000000000000000000000";
}
/** @type import('hardhat/config').HardhatUserConfig */
// npx hardhat ignition deploy ./ignition/modules/RecycleX.js --network poa
const INFURA_PROJECT_ID = "66c4b1c0bfc4418a93c9949494f44d5f";
module.exports = {
  defaultNetwork: "poa",
  networks: {
    hardhat: {
      chainId: 31337, // Changed to match POA Chain
      hardfork: "london", // Enables EIP-1559
      // Zero gas fees
      gasPrice: 0,
      initialBaseFeePerGas: 0, // EIP-1559 base fee
    },
    poa: {
      url: "https://p01--poa-chain--wdqd5crrcgfg.code.run/",
      chainId: 31337,
      accounts: [privateKey],
      gasPrice: 0,
      maxFeePerGas: 0,
      maxPriorityFeePerGas: 0,
    },
    sepolia: {
      url: `https://sepolia.infura.io/v3/${INFURA_PROJECT_ID}`,
      accounts: [privateKey],
      gasPrice: 1000000000,
    },
    BitTorrent: {
      url: "https://pre-rpc.bt.io/",
      accounts: [privateKey],
      gasPrice: 1000000000,
    },
    zkEVMCardonaTestnet: {
      url: "https://polygon-zkevm-cardona.blockpi.network/v1/rpc/public",
      accounts: [privateKey],
      gas: 6000000,
      gasPrice: 20000000000,
    },
    mumbai: {
      url: "https://rpc-mumbai.maticvigil.com",
      accounts: [privateKey],
    },
    matic: {
      url: "https://polygon-mumbai.g.alchemy.com/v2/2bGIFu-iEnl9RvAOTe1ddZI2gBnuYQGS",
      accounts: [privateKey],
    },
  },
  solidity: "0.8.24",
  allowUnlimitedContractSize: true,
  throwOnTransactionFailures: true,
  throwOnCallFailures: true,
  loggingEnabled: true,
};

// npx hardhat ignition deploy ./ignition/modules/Lock.js --network BitTorrent