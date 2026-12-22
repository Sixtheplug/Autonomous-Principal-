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

    return res.status(404).json({ error: "UNKNOWN_ROUTE", route });
  } catch (err) {
    return res.status(502).json({
      error: "UPSTREAM_DATA_ERROR",
      message: String(err?.message || err),
    });
  }
}
