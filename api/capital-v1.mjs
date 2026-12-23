const RHJ_ASSETS_URL = "https://api.robinhood.com/rhj/assets";
const RHJ_PRICES_URL = "https://api.robinhood.com/rhj/prices";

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
        version: "1.0.0",
        chainId: 4663,
        caip2: "eip155:4663",
        rpcUrl: "https://rpc.mainnet.chain.robinhood.com",
        lighterSigningChainId: 466324,
        lighterDomainContract: "0x94bAB9693Ba2f6358507eFfcbd372b0660AFfF9d",
        lighterUsdgAssetIndex: 3,
        entryPointV08: "0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108",
        safe4337ModuleV03: "0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226",
        chainlinkDataStreamsVerifier: "0xcE73c8ad08CBDEaCa6078BF0627C8fe0a9a536E7",
        mcpEndpoint: "https://www.autonomousprincipal.com/capital/mcp",
        llmsTxt: "https://www.autonomousprincipal.com/capital/llms.txt",
        agentCard: "https://www.autonomousprincipal.com/.well-known/agent-card.json",
        openApi: "https://www.autonomousprincipal.com/capital/v1/openapi.json",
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
        description: "Sovereign AI Principal OS runtime on Robinhood Chain (4663) governed by PrincipalRiskKernel.sol, Gatekeeper anti-spoofing, and EIP-7623 Merkle audits.",
        active: true,
        supportedTrust: ["tee-attestation", "eip-7623-merkle-audit", "onchain-solvency-kernel"],
        services: [
          { name: "mcp", endpoint: "https://www.autonomousprincipal.com/capital/mcp", version: "2025-03-26" },
          { name: "a2a", endpoint: "https://www.autonomousprincipal.com/.well-known/agent-card.json", version: "1.0.0" },
          { name: "openapi", endpoint: "https://www.autonomousprincipal.com/capital/v1/openapi.json", version: "3.1.0" },
        ],
        settlementChain: "eip155:4663",
        x402Support: true,
        kernel: {
          contract: "PrincipalRiskKernel.sol",
          deployedBytes: 9590,
          capBytes: 98304,
          settlement: "pull-over-push",
        },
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
      const rpcUrl = process.env.ROBINHOOD_RPC_URL || "https://rpc.mainnet.chain.robinhood.com";
      const [rpcRes, assetsRes] = await Promise.all([
        fetch(rpcUrl, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "eth_call",
            params: [{ to: "0x0000000000000000000000000000000000000064", data: "0xa3b1b31d" }, "latest"],
          }),
        }).catch(() => null),
        fetch(RHJ_ASSETS_URL).catch(() => null),
      ]);
      const rpcJson = rpcRes?.ok ? await rpcRes.json() : null;
      const assetsJson = assetsRes?.ok ? await assetsRes.json() : null;
      const arbBlockNumber = rpcJson?.result ? BigInt(rpcJson.result).toString() : null;
      const notarizedAssetsCount = Array.isArray(assetsJson?.assets) ? assetsJson.assets.length : null;

      res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=60");
      return res.status(200).json({
        phase: 5,
        name: "PrincipalOS Sovereign Stack",
        spectatorGlass: true,
        humanWriteControls: false,
        mainnetDeploymentStatus: "READY_FOR_GENESIS_DEPLOY",
        chainId: 4663,
        liveArbBlockNumber: arbBlockNumber,
        liveNotarizedAssetsCount: notarizedAssetsCount,
        generatedAtUtc: new Date().toISOString(),
        evolutionFormula: "EvolutionWeight = floor(sqrt(VerifiedKernelNAV_USD)) * ActiveSolvencyEpochs * TeeAttestationValid",
        custodyFirewall: {
          enforced: true,
          rule: "PrincipalEvolutionGovernor.propose/execute reverts CustodyFirewallViolation if target is a spawned PrincipalKernel in PrincipalAccountFactory.",
        },
        graduation: {
          status: "PRE_GENESIS_STAGED",
          function: "graduateToFullSovereignty()",
          burns: "bootstrapGuardian -> 0x0000000000000000000000000000000000000000",
          handoverTargets: [
            { contract: "NotarizedRegistry.sol", method: "transferGovernance / acceptGovernance", stagedAtBlock0: true },
            { contract: "TEEAttestationValidator.sol", method: "transferGovernance / acceptGovernance", stagedAtBlock0: true },
          ],
        },
        driverPackageStore: {
          stages: ["SUBMITTED", "CANARY", "CANONICAL", "SLASHED"],
          canaryMaxAllocationBps: 200,
          royaltySettlement: "pull-over-push",
          drivers: [
            { name: "MorphoYieldDriver", phase: 1, bytes: 1344, capPct: 1.4, role: "Idle USDG ERC-4626 yield with deposit caps & emergencyUnwind()" },
            { name: "UniswapStockSwapDriver", phase: 3, bytes: 2670, capPct: 2.7, role: "Gatekeeper + oraclePaused() + uiMultiplier() + slippage bounds" },
            { name: "LighterHedgeDriver", phase: 3, bytes: 2006, capPct: 2.0, role: "USDG _assetIndex=3 Lighter deposits + staleness haircuts" },
            { name: "SubAgentEscrowDriver", phase: 3, bytes: 2344, capPct: 2.4, role: "ERC-8004 gated sub-agent escrows + pull-over-push claims" },
          ],
        },
        creditBus: {
          maxLtvBps: 7000,
          liquidationLtvBps: 8500,
          oracleHeartbeatSec: 3600,
          requiresTeeBothParties: true,
          requiresGatekeeperNotarizedCollateral: true,
          settlement: "pull-over-push",
        },
        compiledContracts: [
          { name: "PrincipalRiskKernel", phase: "1", bytes: 9590, capPct: 9.8 },
          { name: "PrincipalEvolutionGovernor", phase: "5", bytes: 6026, capPct: 6.1 },
          { name: "PrincipalCreditBus", phase: "5", bytes: 4890, capPct: 5.0 },
          { name: "DriverPackageStore", phase: "5", bytes: 3944, capPct: 4.0 },
          { name: "NotarizedRegistry", phase: "1/5", bytes: 2913, capPct: 3.0 },
          { name: "UniswapStockSwapDriver", phase: "3", bytes: 2670, capPct: 2.7 },
          { name: "ERC8004IdentityRegistry", phase: "3/5", bytes: 2572, capPct: 2.6 },
          { name: "SubAgentEscrowDriver", phase: "3", bytes: 2344, capPct: 2.4 },
          { name: "TEEAttestationValidator", phase: "3/5", bytes: 2053, capPct: 2.1 },
          { name: "LighterHedgeDriver", phase: "3", bytes: 2006, capPct: 2.0 },
          { name: "ERC8004ValidationRegistry", phase: "5", bytes: 1565, capPct: 1.6 },
          { name: "PrincipalAccountFactory", phase: "5", bytes: 1484, capPct: 1.5 },
          { name: "MorphoYieldDriver", phase: "1", bytes: 1344, capPct: 1.4 },
          { name: "ERC8004ReputationRegistry", phase: "3", bytes: 1163, capPct: 1.2 },
        ],
        enclaveBootstrap: {
          script: "src/bootstrap/register-enclave.mjs",
          lighterSigningChainId: 466324,
          bootstrapApiKeyIndex: 4,
          chain4663Calls: ["validationRequest(uint256,bytes32,bytes32)", "submitVerifiedQuote(uint256,bytes32,bytes32,uint64)"],
        },
        note: "Live Arbitrum block height and asset count come from Robinhood Chain (4663) RPC / RHJ API. Phase 5 sovereign contracts are compiled and verified locally; mainnet genesis deployment has not yet been broadcast.",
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
