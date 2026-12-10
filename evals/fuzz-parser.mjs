#!/usr/bin/env node
/**
 * FlawGate v2.3.0 16-Arena Parser & Distiller Fuzz Suite (`evals/fuzz-parser.mjs`)
 * Stress-tests messy real-world phrasings (WhatsApp chats, forwarded emails, currency slang,
 * negations, malformed inputs) across all 16 arenas to eliminate silent parser misses.
 */

import assert from 'node:assert/strict';
import { auditRawText, distillRawText, parseRawText, ENGINE_VERSION } from '../core/index.mjs';

const FUZZ_CASES = [
  // 1. saas-vendor
  { arena: 'saas-vendor', minExtracted: 3, text: 'Fwd: SaaS CRM renewal 50 seats $49/mo only 30 active seats, 10% annual uplift, 60 day auto-renew notice, $4000 export fee' },
  { arena: 'saas-vendor', minExtracted: 2, text: 'Vendor tool license 120 seats at $25/mo, 80 active users, 12% yearly hike, 90-day notice' },
  { arena: 'saas-vendor', minExtracted: 2, text: 'Annual SaaS contract 40 seats $79/mo, 22 active, $2500 data export fee' },
  // 2. job-offer-equity
  { arena: 'job-offer-equity', minExtracted: 2, text: 'Series B job offer $180k base salary, $120k ESOP options over 4 years, 12 month cliff, strike price $4, 409A $4.40' },
  { arena: 'job-offer-equity', minExtracted: 2, text: 'Startup CTO offer $210k cash, $250k equity grant, 35% dilution risk, 48 month vest' },
  { arena: 'job-offer-equity', minExtracted: 1, text: 'Evaluating RSU job offer $165k base, $80k equity/yr, 24 month cliff' },
  // 3. llm-api-cost
  { arena: 'llm-api-cost', minExtracted: 2, text: 'LLM API cost check: 500k requests/month, 2000 input tokens, 800 output tokens, $3/1M input, $15/1M output, 20% retry rate' },
  { arena: 'llm-api-cost', minExtracted: 2, text: 'OpenAI inference spend 100000 calls/mo, 1500 input tokens, 600 output tokens, 4x reasoning multiplier' },
  { arena: 'llm-api-cost', minExtracted: 1, text: 'Gemini API token bill $4500/mo on $10000 monthly budget, 0% prompt caching' },
  // 4. negotiation-war-room
  { arena: 'negotiation-war-room', minExtracted: 2, text: 'Client negotiation: offered $32000 vs my target $45000, BATNA is $38000, Net-60 payment terms' },
  { arena: 'negotiation-war-room', minExtracted: 2, text: 'Agency retainer counter-offer $6500/mo, walk-away BATNA $7000/mo, Net-90 invoice' },
  { arena: 'negotiation-war-room', minExtracted: 1, text: 'B2B vendor negotiation target $120k, their offer $95k, auto-renew clause' },
  // 5. career-business-bet
  { arena: 'career-business-bet', minExtracted: 3, text: 'Open-source CLI side project, 0 cash burn, ~8 hours build time, 5 warm early testers, developer adoption goal' },
  { arena: 'career-business-bet', minExtracted: 3, text: 'SaaS startup idea spending $15000 upfront cash, 20 hrs/wk, $490/yr per customer, 2 warm leads, Facebook ads' },
  { arena: 'career-business-bet', minExtracted: 2, text: 'Indie venture pre-mortem: 15 hours/week, upfront capital $5000, 12 warm buyers' },
  // 6. deep-research
  { arena: 'deep-research', minExtracted: 1, text: 'Fact-check industry report: 0 primary sources, 14 blog posts, funded by the vendor, 24 months old' },
  { arena: 'deep-research', minExtracted: 1, text: 'Deep research audit: 2 primary filings, 10 secondary articles, sponsor conflict of interest' },
  { arena: 'deep-research', minExtracted: 1, text: 'Due diligence study claims 40% lift, 1 peer-reviewed paper, 8 secondary blogs' },
  // 7. real-estate-residential
  { arena: 'real-estate-residential', minExtracted: 3, text: '3BHK flat 1.45cr 1850 sbu 1120 carpet rent 28k OC missing broker pushing hard' },
  { arena: 'real-estate-residential', minExtracted: 3, text: 'Ready resale 2BHK apartment Rs 95 lakhs, 1250 sqft SBU, 920 sqft carpet, rent 24000/mo, OC received' },
  { arena: 'real-estate-residential', minExtracted: 2, text: 'Buying 4BHK flat 3.2cr, 2900 sbu, 1750 carpet, under construction no OC' },
  // 8. home-loan-emi
  { arena: 'home-loan-emi', minExtracted: 3, text: 'Home loan 90L at 9.25% for 30 years, monthly take-home salary 1.6L, processing fee 1.5%' },
  { arena: 'home-loan-emi', minExtracted: 3, text: 'Housing loan 65 lakhs at 8.5% 15 year tenure, in-hand salary 2.4 lakhs/mo' },
  { arena: 'home-loan-emi', minExtracted: 2, text: 'Mortgage $450000 at 6.8% for 30yr, monthly take-home $9500' },
  // 9. land-plots
  { arena: 'land-plots', minExtracted: 2, text: 'Agricultural plot 80L, 4000 sqft, 20ft road access, NA conversion pending, 50% cash component' },
  { arena: 'land-plots', minExtracted: 2, text: 'NA residential plot 1.2cr, 3000 sqft, 40ft wide road, 35 year clear title' },
  { arena: 'land-plots', minExtracted: 1, text: 'Green belt land parcel Rs 60 lakhs, no NA conversion, circle rate gap 45%' },
  // 10. real-estate-commercial
  { arena: 'real-estate-commercial', minExtracted: 2, text: 'Commercial office 2.4cr, assured return 10% for 2 years, rent 95k/mo, vacancy 15%' },
  { arena: 'real-estate-commercial', minExtracted: 2, text: 'Pre-leased retail shop 1.8cr, monthly rent 1.1L, 8% yield claim, maintenance 12k/mo' },
  { arena: 'real-estate-commercial', minExtracted: 1, text: 'Commercial property 3cr with assured return guarantee, 6% net yield' },
  // 11. investing-portfolio
  { arena: 'investing-portfolio', minExtracted: 2, text: 'PMS fund pitch: 2.5% management fee, 20% performance fee, 35% single-stock concentration, 3 year lock-in' },
  { arena: 'investing-portfolio', minExtracted: 2, text: 'ULIP / AIF portfolio 1.8% expense ratio, expected 11% CAGR vs 12% Nifty index, 5yr lock-in' },
  { arena: 'investing-portfolio', minExtracted: 1, text: 'Investing 40% of net worth into one smallcap PMS charging 2.2% fee' },
  // 12. mens-shopping
  { arena: 'mens-shopping', minExtracted: 2, text: 'Designer overshirt Rs 18000, 65% polyester, wearing 12x/yr in hot humid climate' },
  { arena: 'mens-shopping', minExtracted: 2, text: 'Pure 100% linen shirt Rs 4200, 145 GSM, wearing 40 times/year, tailoring Rs 400' },
  { arena: 'mens-shopping', minExtracted: 2, text: 'Luxury jacket $650, 80% nylon synthetic, 10 wears per year' },
  // 13. travel-planning
  { arena: 'travel-planning', minExtracted: 2, text: '10 day Europe trip Zurich to Munich, 6 cities, budget Rs 4L, flights+hotels Rs 3.1L, peak December' },
  { arena: 'travel-planning', minExtracted: 2, text: '7 day Japan photography trip, 2 bases, budget $3500, flights $1200' },
  { arena: 'travel-planning', minExtracted: 1, text: '12-day Alps solo itinerary flying into Zurich Dec 22 out of Munich Jan 1' },
  // 14. gadgets-gear
  { arena: 'gadgets-gear', minExtracted: 2, text: 'Smart ring $399 + $7/mo subscription, sealed battery, previous gen costs $260' },
  { arena: 'gadgets-gear', minExtracted: 2, text: 'New mirrorless camera $2200, prev gen $1500, resale value 60% after 3 years' },
  { arena: 'gadgets-gear', minExtracted: 1, text: 'Hardware gadget Rs 65000 with Rs 999/mo mandatory cloud subscription' },
  // 15. cars-motorcycles
  { arena: 'cars-motorcycles', minExtracted: 2, text: 'Buying SUV Rs 24L on-road, driving 6000 km/yr, dealer insurance Rs 1.1L, 7 year car loan at 9.8%' },
  { arena: 'cars-motorcycles', minExtracted: 2, text: 'Motorcycle Rs 4.5L, 8000 km/year, 5yr ownership, extended warranty Rs 18000' },
  { arena: 'cars-motorcycles', minExtracted: 1, text: 'Luxury sedan $62000 driving 5000 km/yr with 84 month financing' },
  // 16. health-fitness
  { arena: 'health-fitness', minExtracted: 2, text: '78kg male, sleeping 5.5 hours/night, 55g protein/day, spending Rs 8500/mo on fat-burner supplements, 3000 steps' },
  { arena: 'health-fitness', minExtracted: 2, text: '72kg lifting 4x/week, 130g protein, 7.5 hours sleep, 9500 daily steps' },
  { arena: 'health-fitness', minExtracted: 1, text: 'Should I buy $180/mo testosterone booster stack when I sleep 5 hours and weigh 82kg?' },
];

const MALFORMED_INPUTS = [
  '',
  '   ',
  '🔥🚀💯',
  '1234567890',
  'null undefined NaN __proto__ constructor prototype',
  'a'.repeat(12000),
];

console.log(`=== FlawGate v${ENGINE_VERSION} 16-Arena Parser & Distiller Fuzz Suite (${FUZZ_CASES.length} cases) ===\n`);

let passed = 0;
let failed = 0;

for (let i = 0; i < FUZZ_CASES.length; i += 1) {
  const c = FUZZ_CASES[i];
  try {
    // 1. Direct messy parse
    const res = auditRawText(c.text, { arena: c.arena });
    assert.equal(res.ok, true, `auditRawText failed on ${c.arena}`);
    assert.ok(
      res.parsed.extractedCount >= c.minExtracted,
      `Expected >=${c.minExtracted} extractions on ${c.arena}, got ${res.parsed.extractedCount} for "${c.text}"`
    );

    // 2. Wrapped in realistic noisy forwarded email + WhatsApp bloat -> distill must preserve 100% numbers
    const noisy = [
      'From: broker@example.com',
      'Subject: Re: Urgent update',
      '[12/10/26, 9:41 PM] Broker: Messages and calls are end-to-end encrypted.',
      `[12/10/26, 9:42 PM] Broker: ${c.text}`,
      `[12/10/26, 9:43 PM] Broker: ${c.text}`,
      'Best regards,',
      'Rahul Sharma',
      'Sent from my iPhone',
      'This email and any attachments are confidential and intended solely for the recipient.',
    ].join('\n');

    const distilled = distillRawText(noisy);
    assert.equal(distilled.numbersPreserved, true, `Distiller dropped numbers on ${c.arena}`);
    assert.ok(distilled.savedPct >= 20, `Expected >=20% distillation savings on noisy wrapper, got ${distilled.savedPct}%`);
    const afterDistill = auditRawText(distilled.distilledText, { arena: c.arena });
    assert.equal(afterDistill.ok, true);
    assert.ok(
      afterDistill.parsed.extractedCount >= c.minExtracted,
      `Distilled text lost extractions on ${c.arena}`
    );

    passed += 1;
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  [${i + 1}] ${c.arena}: ${err.message}`);
  }
}

for (const bad of MALFORMED_INPUTS) {
  try {
    const p = parseRawText(bad);
    assert.equal(typeof p, 'object');
    const d = distillRawText(bad);
    assert.equal(d.ok, true);
    passed += 1;
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  malformed input: ${err.message}`);
  }
}

console.log(`Summary: ${passed} passed, ${failed} failed across all 16 arenas + malformed inputs + lossless distiller invariants.`);
if (failed > 0) process.exitCode = 1;
