import discoveryProofHandler from "./_discovery-proof.mjs";
import stage0EligibilityHandler from "./_stage0-eligibility.mjs";
import survivalHandler from "./_survival.mjs";
import reputationHandler from "./_reputation.mjs";
import researchSandboxHandler from "./_research-sandbox.mjs";
import capitalMarketsHandler from "./_capital-markets.mjs";
import northStarHandler from "./_north-star.mjs";
import substrateHandler from "./_substrate.mjs";

export default async function handler(req, res) {
  const route = String(req.query?.route || "").trim();
  if (route === "discovery_proof") return discoveryProofHandler(req, res);
  if (route === "stage0_eligibility") return stage0EligibilityHandler(req, res);
  if (route === "survival") return survivalHandler(req, res);
  if (route === "reputation") return reputationHandler(req, res);
  if (route === "research_sandbox") return researchSandboxHandler(req, res);
  if (route === "capital_markets") return capitalMarketsHandler(req, res);
  if (route === "north_star") return northStarHandler(req, res);
  if (route === "substrate") return substrateHandler(req, res);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(404).json({ ok: false, error: "UNKNOWN_INTEL_ROUTE", route });
}
