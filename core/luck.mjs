/**
 * FlawGate 4th Lens: Luck Surface Area Architect (`core/luck.mjs`)
 * Defines the 4th Lens (`luckArchitect`), `luckAutoOn` defaults, 3 contrasting starter directions
 * (`iconic`, `hiddenGem`, `wildcard`), and concrete verifiable `luckVectors` for all 16 domain packs.
 *
 * Pure ESM, zero runtime dependencies, zero `node:fs` imports - runs identically in
 * Node >=18, Cloudflare Workers, and browsers / Chrome Extensions.
 */

export const LUCK_AUTO_ON_PACKS = Object.freeze([
  'travel-planning',
  'career-business-bet',
  'negotiation-war-room',
  'deep-research',
  'health-fitness',
  'mens-shopping',
]);

export const LUCK_ANTI_CLICHE_RULE =
  'Ban generic cliches ("post in a group", "sit in a cafe"); weave >=2 distinct USER_EDGE_PROFILE traits + exact date/season energy into concrete verifiable moves [VERIFY] - never fabricate dates or venues.';

const RAW_LUCK_PACKS = {
  // -------------------------------------------------------------------------
  // Open-Ended / Life / Discovery Packs (`luckAutoOn: true`)
  // -------------------------------------------------------------------------
  'travel-planning': {
    luckAutoOn: true,
    luckArchitect: 'Serendipity & Local-Scene Luck Architect',
    starters: {
      iconic: 'Anchor 2-3 flagship bases with golden-hour timing and zero backtracking',
      hiddenGem: 'Secondary regional rail towns or border-hub bases 40-60 min off tourist circuits',
      wildcard: 'Build 1 unscheduled flex day + local craft/photo walk or diaspora community dinner',
    },
    luckVectors: [
      'Calendar/season-specific local craft scenes (boutique music/guitar shops, winter solstice recitals, camera clubs, independent film labs) [VERIFY]',
      'Warm diaspora/trade chapter intros (e.g. JITO, TiE, YPO, alumni) paired with a specific local communal dining or craft spot [VERIFY]',
      'Off-peak border-hub transit & card-forex arbitrage + 1 unscheduled golden-hour buffer per base [VERIFY]',
    ],
    qualitativeForks: [
      'Transit preference: 100% scenic rail vs. targeted car rental for remote mountain passes?',
      'Dietary & pacing style: strict vegetarian/Jain + early sunrise starts vs. flexible late evenings?',
      'Day-1 recovery vs. immediate transit: slow city decompression stop or straight into quiet nature?',
    ],
    compactAuditCue: 'date-specific local craft, warm intro, or transit arbitrage',
  },
  'career-business-bet': {
    luckAutoOn: true,
    luckArchitect: 'Asymmetric Distribution & Luck Architect',
    starters: {
      iconic: 'High-ticket B2B concierge pilot sold to 5-10 warm buyers before writing code',
      hiddenGem: 'Underserved boring vertical or regional niche where existing SaaS ignores local workflows',
      wildcard: 'Public teardown/free micro-tool wedge that pulls inbound founders & decision-makers to you',
    },
    luckVectors: [
      'Context-matched live teardowns: reply directly to 3 real public complaints on X/HN with a 10-second empirical fix & benchmark receipt [VERIFY]',
      'Passive piggyback distribution: submit PRs to official registries, awesome-* lists, and partner starter templates that compound while you are offline [VERIFY]',
      'Rare cross-world bridge: pair your engineering tool with offline founder/industrial owner tables (TiE, JITO, YPO, alumni) where zero competing dev tools appear [VERIFY]',
    ],
    qualitativeForks: [
      'Distribution first: do you already have 10 warm buyers on WhatsApp/LinkedIn or starting cold?',
      'Cash vs. upside: fast ₹/USD cashflow in 30 days or slower compounding software asset?',
      'Bandwidth ceiling: solo side-bet (<=10 hrs/wk) or full-time sprint?',
    ],
    compactAuditCue: 'warm chapter intros or public wedge',
  },
  'negotiation-war-room': {
    luckAutoOn: true,
    luckArchitect: 'Asymmetric Deal-Structure Luck Architect',
    starters: {
      iconic: 'Clean anchor + scoped deliverables + milestone payment protection',
      hiddenGem: 'Trade low-cost concessions (speed, case study, longer term) for cash/margin upside',
      wildcard: 'Reframe into performance kicker, advisory equity, or warm referral clause beyond the base fee',
    },
    luckVectors: [
      'Non-cash asymmetric clauses: named case-study rights, 2 executive warm intros, or performance upside kicker [VERIFY]',
      'Back-channel market benchmark check via peer founder/community chapter before countering [VERIFY]',
      'Expand the pie with phased pilot + automatic step-up rate to de-risk their yes [VERIFY]',
    ],
    qualitativeForks: [
      'Walk-away power: is your BATNA real cash today or do you need this deal closed this month?',
      'Relationship horizon: one-off transaction or multi-year partner where goodwill compounds?',
      'Counter-lever: prioritize headline price, faster payment terms, or scope/equity upside?',
    ],
    compactAuditCue: 'non-cash kicker or warm-intro clause',
  },
  'deep-research': {
    luckAutoOn: true,
    luckArchitect: 'Primary-Signal & Contrarian Edge Architect',
    starters: {
      iconic: 'Direct primary filings, audited financials, court dockets, and raw datasets',
      hiddenGem: 'Operator post-mortems, supplier/customer reviews, and obscure regional regulatory disclosures',
      wildcard: '15-minute cold outreach to 2 domain practitioners or ex-employees for ground-truth disconfirmation',
    },
    luckVectors: [
      'Direct cold DM/intro to 2 practitioners, niche subreddit/forum veterans, or trade chapter operators [VERIFY]',
      'Unindexed primary sources: patent filings, import/export manifests, local municipal/court portals [VERIFY]',
      'Steelman the exact opposite thesis via a contrarian subject-matter expert [VERIFY]',
    ],
    qualitativeForks: [
      'Decision at stake: capital allocation, product architecture, or public essay/reputation?',
      'Disconfirmation bar: what single primary data point would force you to abandon your thesis?',
    ],
    compactAuditCue: '2 practitioner DMs or raw filings',
  },
  'health-fitness': {
    luckAutoOn: true,
    luckArchitect: 'Habit-Environment & Longevity Luck Architect',
    starters: {
      iconic: 'Minimum-effective fundamentals: 7.5h sleep, 1.6g/kg protein, 3x progressive lifting, 8k steps',
      hiddenGem: 'Frictionless environment design: home/nearby gym, pre-logged protein staples, morning sunlight walk',
      wildcard: 'Social accountability upgrade: local run club, lifting partner, or racket-sport crew for compounding consistency',
    },
    luckVectors: [
      'Local morning run clubs, strength gyms, or racket-sport communities that turn cardio into social collisions [VERIFY]',
      'Preventive baseline bloodwork (ApoB, HbA1c, Vitamin D/B12, ferritin) via accredited local lab before stacking supps [VERIFY]',
      'Walk-and-talk 1:1 meetings or post-dinner neighborhood loops that add 3,000 effortless steps/day [VERIFY]',
    ],
    qualitativeForks: [
      'Primary bottleneck right now: sleep consistency, vegetarian/daily protein hit, or strength routine?',
      'Environment constraint: gym access + fixed schedule or frequent travel requiring hotel/bodyweight fallback?',
    ],
    compactAuditCue: 'local run/sport crew + baseline labs',
  },
  'mens-shopping': {
    luckAutoOn: true,
    luckArchitect: 'Quiet-Craft & Tailoring Arbitrage Architect',
    starters: {
      iconic: '100% natural-fiber capsule staples (linen/cotton/merino) in neutral, high-rotation cuts',
      hiddenGem: 'Direct heritage mills, regional craft clusters, and unbranded export-surplus fabrics tailored locally',
      wildcard: 'Buy deadstock/mill fabric by the meter and commission a master local tailor for bespoke fit at half retail',
    },
    luckVectors: [
      'Local master tailor + direct mill fabric (linen/chambray/tropical wool) beats designer logo markups 3x [VERIFY]',
      'Regional textile/craft hubs & off-season archive/sample sales for quiet-luxury materials [VERIFY]',
      'Single signature texture or proportion detail (collar roll, pleated drape) that elevates plain basics [VERIFY]',
    ],
    qualitativeForks: [
      'Climate & setting: hot-humid everyday rotation, cold travel capsule, or evening/boardroom?',
      'Build path: ready-to-wear off the rack today or direct mill fabric + local master tailor?',
      'Silhouette vibe: sharp structured minimal or relaxed architectural drape?',
    ],
    compactAuditCue: 'direct mill fabric + master tailor',
  },

  // -------------------------------------------------------------------------
  // Strict Financial / Quote Audits (`luckAutoOn: false`, opt-in via `luckMode: true`)
  // -------------------------------------------------------------------------
  'saas-vendor': {
    luckAutoOn: false,
    luckArchitect: 'Procurement Arbitrage & Leverage Architect',
    starters: {
      iconic: 'Right-size to active seats, cap annual uplift <=5%, strip auto-renewal & export fees',
      hiddenGem: 'Quarter-end rep timing + open-source/competitor quote for 25-40% discount leverage',
      wildcard: 'Startup/accelerator credits, annual prepay swap, or lightweight internal micro-tool replacement',
    },
    luckVectors: [
      'Quarter-end (last 5 business days of vendor fiscal quarter) pricing concessions + multi-quote leverage [VERIFY]',
      'Founder community/cloud-credit perks (AWS/GCP/founder chapters like TiE/YC/startup programs) for 50-90% yr-1 credits [VERIFY]',
      'Negotiate free data-export SLA and 90-day true-down seat flexibility in writing [VERIFY]',
    ],
    compactAuditCue: 'quarter-end quote or startup credits',
  },
  'home-loan-emi': {
    luckAutoOn: false,
    luckArchitect: 'Rate-Arbitrage & Prepayment Luck Architect',
    starters: {
      iconic: 'Shorter tenure (<=20y) with repo-linked floating rate and <=35% EMI-to-income cap',
      hiddenGem: 'Overdraft/offset home loan account (e.g. SBI Maxgain-style) to park idle liquidity tax-free',
      wildcard: 'Annual 1-extra-EMI prepayment rule + annual spread-reset negotiation against competing PSU/bank quotes',
    },
    luckVectors: [
      'Home-loan overdraft/offset facility to park emergency cash and cut effective interest without losing liquidity [VERIFY]',
      'Written competing bank sanction letter to force existing lender spread reduction at minimal conversion fee [VERIFY]',
      'Auto-route bonuses into 1 extra principal prepayment/yr to shave 4-6 years off tenure [VERIFY]',
    ],
    compactAuditCue: 'offset OD loan or bank rate reset',
  },
  'real-estate-residential': {
    luckAutoOn: false,
    luckArchitect: 'Off-Market & Micro-Location Luck Architect',
    starters: {
      iconic: 'OC-received resale flat with <=28% loading and verified RERA carpet rate',
      hiddenGem: 'Older well-maintained society with high UDS/carpet ratio, renovated cleanly for 20-30% lower ₹/carpet sqft',
      wildcard: 'Direct-owner or distressed/NRI resale via society noticeboards & local community networks (0% broker bloat)',
    },
    luckVectors: [
      'Direct society-member / community network (alumni, JITO/local chapters) off-market resale leads with zero builder hype [VERIFY]',
      'Upcoming metro/transit-corridor secondary pockets 1-2 stops away from hyped prime micro-markets [VERIFY]',
      'Sub-registrar recent sale-deed comps check to anchor counter-offer 10-15% below broker ask [VERIFY]',
    ],
    compactAuditCue: 'off-market society/chapter resale',
  },
  'job-offer-equity': {
    luckAutoOn: false,
    luckArchitect: 'Asymmetric Comp & Career-Surface Architect',
    starters: {
      iconic: 'Higher base cash + transparent 409A/cap-table disclosure + standard 12-mo cliff',
      hiddenGem: 'Negotiate extended post-termination exercise window (PTEW 5-10y) + early-exercise 83(b) / refreshers',
      wildcard: 'Scope/title + public-facing ownership + advisor/angel network exposure that multiplies next-move value',
    },
    luckVectors: [
      'Extended post-termination exercise window (7-10 yrs) turns illiquid options from golden handcuffs into real optionality [VERIFY]',
      'Back-channel 2 former employees + 1 investor/customer via LinkedIn/alumni network before signing [VERIFY]',
      'Negotiate signing bonus or 6-month performance cash step-up to offset unpriced paper equity [VERIFY]',
    ],
    compactAuditCue: 'extended PTEW or back-channel checks',
  },
  'llm-api-cost': {
    luckAutoOn: false,
    luckArchitect: 'Inference-Routing & Margin Luck Architect',
    starters: {
      iconic: 'Prompt caching + strict output token caps + deterministic pre-LLM validation',
      hiddenGem: 'Cascaded model routing: 80% traffic on cheap flash/mini tier, escalate only hard edge cases',
      wildcard: 'Batch API (50% off) for async jobs + startup cloud/API credit grants for 12-month zero-burn runway',
    },
    luckVectors: [
      'Startup API/cloud credit programs (Google Cloud, AWS Activate, OpenAI/Anthropic startup perks) [VERIFY]',
      'Async Batch API (typically 50% discount) + prompt prefix caching (50-90% input discount) [VERIFY]',
      'Hybrid deterministic pre-compute + tiny router model to cut reasoning-token burn 5-10x [VERIFY]',
    ],
    compactAuditCue: 'cascaded routing or 50% Batch API',
  },
  'land-plots': {
    luckAutoOn: false,
    luckArchitect: 'Corridor-Asymmetry & Title-Edge Architect',
    starters: {
      iconic: 'Clear NA-approved plot, >=30yr title trace, >=30ft paved road, minimal cash gap',
      hiddenGem: 'TP-scheme finalized peripheral pockets near approved industrial/ring-road nodes before retail hype',
      wildcard: 'Co-invest syndicate with trusted local developer/community operators who handle approvals & fencing',
    },
    luckVectors: [
      'Check published municipal TP-scheme / master-plan maps & ring-road gazettes directly before broker pitches [VERIFY]',
      'Local land-lawyer + community chapter referral for verified NA title search & distress/bank-auction comps [VERIFY]',
      'Corner or dual-road frontage plots command asymmetric liquidity and resale premium [VERIFY]',
    ],
    compactAuditCue: 'TP-scheme gazette or auction comps',
  },
  'real-estate-commercial': {
    luckAutoOn: false,
    luckArchitect: 'Tenant-Quality & Yield-Arbitrage Architect',
    starters: {
      iconic: 'Pre-leased Grade-A asset with blue-chip tenant, realistic net yield > FD + 2%, zero assured-return gimmicks',
      hiddenGem: 'Strata-free high-street corner or last-mile urban logistics/dark-store space with sticky local tenant',
      wildcard: 'Compare against liquid REITs/InvITs for zero-vacancy headache & instant liquidity at similar yield',
    },
    luckVectors: [
      'Direct tenant-led lease sourcing (clinics, banks, QSRs, specialty retail) via local business chapters [VERIFY]',
      'Benchmark net post-CAM yield directly against listed REITs/InvITs + sovereign debt before locking capital [VERIFY]',
      'Negotiate tenant-funded fit-out with longer lock-in + 5% annual escalation clause [VERIFY]',
    ],
    compactAuditCue: 'REIT yield check or direct tenant',
  },
  'investing-portfolio': {
    luckAutoOn: false,
    luckArchitect: 'Asymmetric Convexity & Tax-Edge Architect',
    starters: {
      iconic: 'Low-cost broad index core (<0.25% ER) + transparent debt sleeve matching drawdown tolerance',
      hiddenGem: 'Direct-plan index + tax-loss harvesting + automated SIP rebalancing during drawdowns',
      wildcard: 'Barbell structure: 90% ultra-boring low-fee core + <=10% capped high-conviction asymmetric sleeve',
    },
    luckVectors: [
      'Switch regular-plan/high-fee PMS to direct low-cost index funds to reclaim 1.5-2.5% compounding/yr [VERIFY]',
      'Annual tax-gain/loss harvesting within LTCG exemption limits for risk-free post-tax alpha [VERIFY]',
      'Keep dry-powder rebalance rule for >15% index drawdowns instead of chasing illiquid locked pitches [VERIFY]',
    ],
    compactAuditCue: 'direct index switch + tax-harvesting',
  },
  'gadgets-gear': {
    luckAutoOn: false,
    luckArchitect: 'Gear-Arbitrage & Resale-Floor Architect',
    starters: {
      iconic: 'Prev-gen flagship or open-box refurb at 25-35% off with 95% identical real-world performance',
      hiddenGem: 'Zero-subscription repairable/modular gear with strong secondary-market resale floor',
      wildcard: 'Rent/borrow for a weekend field test or buy Japan/duty-free/corporate-store arbitrage where warranty holds',
    },
    luckVectors: [
      'Manufacturer certified-refurbished, corporate/student store, or card-milestone portal stack for 15-30% off [VERIFY]',
      'Local enthusiast/photography forums & camera clubs for mint used gear with near-zero 2-yr depreciation [VERIFY]',
      'Weekend rental trial before committing to flagship camera/audio/wearable hardware [VERIFY]',
    ],
    compactAuditCue: 'refurb, hobby club used, or trial',
  },
  'cars-motorcycles': {
    luckAutoOn: false,
    luckArchitect: 'Total-Cost Arbitrage & Mobility Luck Architect',
    starters: {
      iconic: 'Clean 2-3yr certified pre-owned model post initial depreciation cliff + outside zero-dep insurance',
      hiddenGem: 'Month-end/quarter-end dealer inventory clearance + corporate/exchange bonus + external bank loan',
      wildcard: 'For <500 km/mo driving: chauffeur/cab + weekend enthusiast rental beats new-car depreciation by lakhs',
    },
    luckVectors: [
      'Cross-quote 3 dealers in final week of quarter/fiscal year + strip dealer insurance/handling bloat [VERIFY]',
      'Enthusiast owner clubs (Team-BHP / marque groups) for transparent single-owner pre-owned finds [VERIFY]',
      'Compare 5-yr TCO against chauffeured ride-hailing + curated road-trip rentals for low-km drivers [VERIFY]',
    ],
    compactAuditCue: 'quarter-end multi-dealer or club CPO',
  },
  // -------------------------------------------------------------------------
  // Tier 1: High-Stakes Frontier Packs (`v3.2.0`)
  // -------------------------------------------------------------------------
  'physics-engineering': {
    luckAutoOn: false,
    luckArchitect: 'First-Principles Experimental Shortcut Architect',
    starters: {
      iconic: 'Back-of-envelope dimensional & conservation sanity check before simulation',
      hiddenGem: 'Cheap tabletop / shadow-mode control experiment isolating the dominant noise term first',
      wildcard: 'Cross-domain analogy (e.g. error mitigation or passive damping) removing the hardest hardware bottleneck',
    },
    luckVectors: [
      'Run a 1-day benchtop control experiment on the worst-case boundary condition before ordering custom tooling [VERIFY]',
      'Consult an independent experimentalist outside your vendor chain to audit error bars and thermal drift [VERIFY]',
    ],
    compactAuditCue: 'benchtop boundary test or independent error-bar review',
  },
  'clinical-medicine': {
    luckAutoOn: false,
    luckArchitect: 'Prepared-Patient & Specialist Second-Opinion Architect',
    starters: {
      iconic: 'Bring written ARR/NNT, current medication list, and baseline labs to a board-certified specialist',
      hiddenGem: 'Request a structured second opinion from an academic teaching hospital before irreversible procedures',
      wildcard: 'Ask for repeat confirmatory testing and lifestyle/conservative baseline comparison alongside pharmacotherapy',
    },
    luckVectors: [
      'Bring a 1-page written timeline of symptoms, labs, and medications to double clinical consultation signal [VERIFY]',
      'Verify drug-drug interactions with an independent clinical pharmacist before starting any new stack [VERIFY]',
    ],
    compactAuditCue: 'written lab summary or academic second opinion',
  },
  'industrial-capex-qa': {
    luckAutoOn: false,
    luckArchitect: 'Plant-Floor Leverage & Qualification Architect',
    starters: {
      iconic: 'Tie final 20% milestone to passed SAT/OQ on real production samples with locked 5-yr spares pricing',
      hiddenGem: 'Run a 2-week paid pilot or OEM factory trial on your hardest defect SKU before issuing the PO',
      wildcard: 'Negotiate local engineer training + critical spares kit included inside CapEx to kill single-source downtime',
    },
    luckVectors: [
      'Call 2 existing plant QA heads running the exact machine model in your region (not vendor-cherry-picked references) [VERIFY]',
      'Lock 48-hour on-site SLA and spares cap into the PO before releasing advance payment [VERIFY]',
    ],
    compactAuditCue: 'unfiltered plant-head reference call or trial on real samples',
  },
  'scientific-rigor': {
    luckAutoOn: false,
    luckArchitect: 'Replication & Primary-Data Signal Architect',
    starters: {
      iconic: 'Inspect raw supplementary dataset, pre-registration protocol, and effect-size confidence intervals directly',
      hiddenGem: 'Email the first author for replication code or negative-control data to verify robustness fast',
      wildcard: 'Check independent meta-analyses and preregistered null trials before acting on a single flashy paper',
    },
    luckVectors: [
      'Check ClinicalTrials.gov / OSF pre-registration to see if the primary endpoint silently changed [VERIFY]',
      'Compare reported effect size against independent non-sponsored cohorts [VERIFY]',
    ],
    compactAuditCue: 'pre-registration check or independent cohort comparison',
  },
  'legal-contracts': {
    luckAutoOn: false,
    luckArchitect: 'Clean-Redline & Asymmetric Protection Architect',
    starters: {
      iconic: 'Cap liability at 12 months fees, exclude consequential damages, and carve out pre-existing IP',
      hiddenGem: 'Send a calm 3-bullet commercial term sheet before lawyers redline 40 pages',
      wildcard: 'Trade faster mutual onboarding or named logo rights for clean Net-30 payment and zero lock-in',
    },
    luckVectors: [
      'Anchor redlines to market-standard templates (YC SAFE / CommonPaper MSA) to cut legal billing weeks [VERIFY]',
      'Separate commercial deal points from boilerplate so executive sponsors approve faster [VERIFY]',
    ],
    compactAuditCue: 'market-standard redline or executive commercial summary',
  },
  'security-architecture': {
    luckAutoOn: false,
    luckArchitect: 'Resilience & Chaos-Drill Leverage Architect',
    starters: {
      iconic: 'Eliminate SPOF, lock least-privilege auth, and verify RTO fits inside monthly SLA downtime budget',
      hiddenGem: 'Run one live 30-minute backup restore & failover game day before signing enterprise SLAs',
      wildcard: 'Move heavy static/egress paths to zero-egress edge storage to slash cloud bills and blast radius together',
    },
    luckVectors: [
      'Schedule a quarterly 30-minute restore drill to verify backups work under real clock pressure [VERIFY]',
      'Add automated secret scanning and least-privilege CI checks before shipping to production [VERIFY]',
    ],
    compactAuditCue: 'live restore drill or zero-egress edge offload',
  },
  'emergency-crisis': {
    luckAutoOn: false,
    luckArchitect: 'Rescue-Visibility & Calm-Protocol Officer',
    starters: {
      iconic: 'Call emergency dispatch (112/1414/911) immediately, share live GPS pin, and stay immobile off cold ground',
      hiddenGem: 'Send 1 short SMS with GPS + jacket color + battery % (SMS goes through when voice drops)',
      wildcard: 'Cross skis/poles uphill in an X and keep phone warm inside inner pocket on Low Power Mode',
    },
    luckVectors: [
      'Use native satellite SOS / medical ID broadcast if cellular signal drops [VERIFY]',
      'Keep breathing steady and insulated off snow while rescuers lock onto your pin [VERIFY]',
    ],
    compactAuditCue: 'GPS SMS + uphill X visibility marker',
  },
  'astrophysics-aerospace': {
    luckAutoOn: false,
    luckArchitect: 'Mission-Trade & Astrodynamics Edge Architect',
    starters: {
      iconic: 'Verify Tsiolkovsky delta-v margin, staging mass fraction, and orbital drag lifetime first',
      hiddenGem: 'Check gravity-assist, rideshare injection, or electric propulsion trades before upsizing launch class',
      wildcard: 'Use open SPICE / NASA JPL Horizons ephemeris data to stress-test assumptions before hardware lock',
    },
    luckVectors: [
      'Validate trajectory against NASA JPL Horizons / GMAT open ephemeris before quoting mass margin [VERIFY]',
      'Audit RF link budget under worst-case rain fade and tumbling attitude [VERIFY]',
    ],
    compactAuditCue: 'JPL Horizons check or staging trade',
  },
};

const PACK_HEADINGS = Object.freeze({
  'travel-planning': {
    audit: ['Budget & Pace Breakdown', 'Trip Risks to Watch', 'Verdict & Cleanest Route', 'Local Serendipity Angle'],
    discovery: ['Budget & Season Reality', 'Three Ways to Do This Trip', 'Local & Off-Radar Angles', 'Quick Choices to Lock Your Route'],
    execute: ['Day Budget', 'Transit, Weather & Gear Prep', 'Hour-by-Hour Plan', 'Local Angles for Today'],
  },
  'mens-shopping': {
    audit: ['Cost-Per-Wear & Fabric Breakdown', 'Quality & Fit Watch-Outs', 'Verdict & Smartest Alternative', 'Craft & Tailoring Angle'],
    discovery: ['Budget, Climate & Fabric Baseline', 'Three Wardrobe Directions', 'Mill & Tailoring Angles', 'Quick Fit & Style Choices'],
    execute: ['Piece-by-Piece Budget', 'Fabric & Tailoring Notes', 'Exact Capsule Checklist', 'Quiet-Craft Upgrades'],
  },
  'career-business-bet': {
    audit: ['Downside & Break-Even Reality', 'Distribution & Execution Risks', 'Verdict & 14-Day Proof Move', 'Unfair Distribution Angle'],
    discovery: ['Time, Cash & Market Reality', 'Three Ways to Launch This', 'Unfair Distribution Moves', 'Quick Choices to Lock Your First Test'],
    execute: ['14-Day Budget & Time Split', 'Launch Bottlenecks to Avoid', 'Day-by-Day Execution Plan', 'Warm-Intro & Wedge Moves'],
  },
  'negotiation-war-room': {
    audit: ['Anchor, Gap & Leverage', 'Contract & Terms Watch-Outs', 'Verdict & Exact Counter Script', 'Non-Cash Upside Lever'],
    discovery: ['Leverage & BATNA Reality', 'Three Negotiation Plays', 'Creative Deal-Sweeteners', 'Quick Choices Before You Counter'],
    execute: ['Numbers & Walk-Away Floor', 'Pushback & Clause Prep', 'Call Agenda & Opening Script', 'Upside Clauses to Float'],
  },
  'deep-research': {
    audit: ['Source Quality & Evidence Check', 'Bias & Blind-Spot Watch-Outs', 'Verdict & Ground-Truth Read', 'Contrarian Primary Lead'],
    discovery: ['Evidence Baseline & Unknowns', 'Three Research Angles', 'Primary-Source Shortcuts', 'Quick Questions to Narrow the Scope'],
    execute: ['Scope & Evidence Bar', 'Source-Quality Watch-Outs', 'Step-by-Step Verification Plan', 'Direct Practitioner Leads'],
  },
  'health-fitness': {
    audit: ['Sleep, Protein & Training Check', 'Recovery & Habit Watch-Outs', 'Verdict & Core Routine Fix', 'Social & Environment Upgrade'],
    discovery: ['Current Baseline & Bottlenecks', 'Three Routine Directions', 'Habit & Community Upgrades', 'Quick Questions to Tailor Your Plan'],
    execute: ['Daily Targets (Sleep, Protein, Steps)', 'Recovery & Injury Watch-Outs', 'Weekly Schedule', 'Consistency & Community Moves'],
  },
  'saas-vendor': {
    audit: ['True 3-Year Cost & Seat Waste', 'Contract Clauses to Push Back On', 'Verdict & Negotiation Moves', 'Pricing Leverage Angle'],
    discovery: ['Spend & Usage Reality', 'Three Procurement Options', 'Vendor Leverage Moves', 'Quick Questions Before Renewal'],
    execute: ['Target Renewal Budget', 'Auto-Renewal & Lock-In Clauses', 'Renewal Negotiation Playbook', 'Credit & Quarter-End Angles'],
  },
  'home-loan-emi': {
    audit: ['EMI, Total Interest & Rate-Hike Stress', 'Loan Terms & Fee Watch-Outs', 'Verdict & Smarter Loan Structure', 'Interest-Saving Angle'],
    discovery: ['Affordability & Tenure Reality', 'Three Financing Paths', 'Offset & Prepayment Angles', 'Quick Choices to Lock Your Terms'],
    execute: ['Monthly EMI & Stress Buffer', 'Hidden Fee & Reset Clauses', 'Step-by-Step Sanction Checklist', 'Prepayment & Refinance Moves'],
  },
  'real-estate-residential': {
    audit: ['Carpet Area, Loading & True Yield', 'Legal, OC & Title Watch-Outs', 'Verdict & Counter-Offer Move', 'Off-Market Sourcing Angle'],
    discovery: ['Budget & Micro-Market Reality', 'Three Buying Approaches', 'Off-Market & Resale Angles', 'Quick Priorities to Filter Listings'],
    execute: ['All-In Landed Cost Breakdown', 'Legal & RERA Verification Steps', 'Site-Visit & Offer Playbook', 'Direct-Owner & Comp Moves'],
  },
  'job-offer-equity': {
    audit: ['Cash vs. Realistic Equity Value', 'Vesting, Dilution & Cap-Table Watch-Outs', 'Verdict & Counter-Ask Script', 'Career Optionality Lever'],
    discovery: ['Total Comp Reality', 'Three Offer-Negotiation Paths', 'High-Leverage Equity & Scope Asks', 'Quick Priorities Before You Respond'],
    execute: ['Cash & Risk-Adjusted Equity Summary', 'Questions for the Hiring Manager', 'Exact Counter-Offer Playbook', 'Back-Channel Diligence Moves'],
  },
  'llm-api-cost': {
    audit: ['Monthly Burn, Reasoning & Retry Tax', 'Token & Caching Bottlenecks', 'Verdict & Architecture Fix', 'Cost-Cutting Routing Angle'],
    discovery: ['Workload & Cost Baseline', 'Three Architecture Options', 'Caching, Batch & Credit Moves', 'Quick Constraints to Size the Stack'],
    execute: ['Target Monthly Spend', 'Latency & Retry Watch-Outs', 'Step-by-Step Optimization Plan', 'Startup Credits & Routing Wins'],
  },
  'land-plots': {
    audit: ['Landed Cost, Cash Gap & Exit Hurdle', 'NA, Title & Access-Road Watch-Outs', 'Verdict & Next Diligence Step', 'Corridor Sourcing Angle'],
    discovery: ['Capital & Liquidity Reality', 'Three Land-Buying Strategies', 'Master-Plan & Auction Angles', 'Quick Criteria to Filter Plots'],
    execute: ['All-In Purchase & Holding Cost', 'Title & Conversion Verification', 'Due-Diligence Sequence', 'Off-Market Corridor Checks'],
  },
  'real-estate-commercial': {
    audit: ['Net Yield After Vacancy, CAM & Tax', 'Lease & Assured-Return Watch-Outs', 'Verdict & Benchmark Check', 'Direct-Tenant & REIT Angle'],
    discovery: ['Yield vs. Risk-Free Reality', 'Three Commercial Plays', 'Tenant & Liquidity Alternatives', 'Quick Criteria to Lock Your Filter'],
    execute: ['Net Cashflow Breakdown', 'Lease & Fit-Out Clauses', 'Negotiation & Diligence Steps', 'REIT & Direct-Tenant Comps'],
  },
  'investing-portfolio': {
    audit: ['Post-Fee, Post-Tax Return vs. Index', 'Fee Drag, Lock-In & Concentration Risks', 'Verdict & Rebalance Move', 'Tax & Direct-Plan Angle'],
    discovery: ['Risk, Horizon & Fee Reality', 'Three Portfolio Structures', 'Tax-Efficiency & Core Upgrades', 'Quick Questions to Match Your Risk'],
    execute: ['Target Allocation Split', 'Tax, Exit-Load & Lock-In Checks', 'Step-by-Step Transition Plan', 'Rebalancing & Tax-Harvesting Rules'],
  },
  'gadgets-gear': {
    audit: ['3-Year Net Cost & Resale Reality', 'Subscription & Repair Watch-Outs', 'Verdict & Smartest Pick', 'Refurb & Used-Market Angle'],
    discovery: ['Budget & Use-Case Reality', 'Three Gear Directions', 'Refurb, Rental & Club Angles', 'Quick Choices to Pick the Right Spec'],
    execute: ['All-In 3-Year Cost', 'Warranty & Accessory Watch-Outs', 'Buying & Setup Checklist', 'Price-Arbitrage Moves'],
  },
  'cars-motorcycles': {
    audit: ['5-Year True Cost & Cost Per Km', 'Dealer Insurance & Depreciation Watch-Outs', 'Verdict & Counter-Quote Move', 'Pre-Owned & Timing Angle'],
    discovery: ['Usage, Depreciation & Loan Reality', 'Three Ownership Paths', 'Dealer-Timing & Club CPO Angles', 'Quick Priorities to Narrow Models'],
    execute: ['On-Road & 5-Year Budget', 'Dealer Add-On & Loan Checks', 'Showroom Counter-Quote Playbook', 'Quarter-End & CPO Moves'],
  },
});

const FALLBACK_HEADINGS = Object.freeze({
  audit: ['The Real Numbers', 'Key Risks to Watch', 'Verdict & Next Move', 'Hidden Upside Angle'],
  discovery: ['Reality Check & Constraints', 'Three Contrasting Directions', 'Overlooked Upside Angles', 'Quick Questions to Lock It In'],
  execute: ['Budget & Baseline', 'Practical Watch-Outs', 'Step-by-Step Plan', 'High-Upside Angles'],
});

export const LUCK_PACKS = Object.freeze(
  Object.fromEntries(
    Object.entries(RAW_LUCK_PACKS).map(([id, cfg]) => [
      id,
      Object.freeze({ ...cfg, headings: PACK_HEADINGS[id] || FALLBACK_HEADINGS }),
    ])
  )
);

const FALLBACK_LUCK_CONFIG = Object.freeze({
  luckAutoOn: false,
  luckArchitect: 'Asymmetric Luck Architect',
  starters: {
    iconic: 'Proven high-signal baseline path with clean unit economics',
    hiddenGem: 'Under-the-radar insider alternative avoiding mainstream markup/crowds',
    wildcard: 'Asymmetric low-downside move that expands network/serendipity surface area',
  },
  luckVectors: [
    'Leverage warm niche communities/chapters for off-market benchmarks & insider leads [VERIFY]',
    'Leave 15-20% unallocated margin/time for high-upside opportunistic pivots [VERIFY]',
  ],
  qualitativeForks: [
    'Risk tolerance: protect downside first or optimize for asymmetric upside?',
    'Time horizon & execution bandwidth: lock a lean 1-week move or build for 12+ months?',
  ],
  headings: FALLBACK_HEADINGS,
  compactAuditCue: 'warm chapter benchmark or upside angle',
});

/**
 * Retrieve Luck Architect config for a pack id (or clean fallback for custom declarative packs).
 *
 * @param {string} packId
 */
export function getLuckConfig(packId) {
  const key = String(packId || '').trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(LUCK_PACKS, key)) {
    return LUCK_PACKS[key];
  }
  return FALLBACK_LUCK_CONFIG;
}

/**
 * Resolve whether the 4th Lens (`Luck Architect`) is active for a given pack + options.
 *
 * Rules:
 * - Explicit `luckMode === true` -> ON
 * - Explicit `luckMode === false` -> OFF
 * - Auto (`luckMode === undefined`): ON iff `pack.luckAutoOn === true` AND NOT `sycophancyPressure`
 *
 * @param {string} packId
 * @param {object} [options]
 * @param {boolean} [options.luckMode]
 * @param {boolean} [options.sycophancyPressure=false]
 * @returns {boolean}
 */
export function resolveLuckMode(packId, options = {}) {
  if (options.luckMode === true) return true;
  if (options.luckMode === false) return false;
  if (options.sycophancyPressure) return false;
  return Boolean(getLuckConfig(packId).luckAutoOn);
}
