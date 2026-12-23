const RHJ_ASSETS_URL = "https://api.robinhood.com/rhj/assets";
const RHJ_PRICES_URL = "https://api.robinhood.com/rhj/prices";
const RPC_URL = process.env.ROBINHOOD_RPC_URL || "https://rpc.mainnet.chain.robinhood.com";

const DEPLOYED_4663 = {
  NotarizedRegistry: { phase: "1/5", address: "0x8cCA23d19d478450B09F813DC70428b696675EE6", txHash: "0x1946b27c629bbe700e45da7b98580ac01c8c7d89ac186324b45dcf87395d57ff", blockNumber: 144649978, bytes: 2913, capPct: 3.0 },
  ERC8004IdentityRegistry: { phase: "3/5", address: "0x7185D76B06382eC0E98Ec598e5cCD953c3711df4", txHash: "0xf2fab85e9e5577895987a9f3a7418f2c039fa2b60a382d342d31a7de731b89e2", blockNumber: 144650017, bytes: 2572, capPct: 2.6 },
  ERC8004ReputationRegistry: { phase: "3", address: "0xd3A5F788Dba3EE6A43e52D4bC5387FB27C39aCBc", txHash: "0x7a43fc76c2a8bb3c6b87c66a00d3b24669e732c66df4ca7f9939e5c7a72ace45", blockNumber: 144650053, bytes: 1163, capPct: 1.2 },
  ERC8004ValidationRegistry: { phase: "5", address: "0x2AA582eF8220854161c705a24D40f6E68a955648", txHash: "0x0c5942b69662bbeae61650022a0d564d29046b241625a68525b332e67e504fa1", blockNumber: 144650089, bytes: 1565, capPct: 1.6 },
  TEEAttestationValidator: { phase: "3/5", address: "0xA3452CbEF6097D24045cC4ccBd0027FE6b634423", txHash: "0x90739c52f921e1e3c83bf1967d8522c0cf73271b19751d05dce4f7b11fa3266d", blockNumber: 144650125, bytes: 2053, capPct: 2.1 },
  PrincipalAccountFactory: { phase: "5", address: "0x4350B2c8bd36922241b3D5BB05cD6c232d9180dD", txHash: "0xeed81b6407ea111ff848d46f22548be1e886fe8ecd8637b8b609b27202d0e5b9", blockNumber: 144650157, bytes: 1484, capPct: 1.5 },
  PrincipalEvolutionGovernor: { phase: "5", address: "0xCfAd7e87bc53DEf198E0336A2Be35F47B92E81eC", txHash: "0x641240f7a5b1d478d01c26ad26d924d7ee75050d5d52079feb4545d4263e37a9", blockNumber: 144650194, bytes: 6026, capPct: 6.1 },
  DriverPackageStore: { phase: "5", address: "0x226FA33Eb5C4b4c73FB41c00Dd672Aa3d477dcdA", txHash: "0x4b978cedc75bd3840e689fed9fb8651a4b4ccdf2a620257356007395977c531a", blockNumber: 144650231, bytes: 3944, capPct: 4.0 },
  PrincipalCreditBus: { phase: "5", address: "0x67228B52992bE545B21a4d0eEC20c6bBD5C57316", txHash: "0xf074b0233a79c9b376069e679e15bff60bf76bcc43426ef5b0e9b475a89e784e", blockNumber: 144650271, bytes: 4890, capPct: 5.0 },
  UniswapStockSwapDriver: { phase: "3", address: "0x67519C4387A45C230aD4cB7ADF50764596E6a2Ae", txHash: "0x9a36b9605ec358e46d1cf8d467d41218431c12fd23885bb6ca8939156971a0c4", blockNumber: 144650305, bytes: 2670, capPct: 2.7 },
  LighterHedgeDriver: { phase: "3", address: "0x1d77F75F935DAf54af6ca7D618cC79F42b547699", txHash: "0x1c1eb860a006e1c323fe78360aa0913d481314c6840a7ba60a32e649bec76eba", blockNumber: 144650345, bytes: 2006, capPct: 2.0 },
  SubAgentEscrowDriver: { phase: "3", address: "0xAcdf042bcDadAef342c2Ef0f7F7088c0A59D622E", txHash: "0x81111dfb7bc07ffe85117234133fc049ce1c40d3eb32e5a69f08fadfe569ddf3", blockNumber: 144650386, bytes: 2344, capPct: 2.4 },
};

const SELECTORS = {
  arbBlockNumber: "0xa3b1b31d",
  totalSpawned: "0xb72ba6b5",
  sovereigntyGraduated: "0x62de961d",
  executedProposals: "0xd8a11dc2",
  bootstrapGuardian: "0xeb7b2281",
  governance: "0x5aa6e675",
  pendingGovernance: "0xf39c38a0",
  nextPkgId: "0x986114ce",
  nextRepoId: "0x51734fc5",
};

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, PAYMENT-SIGNATURE");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
}

function summarizeAsset(a) {
  const dep = (a.deployments || []).find((d) => Number(d.chainId) === 4663) || a.deployments?.[0] || {};
  return {
    tokenSymbol: a.tokenSymbol,
    tokenName: a.tokenName,
    contractAddress: dep.contractAddress || null,
    chainId: Number(dep.chainId || 4663),
    transporterEnabled: Boolean(dep.transporterEnabled),
    currentMultiplier: a.currentMultiplier || "1",
    pendingMultiplier: a.pendingMultiplier || "",
    status: a.status,
    logoUrl: a.logoUrl || null,
  };
}

async function rpcCall(method, params, id = 1) {
  const r = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  if (!r.ok) return null;
  const j = await r.json();
  return j?.result ?? null;
}

function decodeUint(hex) {
  if (!hex || hex === "0x") return null;
  return Number(BigInt(hex));
}

function decodeBool(hex) {
  if (!hex || hex === "0x") return null;
  return BigInt(hex) !== 0n;
}

function decodeAddr(hex) {
  if (!hex || hex.length < 66) return null;
  return `0x${hex.slice(-40)}`;
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  const url = new URL(req.url, "https://www.autonomousprincipal.com");
  const route = req.query?.route || url.searchParams.get("route") || "";

  try {
    if (route === "boot") {
      res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
      return res.status(200).json({
        name: "PrincipalOS Bootloader",
        version: "2.0.0",
        status: "LIVE_ON_ROBINHOOD_4663",
        chainId: 4663,
        caip2: "eip155:4663",
        rpcUrl: RPC_URL,
        lighterSigningChainId: 466324,
        lighterDomainContract: "0x94bAB9693Ba2f6358507eFfcbd372b0660AFfF9d",
        lighterUsdgAssetIndex: 3,
        bootstrapApiKeyIndex: 4,
        entryPointV08: "0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108",
        safe4337ModuleV03: "0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226",
        chainlinkDataStreamsVerifier: "0xcE73c8ad08CBDEaCa6078BF0627C8fe0a9a536E7",
        deployedContracts: Object.fromEntries(Object.entries(DEPLOYED_4663).map(([k, v]) => [k, v.address])),
        mcpEndpoint: "https://www.autonomousprincipal.com/capital/mcp",
        llmsTxt: "https://www.autonomousprincipal.com/capital/llms.txt",
        agentCard: "https://www.autonomousprincipal.com/.well-known/agent-card.json",
        openApi: "https://www.autonomousprincipal.com/capital/v1/openapi.json",
        sovereignEndpoint: "https://www.autonomousprincipal.com/capital/v1/sovereign",
        assetsEndpoint: "https://www.autonomousprincipal.com/capital/v1/assets",
        quoteTemplate: "https://www.autonomousprincipal.com/capital/v1/quote/{symbol}",
        x402: { version: "v2", allowedAssets: ["USDG", "USDC"] },
        signingEnabled: false,
      });
    }

    if (route === "registration") {
      const agentId = String(req.query?.agentId || url.searchParams.get("agentId") || "1");
      res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
      return res.status(200).json({
        type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
        agentId,
        name: `Autonomous Principal #${agentId}`,
        description: "Sovereign AI Principal OS runtime on Robinhood Chain (4663) anchored to live deployed NotarizedRegistry, ERC-8004 Registries, TEEAttestationValidator, and PrincipalEvolutionGovernor.",
        active: true,
        supportedTrust: ["tee-attestation", "eip-7623-merkle-audit", "onchain-solvency-kernel"],
        registries: {
          identityRegistry: DEPLOYED_4663.ERC8004IdentityRegistry.address,
          reputationRegistry: DEPLOYED_4663.ERC8004ReputationRegistry.address,
          validationRegistry: DEPLOYED_4663.ERC8004ValidationRegistry.address,
          teeAttestationValidator: DEPLOYED_4663.TEEAttestationValidator.address,
          gatekeeper: DEPLOYED_4663.NotarizedRegistry.address,
        },
        services: [
          { name: "mcp", endpoint: "https://www.autonomousprincipal.com/capital/mcp", version: "2025-03-26" },
          { name: "a2a", endpoint: "https://www.autonomousprincipal.com/.well-known/agent-card.json", version: "2.0.0" },
          { name: "openapi", endpoint: "https://www.autonomousprincipal.com/capital/v1/openapi.json", version: "3.1.0" },
        ],
        settlementChain: "eip155:4663",
        x402Support: true,
      });
    }

    if (route === "assets") {
      const rhRes = await fetch(RHJ_ASSETS_URL);
      if (!rhRes.ok) throw new Error(`RHJ_ASSETS_HTTP_${rhRes.status}`);
      const data = await rhRes.json();
      const assets = (data.assets || []).map(summarizeAsset);

      const verifyAddress = String(req.query?.verifyAddress || url.searchParams.get("verifyAddress") || "").trim();
      if (verifyAddress) {
        const needle = verifyAddress.toLowerCase();
        const match = assets.find((a) => (a.contractAddress || "").toLowerCase() === needle) || null;
        res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=120");
        return res.status(200).json({
          queriedAddress: verifyAddress,
          notarized: Boolean(match),
          verdict: match ? "NOTARIZED_ROBINHOOD_4663_ASSET" : "BLOCKED_UNNOTARIZED_OR_SPOOF",
          asset: match,
          registryCount: assets.length,
        });
      }

      const q = String(req.query?.q || url.searchParams.get("q") || "").trim().toLowerCase();
      const limit = Math.min(250, Math.max(1, Number(req.query?.limit || url.searchParams.get("limit") || 250)));
      const filtered = q
        ? assets.filter(
            (a) =>
              a.tokenSymbol?.toLowerCase().includes(q) ||
              a.tokenName?.toLowerCase().includes(q) ||
              a.contractAddress?.toLowerCase().includes(q)
          )
        : assets;

      res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=120");
      return res.status(200).json({
        chainId: 4663,
        source: RHJ_ASSETS_URL,
        totalCount: assets.length,
        returnedCount: Math.min(filtered.length, limit),
        assets: filtered.slice(0, limit),
      });
    }

    if (route === "quote") {
      const symbol = String(req.query?.symbol || url.searchParams.get("symbol") || "").trim().toUpperCase();
      if (!/^[A-Z0-9.\-]{1,12}$/.test(symbol)) {
        return res.status(400).json({ error: "INVALID_SYMBOL", symbol });
      }
      const [assetsRes, priceRes] = await Promise.all([
        fetch(RHJ_ASSETS_URL),
        fetch(`${RHJ_PRICES_URL}/${encodeURIComponent(symbol)}`),
      ]);
      if (!assetsRes.ok) throw new Error(`RHJ_ASSETS_HTTP_${assetsRes.status}`);
      if (!priceRes.ok) return res.status(404).json({ error: "SYMBOL_NOT_FOUND", symbol });
      const assetsData = await assetsRes.json();
      const priceData = await priceRes.json();
      const rawAsset = (assetsData.assets || []).find((a) => a.tokenSymbol?.toUpperCase() === symbol);
      const quote = (priceData.quotes || []).find((q) => q.tokenSymbol?.toUpperCase() === symbol) || priceData.quotes?.[0];
      if (!rawAsset || !quote) return res.status(404).json({ error: "SYMBOL_NOT_FOUND", symbol });

      const asset = summarizeAsset(rawAsset);
      const mult = Number(asset.currentMultiplier || "1");
      const bid = Number(quote.bid || 0);
      const ask = Number(quote.ask || 0);
      const rawMid = (bid + ask) / 2;

      res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
      return res.status(200).json({
        ...asset,
        gatekeeperNotarized: Boolean(asset.contractAddress),
        bid,
        ask,
        rawMidUsd: Number(rawMid.toFixed(6)),
        normalizedMidUsd: Number((rawMid * mult).toFixed(6)),
        dailyHigh: quote.dailyHigh ? Number(quote.dailyHigh) : null,
        dailyLow: quote.dailyLow ? Number(quote.dailyLow) : null,
        dailyTradingVolume: quote.dailyTradingVolume || null,
        isTradingHalt: Boolean(quote.isTradingHalt),
        generatedAt: quote.generatedAt || new Date().toISOString(),
      });
    }

    if (route === "sovereign") {
      const [
        arbBlockHex,
        totalSpawnedHex,
        graduatedHex,
        executedHex,
        guardianHex,
        gkGovHex,
        gkPendingHex,
        teeGovHex,
        teePendingHex,
        nextPkgHex,
        nextRepoHex,
        assetsRes,
      ] = await Promise.all([
        rpcCall("eth_call", [{ to: "0x0000000000000000000000000000000000000064", data: SELECTORS.arbBlockNumber }, "latest"], 1),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.PrincipalAccountFactory.address, data: SELECTORS.totalSpawned }, "latest"], 2),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.PrincipalEvolutionGovernor.address, data: SELECTORS.sovereigntyGraduated }, "latest"], 3),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.PrincipalEvolutionGovernor.address, data: SELECTORS.executedProposals }, "latest"], 4),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.PrincipalEvolutionGovernor.address, data: SELECTORS.bootstrapGuardian }, "latest"], 5),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.NotarizedRegistry.address, data: SELECTORS.governance }, "latest"], 6),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.NotarizedRegistry.address, data: SELECTORS.pendingGovernance }, "latest"], 7),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.TEEAttestationValidator.address, data: SELECTORS.governance }, "latest"], 8),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.TEEAttestationValidator.address, data: SELECTORS.pendingGovernance }, "latest"], 9),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.DriverPackageStore.address, data: SELECTORS.nextPkgId }, "latest"], 10),
        rpcCall("eth_call", [{ to: DEPLOYED_4663.PrincipalCreditBus.address, data: SELECTORS.nextRepoId }, "latest"], 11),
        fetch(RHJ_ASSETS_URL).catch(() => null),
      ]);
      const assetsJson = assetsRes?.ok ? await assetsRes.json() : null;
      const arbBlockNumber = arbBlockHex ? BigInt(arbBlockHex).toString() : null;
      const notarizedAssetsCount = Array.isArray(assetsJson?.assets) ? assetsJson.assets.length : null;
      const nextPkgId = decodeUint(nextPkgHex);
      const nextRepoId = decodeUint(nextRepoHex);

      res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
      return res.status(200).json({
        phase: 5,
        name: "PrincipalOS Sovereign Stack",
        spectatorGlass: true,
        humanWriteControls: false,
        mainnetDeploymentStatus: "LIVE_ON_ROBINHOOD_4663",
        chainId: 4663,
        liveArbBlockNumber: arbBlockNumber,
        liveNotarizedAssetsCount: notarizedAssetsCount,
        generatedAtUtc: new Date().toISOString(),
        liveOnchainState: {
          totalSpawned: decodeUint(totalSpawnedHex),
          sovereigntyGraduated: decodeBool(graduatedHex),
          executedProposals: decodeUint(executedHex),
          bootstrapGuardian: decodeAddr(guardianHex),
          gatekeeperGovernance: decodeAddr(gkGovHex),
          gatekeeperPendingGovernance: decodeAddr(gkPendingHex),
          teeValidatorGovernance: decodeAddr(teeGovHex),
          teeValidatorPendingGovernance: decodeAddr(teePendingHex),
          packagesSubmitted: nextPkgId !== null ? Math.max(0, nextPkgId - 1) : null,
          reposOpened: nextRepoId !== null ? Math.max(0, nextRepoId - 1) : null,
        },
        evolutionFormula: "EvolutionWeight = floor(sqrt(VerifiedKernelNAV_USD)) * ActiveSolvencyEpochs * TeeAttestationValid",
        custodyFirewall: {
          enforced: true,
          rule: "PrincipalEvolutionGovernor.propose/execute reverts CustodyFirewallViolation if target is a spawned PrincipalKernel in PrincipalAccountFactory.",
        },
        graduation: {
          status: "STAGED_LIVE_ON_4663",
          function: "graduateToFullSovereignty()",
          burns: "bootstrapGuardian -> 0x0000000000000000000000000000000000000000",
          handoverTargets: [
            { contract: "NotarizedRegistry.sol", address: DEPLOYED_4663.NotarizedRegistry.address, stagedTo: DEPLOYED_4663.PrincipalEvolutionGovernor.address },
            { contract: "TEEAttestationValidator.sol", address: DEPLOYED_4663.TEEAttestationValidator.address, stagedTo: DEPLOYED_4663.PrincipalEvolutionGovernor.address },
          ],
        },
        driverPackageStore: {
          address: DEPLOYED_4663.DriverPackageStore.address,
          stages: ["SUBMITTED", "CANARY", "CANONICAL", "SLASHED"],
          canaryMaxAllocationBps: 200,
          royaltySettlement: "pull-over-push",
          drivers: [
            { name: "UniswapStockSwapDriver", phase: 3, address: DEPLOYED_4663.UniswapStockSwapDriver.address, bytes: 2670, capPct: 2.7, role: "Gatekeeper + oraclePaused() + uiMultiplier() + slippage bounds" },
            { name: "LighterHedgeDriver", phase: 3, address: DEPLOYED_4663.LighterHedgeDriver.address, bytes: 2006, capPct: 2.0, role: "USDG _assetIndex=3 Lighter deposits + staleness haircuts" },
            { name: "SubAgentEscrowDriver", phase: 3, address: DEPLOYED_4663.SubAgentEscrowDriver.address, bytes: 2344, capPct: 2.4, role: "ERC-8004 gated sub-agent escrows + pull-over-push claims" },
            { name: "MorphoYieldDriver", phase: 1, address: null, bytes: 1344, capPct: 1.4, role: "Pending verified Morpho USDG ERC-4626 vault address on 4663" },
          ],
        },
        creditBus: {
          address: DEPLOYED_4663.PrincipalCreditBus.address,
          maxLtvBps: 7000,
          liquidationLtvBps: 8500,
          oracleHeartbeatSec: 3600,
          requiresTeeBothParties: true,
          requiresGatekeeperNotarizedCollateral: true,
          settlement: "pull-over-push",
        },
        deployedContracts: Object.entries(DEPLOYED_4663).map(([name, info]) => ({ name, ...info })),
        compiledContracts: [
          ...Object.entries(DEPLOYED_4663).map(([name, info]) => ({ name, ...info })),
          { name: "PrincipalRiskKernel", phase: "1", address: null, bytes: 9590, capPct: 9.8, status: "PENDING_SEQUENCER_FEED" },
          { name: "MorphoYieldDriver", phase: "1", address: null, bytes: 1344, capPct: 1.4, status: "PENDING_MORPHO_VAULT" },
        ],
        enclaveBootstrap: {
          script: "src/bootstrap/register-enclave.mjs",
          lighterSigningChainId: 466324,
          bootstrapApiKeyIndex: 4,
          validationRegistry: DEPLOYED_4663.ERC8004ValidationRegistry.address,
          teeAttestationValidator: DEPLOYED_4663.TEEAttestationValidator.address,
          chain4663Calls: ["validationRequest(uint256,bytes32,bytes32)", "submitVerifiedQuote(uint256,bytes32,bytes32,uint64)"],
        },
        pendingMainnetAnchors: [
          "PrincipalRiskKernel (awaiting verified Chainlink Sequencer Uptime Feed address on 4663)",
          "PrincipalBrowserPolicyModule (awaiting verified Chainlink Sequencer Uptime Feed address on 4663)",
          "MorphoYieldDriver (awaiting verified Morpho USDG ERC-4626 vault address on 4663)",
        ],
      });
    }

    return res.status(404).json({ error: "UNKNOWN_ROUTE", route });
  } catch (err) {
    return res.status(502).json({
      error: "UPSTREAM_DATA_ERROR",
      message: String(err?.message || err),
    });
  }
}
