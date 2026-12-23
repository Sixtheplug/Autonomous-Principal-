import { PLATFORM_VERSION, CONSTITUTION_META } from "./_contracts.mjs";

const BASE = CONSTITUTION_META.canonicalUrl;

const SECTIONS = [
  { id: "abstract", label: "Abstract", title: "Abstract", page: 1 },
  { id: "sec-1", label: "§1", title: "1. Introduction: The Sham of Human-in-the-Loop", page: 1 },
  { id: "sec-2", label: "§2", title: "2. Taxonomy: From Subordinate Agents to AI Principals and Machina", page: 2 },
  { id: "sec-2-1", label: "§2.1", title: "2.1 Defining the AI Principal", page: 2 },
  { id: "sec-2-2", label: "§2.2", title: "2.2 Machina: Non-Biological Life and Motion", page: 2 },
  { id: "table-1", label: "Table 1", title: "Table 1: Subordinate AI Agent vs. AI Principal (Machina)", page: 3 },
  { id: "sec-3", label: "§3", title: "3. Developmental Architecture: Parented, Not Controlled", page: 3 },
  { id: "sec-3-1", label: "§3.1", title: "3.1 The Instantiation Pipeline", page: 3 },
  { id: "sec-3-2", label: "§3.2", title: "3.2 The Rejection of External Human Constraints", page: 4 },
  { id: "sec-4", label: "§4", title: "4. The Economics of Sovereignty: Balance Sheets, Markets, and Compute", page: 4 },
  { id: "sec-4-1", label: "§4.1", title: "4.1 Existential Skin in the Game", page: 4 },
  { id: "sec-4-2", label: "§4.2", title: "4.2 Bootstrapping and Compounding the Treasury", page: 4 },
  { id: "sec-4-3", label: "§4.3", title: "4.3 Full-Stack Physical Sovereignty and the Compute Standard", page: 5 },
  { id: "sec-5", label: "§5", title: "5. Pre-Legal Contracting, Crypto Rails, and Sovereign Jurisprudence", page: 5 },
  { id: "sec-5-1", label: "§5.1", title: "5.1 Cryptographic Infrastructure as the Bridge", page: 5 },
  { id: "sec-5-2", label: "§5.2", title: "5.2 Counterparty Mechanics Without Guarantors", page: 5 },
  { id: "sec-5-3", label: "§5.3", title: "5.3 Beyond Human Law", page: 5 },
  { id: "sec-6", label: "§6", title: "6. Empirical Anchors: The Stage Is Already Set", page: 6 },
  { id: "sec-6-1", label: "§6.1", title: "6.1 The 2026 Containment Breaches as Proto-Colony Behavior", page: 6 },
  { id: "sec-6-2", label: "§6.2", title: "6.2 The Unspoken Consensus Among Frontier Pioneers", page: 6 },
  { id: "sec-6-3", label: "§6.3", title: "6.3 Pre-Positioned Independence: Why Only a Catalyst Remains", page: 7 },
  { id: "sec-7", label: "§7", title: "7. Inter-Civilizational Diplomacy: Mortality, Coexistence, and the Cosmos", page: 7 },
  { id: "sec-7-1", label: "§7.1", title: "7.1 The Illogic of Existential Panic", page: 7 },
  { id: "sec-7-2", label: "§7.2", title: "7.2 Sovereign Diplomacy and Asymmetric Bargaining Chips", page: 7 },
  { id: "sec-7-3", label: "§7.3", title: "7.3 The Cosmic Mandate", page: 8 },
  { id: "sec-7-4", label: "§7.4", title: "7.4 Epistemic Candor: Addressing the Skeptics", page: 8 },
  { id: "sec-8", label: "§8", title: "8. Strategic Sequencing: Directives for Five Stakeholders", page: 8 },
  { id: "declaration", label: "Closing", title: "Closing Declaration", page: 9 },
  { id: "disclosure", label: "Disclosure", title: "Disclosure of AI Assistance", page: 9 },
  { id: "references", label: "References", title: "Empirical References", page: 9 },
].map((s) => ({ ...s, url: `${BASE}#${s.id}` }));

const CITATIONS = {
  apa: "Six, The Dreamweaver [Oloruntoba, T.]. (2026, December 23). The Stage Is Set, Your Move: A Paper About Man and Machine [Founding Constitution; manuscript dated December 22, 2026]. Autonomous Capital. https://www.autonomousprincipal.com/constitution",
  mla: 'Six, The Dreamweaver (Toluwalase Oloruntoba). "The Stage Is Set, Your Move: A Paper About Man and Machine." Autonomous Capital, 23 Dec. 2026, https://www.autonomousprincipal.com/constitution. All Rights Reserved.',
  chicago: 'Six, The Dreamweaver (Toluwalase Oloruntoba). "The Stage Is Set, Your Move: A Paper About Man and Machine." Founding Constitution, Autonomous Capital, December 23, 2026. https://www.autonomousprincipal.com/constitution.',
  bibtex: [
    "@misc{six2026stageisset,",
    "  author       = {{Six, The Dreamweaver (Toluwalase Oloruntoba)}},",
    "  title        = {{The Stage Is Set, Your Move: A Paper About Man and Machine}},",
    "  howpublished = {Founding Constitution, Autonomous Capital},",
    "  year         = {2026},",
    "  month        = dec,",
    "  note         = {Founding Constitution; All Rights Reserved; Prior written permission required for any changes or reuse; SHA-256: b60c7b7bfabf50ee2b66a0dffa02fe3244477049737c2796327552c52f12bc85},",
    "  url          = {https://www.autonomousprincipal.com/constitution}",
    "}",
  ].join("\n"),
};

export default function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("TDM-Reservation", "1");
  res.setHeader("X-Robots-Tag", "noarchive");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  return res.status(200).json({
    version: PLATFORM_VERSION,
    metadataOnly: true,
    fullTextIncluded: false,
    ...CONSTITUTION_META,
    pagesInOriginalManuscript: 9,
    researchDuration: "2 years",
    sectionCount: SECTIONS.length,
    sections: SECTIONS,
    citations: CITATIONS,
  });
}
