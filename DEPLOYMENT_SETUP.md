# Smart Contract Deployment Setup

## Private Key Configuration

The Hardhat config requires a private key for deploying contracts. You have two options:

### Option 1: Create `secrete.txt` file (Current Method)

1. Create a file named `secrete.txt` in the project root
2. Add your Ethereum private key (without `0x` prefix) to the file:
   ```
   your-private-key-here-without-0x-prefix
   ```
3. The file is already in `.gitignore` so it won't be committed

**⚠️ WARNING**: Never commit this file to git! It's already in `.gitignore`.

### Option 2: Use Environment Variable (Recommended)

1. Set the `DEPLOYER_PRIVATE_KEY` environment variable:
   ```bash
   # Windows PowerShell
   $env:DEPLOYER_PRIVATE_KEY="your-private-key-here"
   
   # Windows CMD
   set DEPLOYER_PRIVATE_KEY=your-private-key-here
   
   # Linux/Mac
   export DEPLOYER_PRIVATE_KEY="your-private-key-here"
   ```

2. The config will automatically use this if `secrete.txt` doesn't exist

### Option 3: For Local Testing Only

If you're just testing locally, the config will use a placeholder key. **DO NOT use this for production deployment!**

---

## Deploying the Updated Contract

After setting up your private key, deploy the updated contract:

```bash
npx hardhat ignition deploy ./ignition/modules/RecycleX.js --network poa
```

The updated contract includes:
- Collection log storage functions
- Immutable record keeping
- New events for collection tracking

---

## Security Notes

- ✅ `secrete.txt` is already in `.gitignore`
- ✅ Never share your private key
- ✅ Use a separate account for deployment (not your main wallet)
- ✅ Consider using a hardware wallet for production deployments

