const { buildModule } = require("@nomicfoundation/hardhat-ignition/modules");

module.exports = buildModule("Zero2HeroModule", (m) => {
  const unlockTime = m.getParameter("unlockTime", Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60); // 1 year from now
  
  // For POA Chain, use zero addresses as placeholders since Chainlink services may not be available
  // These can be updated later if Chainlink services are deployed on POA Chain
  const routerAddress = m.getParameter("routerAddress", "0x0000000000000000000000000000000000000000"); // Chainlink Functions Router - placeholder for POA
  const priceFeedAddress = m.getParameter("priceFeedAddress", "0x0000000000000000000000000000000000000000"); // ETH/USD price feed - placeholder for POA
  const vrfCoordinatorAddress = m.getParameter("vrfCoordinatorAddress", "0x0000000000000000000000000000000000000000"); // VRF Coordinator - placeholder for POA
  const gasLane = m.getParameter("gasLane", "0x0000000000000000000000000000000000000000000000000000000000000000"); // gas lane (keyHash) - placeholder for POA
  const subscriptionId = m.getParameter("subscriptionId", 0); // Subscription ID
  const callbackGasLimit = m.getParameter("callbackGasLimit", 200000); // callback gas limit

  const zero2Hero = m.contract("RecycleX.sol", [
    unlockTime,
    routerAddress,
    priceFeedAddress,
    vrfCoordinatorAddress,
    gasLane,
    subscriptionId,
    callbackGasLimit
  ]);

  return { zero2Hero };
});