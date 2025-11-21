import { ethers } from 'ethers';
import Zero2HeroABI from './RecycleX.json';
import { createRewardEligibilityAttestation, createDynamicRewardAttestation } from './signAttestations';
import { switchToPOANetwork } from './addNetwork';

declare global {
  interface Window {
    ethereum: any;
  }
}

const contractAddress = '0x380AfAA5051cA3bbdE9c46Ff71A3204662346057';

let lastNetworkCheck = 0;
const NETWORK_CHECK_INTERVAL = 5000; // Only check network every 5 seconds

const getContractInstance = async () => {
  if (typeof window.ethereum !== 'undefined') {
    const now = Date.now();
    // Only switch network if enough time has passed since last check
    if (now - lastNetworkCheck > NETWORK_CHECK_INTERVAL) {
      try {
        await switchToPOANetwork();
        lastNetworkCheck = now;
      } catch (error) {
        console.warn('Network switch warning (non-critical):', error);
        // Continue anyway - user might already be on the correct network
      }
    }
    
    const provider = new ethers.providers.Web3Provider(window.ethereum);
    const signer = provider.getSigner();
    return new ethers.Contract(contractAddress, Zero2HeroABI.abi, signer);
  }
  throw new Error('Please install MetaMask!');
};

export const claimReward = async (amount: string) => {
  try {
    const contract = await getContractInstance();
    const signer = await contract.signer.getAddress();
    const isEligible = await contract.isEligibleForReward(signer);
    if (!isEligible) {
      throw new Error("User is not eligible for reward");
    }
    await createRewardEligibilityAttestation(signer, true);
    const balance = await contract.balanceOf(signer);
    const amountBN = ethers.utils.parseUnits(amount, 18);
    if (balance.lt(amountBN)) {
      throw new Error(`Insufficient balance. Required: ${ethers.utils.formatUnits(amountBN, 18)} RC, Available: ${ethers.utils.formatUnits(balance, 18)} RC`);
    }
    const gasEstimate = await contract.estimateGas.claimReward(amountBN);
    const gasLimit = gasEstimate.mul(120).div(100);
    
    // Zero gas fees configuration
    const tx = await contract.claimReward(amountBN, { 
      gasLimit,
      maxFeePerGas: 0,
      maxPriorityFeePerGas: 0
    });
    await tx.wait();
    const adjustedAmount = await contract.calculateDynamicReward(amountBN);
    await createDynamicRewardAttestation(signer, amount, ethers.utils.formatUnits(adjustedAmount, 18));
    return true;
  } catch (error) {
    console.error('Error claiming reward:', error);
    if (error instanceof Error) {
      throw new Error(`Failed to claim reward: ${error.message}`);
    } else {
      throw new Error('Failed to claim reward: Unknown error');
    }
  }
};

export const getLatestETHPrice = async () => {
  try {
    const contract = await getContractInstance();
    const price = await contract.getLatestETHPrice();
    return ethers.utils.formatUnits(price, 8);
  } catch (error) {
    console.error('Error getting ETH price:', error);
    return null;
  }
};

export const getStoredUSDValue = async () => {
  try {
    const contract = await getContractInstance();
    const value = await contract.storedUSDValue();
    return ethers.utils.formatUnits(value, 18);
  } catch (error) {
    console.error('Error getting stored USD value:', error);
    return null;
  }
};

export const isEligibleForReward = async (address: string) => {
  try {
    const contract = await getContractInstance();
    return await contract.isEligibleForReward(address);
  } catch (error) {
    console.error('Error checking reward eligibility:', error);
    return false;
  }
};

export const updatePrices = async () => {
  try {
    const contract = await getContractInstance();
    const tx = await contract.updatePrices({
      maxFeePerGas: 0,
      maxPriorityFeePerGas: 0
    });
    await tx.wait();
    return true;
  } catch (error) {
    console.error('Error updating prices:', error);
    return false;
  }
};

export const getUnlockTime = async () => {
  try {
    const contract = await getContractInstance();
    const unlockTime = await contract.getUnlockTime();
    return unlockTime.toNumber();
  } catch (error) {
    console.error('Error getting unlock time:', error);
    return null;
  }
};

export const getOwner = async () => {
  try {
    const contract = await getContractInstance();
    return await contract.getOwner();
  } catch (error) {
    console.error('Error getting owner:', error);
    return null;
  }
};

export const getUpkeepContract = async () => {
  try {
    const contract = await getContractInstance();
    return await contract.getUpkeepContract();
  } catch (error) {
    console.error('Error getting upkeep contract:', error);
    return null;
  }
};

export const runLottery = async () => {
  try {
    const contract = await getContractInstance();
    const tx = await contract.runLottery({
      maxFeePerGas: 0,
      maxPriorityFeePerGas: 0
    });
    await tx.wait();
    return true;
  } catch (error) {
    console.error('Error running lottery:', error);
    return false;
  }
};

export const getLastWinner = async () => {
  try {
    const contract = await getContractInstance();
    return await contract.lastWinner();
  } catch (error) {
    console.error('Error getting last winner:', error);
    return null;
  }
};

export const calculateDynamicReward = async (baseAmount: ethers.BigNumber) => {
  try {
    const contract = await getContractInstance();
    const reward = await contract.calculateDynamicReward(baseAmount);
    return ethers.utils.formatUnits(reward, 18);
  } catch (error) {
    console.error('Error calculating dynamic reward:', error);
    return null;
  }
};

export const checkUpkeep = async () => {
  try {
    const contract = await getContractInstance();
    const [upkeepNeeded, performData] = await contract.checkUpkeep('0x');
    return { upkeepNeeded, performData };
  } catch (error) {
    console.error('Error checking upkeep:', error);
    return null;
  }
};

export const connectWallet = async (): Promise<string> => {
  if (typeof window.ethereum !== 'undefined') {
    try {
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      await switchToPOANetwork();
      const provider = new ethers.providers.Web3Provider(window.ethereum);
      const signer = provider.getSigner();
      const address = await signer.getAddress();
      return address;
    } catch (error) {
      console.error('Error connecting wallet:', error);
      throw new Error('Failed to connect wallet');
    }
  } else {
    throw new Error('Please install MetaMask!');
  }
};

export const getTokenBalance = async (address: string): Promise<string> => {
  try {
    const contract = await getContractInstance();
    const balance = await contract.balanceOf(address);
    return ethers.utils.formatUnits(balance, 18);
  } catch (error) {
    console.error('Error getting token balance:', error);
    throw new Error('Failed to get token balance');
  }
};

export const mintRC = async (address: string, amount: string) => {
  try {
    const contract = await getContractInstance();
    const amountBN = ethers.utils.parseUnits(amount, 18);
    const tx = await contract.claimReward(amountBN, {
      maxFeePerGas: 0,
      maxPriorityFeePerGas: 0
    });
    await tx.wait();
    return true;
  } catch (error) {
    console.error('Error claiming RC:', error);
    throw new Error('Failed to claim Wastify Coins (WC) tokens');
  }
};

// Keep mintRWT for backward compatibility, but it now calls mintRC
export const mintRWT = mintRC;

/**
 * Admin function to mint tokens to any address (including admin themselves)
 * Only the contract owner can call this function
 */
export const adminMintTokens = async (toAddress: string, amount: string) => {
  try {
    const contract = await getContractInstance();
    const amountBN = ethers.utils.parseUnits(amount, 18);
    
    // Call the adminMint function (only owner can call this)
    const tx = await contract.adminMint(toAddress, amountBN, {
      maxFeePerGas: 0,
      maxPriorityFeePerGas: 0
    });
    await tx.wait();
    return true;
  } catch (error) {
    console.error('Error minting tokens:', error);
    if (error instanceof Error) {
      throw new Error(`Failed to mint tokens: ${error.message}`);
    }
    throw new Error('Failed to mint Wastify Coins (WC) tokens');
  }
};

/**
 * Record collection log on Ethereum blockchain for transparency
 * @param reportId The ID of the waste report
 * @param collectorAddress The Ethereum address of the collector
 * @param wasteType The type of waste collected
 * @param amount The amount of waste collected
 * @param verificationResult The verification result object (will be hashed)
 */
export const recordCollectionLog = async (
  reportId: number,
  collectorAddress: string,
  wasteType: string,
  amount: string,
  verificationResult: any
): Promise<string> => {
  try {
    const contract = await getContractInstance();
    
    // Create hash of verification result for tamper-proof storage
    const verificationData = JSON.stringify(verificationResult);
    const verificationHash = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(verificationData));
    
    const tx = await contract.recordCollectionLog(
      reportId,
      collectorAddress,
      wasteType,
      amount,
      verificationHash,
      {
        maxFeePerGas: 0,
        maxPriorityFeePerGas: 0
      }
    );
    
    const receipt = await tx.wait();
    return receipt.transactionHash;
  } catch (error) {
    console.error('Error recording collection log on blockchain:', error);
    if (error instanceof Error) {
      throw new Error(`Failed to record collection log: ${error.message}`);
    }
    throw new Error('Failed to record collection log on blockchain');
  }
};

/**
 * Get collection log from blockchain
 */
export const getCollectionLog = async (reportId: number) => {
  try {
    const contract = await getContractInstance();
    const log = await contract.getCollectionLog(reportId);
    return {
      reportId: log[0].toNumber(),
      collectorAddress: log[1],
      timestamp: new Date(log[2].toNumber() * 1000),
      wasteType: log[3],
      amount: log[4],
      verificationHash: log[5]
    };
  } catch (error) {
    console.error('Error getting collection log:', error);
    return null;
  }
};

/**
 * Get all collection IDs for a collector
 */
export const getCollectorCollections = async (collectorAddress: string) => {
  try {
    const contract = await getContractInstance();
    const collectionIds = await contract.getCollectorCollections(collectorAddress);
    return collectionIds.map((id: ethers.BigNumber) => id.toNumber());
  } catch (error) {
    console.error('Error getting collector collections:', error);
    return [];
  }
};

/**
 * Get total number of collection logs on blockchain
 */
export const getTotalCollectionLogs = async () => {
  try {
    const contract = await getContractInstance();
    const total = await contract.getTotalCollectionLogs();
    return total.toNumber();
  } catch (error) {
    console.error('Error getting total collection logs:', error);
    return 0;
  }
};