// @ts-nocheck
export async function addNetworkToMetaMask() {
  if (typeof window.ethereum !== 'undefined') {
    try {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId: '0x7a69', // 31337 in hex
          chainName: 'Proof-of-Art Network',
          nativeCurrency: {
            name: 'POA',
            symbol: 'POA',
            decimals: 18
          },
          rpcUrls: ['https://p01--poa-chain--wdqd5crrcgfg.code.run/'],
          blockExplorerUrls: [] // Optional: add if you have a block explorer
        }]
      });
      console.log('Network added successfully!');
      return true;
    } catch (error: any) {
      console.error('Error adding network:', error);
      // If network already exists, try to switch to it
      if (error.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: '0x7a69' }],
          });
          return true;
        } catch (switchError) {
          console.error('Error switching network:', switchError);
          return false;
        }
      }
      return false;
    }
  } else {
    console.error('MetaMask is not installed!');
    return false;
  }
}

export async function switchToPOANetwork() {
  if (typeof window.ethereum !== 'undefined') {
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0x7a69' }],
      });
      return true;
    } catch (error: any) {
      // If network doesn't exist, add it
      if (error.code === 4902) {
        return await addNetworkToMetaMask();
      }
      console.error('Error switching network:', error);
      return false;
    }
  }
  return false;
}

