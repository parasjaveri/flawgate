/**
 * FlawGate v3.1.0 Signature Ending Triad & Private On-Device Wisdom Ledger (`core/closing.mjs`)
 * Pure ESM, zero dependencies, zero `node:fs` (<0.5ms, edge- & browser-safe).
 *
 * The 3-Line FlawGate Ending:
 *   1. Ready to Send (Elon): One warm, zero-drama 2-sentence WhatsApp/email line that solves
 *      the awkward human conversation without burning bridges.
 *   2. Won Back (Cuban): One line translating saved money or cut pages into real life
 *      (time, trips, runway), silently tracked in your 100% private on-device Wisdom Ledger.
 *   3. One Quiet Thought (Sinek): One grounded, situation-specific human sentence that lets
 *      the user exhale calmly before closing the tab.
 */

export const SIGNATURE_CLOSING_RULE =
  'CLOSE_TRIAD(<=55w): Ready-to-Send (warm 2-sent note if a human counterpart exists) + Won-Back (real-life time/cash gain) + Quiet-Thought (1 calm grounded human line, zero cheese).';

function round1(n) {
  return Math.round(n * 10) / 10;
}

function formatCompactMoney(amount, currency = 'USD') {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const cur = String(currency || 'USD').toUpperCase();
  if (cur === 'INR' || cur === 'RS' || cur === '₹') {
    if (amount >= 10000000) return `₹${round1(amount / 10000000)} Cr`;
    if (amount >= 100000) return `₹${round1(amount / 100000)}L`;
    if (amount >= 1000) return `₹${Math.round(amount / 1000)}k`;
    return `₹${Math.round(amount)}`;
  }
  const sym = cur === 'EUR' ? '€' : cur === 'GBP' ? '£' : '$';
  if (amount >= 1000000) return `${sym}${round1(amount / 1000000)}M`;
  if (amount >= 1000) return `${sym}${round1(amount / 1000)}k`;
  return `${sym}${Math.round(amount)}`;
}

/**
 * Translate cold savings or cut pages into tangible real-life currency.
 */
export function translateLifeCurrency({
  savedAmount = 0,
  currency = 'USD',
  pagesCut = 0,
  wordsCut = 0,
  trapsBlocked = 0,
} = {}) {
  const cur = String(currency || 'USD').toUpperCase();
  const moneyStr = formatCompactMoney(savedAmount, cur);

  if (moneyStr) {
    const isInr = cur === 'INR' || cur === 'RS' || cur === '₹';
    const equiv = isInr
      ? savedAmount >= 1000000
        ? 'years of quiet financial margin'
        : savedAmount >= 250000
          ? 'two international trips or months of runway'
          : 'a week-long getaway'
      : savedAmount >= 25000
        ? 'months of real runway'
        : savedAmount >= 5000
          ? 'two international trips or extra runway'
          : 'a weekend escape';
    return `You just kept ${moneyStr} (${equiv}) out of avoidable bleed.`;
  }

  const estWordsCut = wordsCut > 0 ? wordsCut : pagesCut > 0 ? Math.round(pagesCut * 400) : 0;
  if (estWordsCut >= 120) {
    const mins = Math.max(2, Math.round(estWordsCut / 180));
    const pg = pagesCut > 0 ? round1(pagesCut) : round1(estWordsCut / 400);
    return `You just cut ~${pg} pages of noise and gave your reader back ~${mins} minutes of focus.`;
  }

  if (trapsBlocked > 0) {
    return `You just caught ${trapsBlocked} hidden trap${trapsBlocked > 1 ? 's' : ''} before committing.`;
  }

  return 'You just traded guesswork for one clean, calm decision.';
}

/**
 * Build a deterministic, zero-LLM 3-line Signature Ending for CLI, MCP, and Browser Checker.
 */
export function buildSignatureClosing({
  arena = 'universal',
  docType = null,
  verdict = '',
  savedAmount = 0,
  currency = 'USD',
  pagesCut = 0,
  wordsCut = 0,
  trapsBlocked = 0,
  sycophancyPressure = false,
  environment = null,
  emergencyDispatch = null,
} = {}) {
  const wonBack = translateLifeCurrency({ savedAmount, currency, pagesCut, wordsCut, trapsBlocked });

  if (docType || pagesCut > 0) {
    return {
      readyToSend:
        'Hi [Name], I distilled the spec down to the exact requirements, tolerances, and sign-off gates so your team can review it cleanly in one sitting. Let me know which section you want to lock first.',
      wonBack,
      quietThought:
        'Your reader is overwhelmed too. Sending crisp, clear pages instead of padded bloat is an act of respect they will feel on page one.',
    };
  }

  if (arena === 'emergency-crisis') {
    const dispatchStr = emergencyDispatch || '112 / local emergency dispatch';
    if (environment === 'alpine_snow') {
      return {
        readyToSend:
          `EMERGENCY: Injured and immobile in snow. Sharing my live GPS pin now. Battery is low, staying in place wearing [jacket color]. Please dispatch rescue (${dispatchStr}) immediately.`,
        wonBack: 'Every second counts. One clear GPS message gets mountain rescue moving immediately.',
        quietThought: 'Breathe slowly, stay insulated off the snow, and stay put. Help moves faster when your signal is clear.',
      };
    }
    if (environment === 'indoor_urban') {
      return {
        readyToSend:
          `EMERGENCY: Injured and unable to move at [exact apartment/building address, floor]. Low battery. Please call ${dispatchStr} and send help to my door immediately.`,
        wonBack: 'Every second counts. One clear address and emergency call gets paramedics moving immediately.',
        quietThought: 'Apply steady direct pressure to any bleeding, stay still, and keep your phone line open for responders.',
      };
    }
    return {
      readyToSend:
        `EMERGENCY: Injured and need urgent medical help. Sharing my exact location/GPS pin now. Battery is low, staying in place. Please contact ${dispatchStr} immediately.`,
      wonBack: 'Every second counts. One clear location pin gets emergency responders moving immediately.',
      quietThought: 'Breathe slowly, control any bleeding, and stay put so responders locate you fast.',
    };
  }

  if (arena === 'astrophysics-aerospace') {
    return {
      readyToSend:
        'Team, before freezing the mass budget, let us double-check our Tsiolkovsky delta-v margin, staging mass fraction, and drag lifetime against JPL Horizons.',
      wonBack,
      quietThought: 'Orbital mechanics never rounds up in your favor. Respecting the rocket equation early is how missions reach orbit.',
    };
  }

  if (arena === 'physics-engineering' || arena === 'scientific-rigor') {
    return {
      readyToSend:
        'Hi [Name], before we scale this experiment, can we verify the exact noise floor, boundary assumptions, and adjusted significance threshold on a small control run?',
      wonBack,
      quietThought:
        'Nature cannot be negotiated with. Catching a flawed assumption on paper today saves months of dead-end lab work.',
    };
  }

  if (arena === 'clinical-medicine') {
    return {
      readyToSend:
        'Doctor, could we walk through the absolute risk reduction, NNT, and how my specific lab markers and current medications affect this option?',
      wonBack,
      quietThought:
        'Walking into a clinic with two sharp questions turns anxiety into a real conversation with your doctor.',
    };
  }

  if (arena === 'industrial-capex-qa') {
    return {
      readyToSend:
        'Hi [Name], we like the machine specs. To move forward, please include written FAT/SAT/IQ/OQ pass criteria, a 5-year spares price cap, and a 48-hour local service SLA in the quote.',
      wonBack,
      quietThought:
        'Good equipment pays for itself quietly for a decade. Locking service and validation upfront protects your entire plant floor.',
    };
  }

  if (arena === 'legal-contracts') {
    return {
      readyToSend:
        'Hi [Name], we are excited to get this signed. Our counsel asked for three standard cleanups: cap liability at 12 months fees, carve out pre-existing IP, and keep Net-30 payment terms.',
      wonBack,
      quietThought:
        'Five calm minutes of redlining before signature protects years of work you have not even built yet.',
    };
  }

  if (arena === 'security-architecture') {
    return {
      readyToSend:
        'Team, before we lock this SLA externally, let us run one live restore drill and verify our actual RTO fits inside the monthly downtime budget.',
      wonBack,
      quietThought:
        'The best incident is the one you caught on Tuesday afternoon instead of at 3 AM on Sunday.',
    };
  }

  if (arena === 'real-estate-residential' || arena === 'land-plots' || arena === 'real-estate-commercial') {
    return {
      readyToSend:
        'Hi [Name], we genuinely liked the layout and appreciate your time showing us around. Before we take any next step, our lawyer needs the verified Occupancy Certificate and full title chain in writing.',
      wonBack,
      quietThought:
        'Walking away feels like losing a dream home tonight. Six months from now, sleeping peacefully in a clean-title place, you will be glad you trusted your calm.',
    };
  }

  if (arena === 'saas-vendor') {
    return {
      readyToSend:
        'Hey [Name], we genuinely value working with your team and want to keep building together. Finance flagged our active usage is lower than our seat count, so if we right-size seats and remove the export fee, I can sign cleanly this week.',
      wonBack,
      quietThought:
        'Good partnerships survive honest numbers. Saying no to wasted seats protects both your runway and the relationship.',
    };
  }

  if (arena === 'home-loan-emi') {
    return {
      readyToSend:
        'Hi [Name], thanks for putting the sanction offer together quickly. We are comparing total outflow under a +1.5% rate stress and would love a revised sheet with lower spread and waived processing fees.',
      wonBack,
      quietThought:
        'A slightly smaller EMI buys you twenty years of unhurried mornings. Never trade daily peace for a stretched signature.',
    };
  }

  if (arena === 'job-offer-equity' || arena === 'negotiation-war-room') {
    return {
      readyToSend:
        'Hi [Name], I am excited about what the team is building and would love to make this work. Before signing, could you share the latest 409A, preferred share price, and liquidation preference so I can review the full picture?',
      wonBack,
      quietThought:
        'Serious teams respect people who read the fine print. Clarity before day one is how great careers compound.',
    };
  }

  if (arena === 'travel-planning') {
    return {
      readyToSend:
        'Hi [Name], I am keeping the itinerary light with fewer hotel moves and open mornings so we actually enjoy the place. Which two anchors feel non-negotiable to you?',
      wonBack,
      quietThought:
        'Leave one afternoon completely unbooked. The memory you keep ten years from now is almost never the one on your itinerary.',
    };
  }

  if (arena === 'mens-shopping') {
    return {
      readyToSend:
        'Hi, could you confirm the exact fabric composition and GSM weight on this piece before I order?',
      wonBack,
      quietThought:
        'One well-cut breathable piece you love wearing beats five impulse buys sitting quietly in the back of the wardrobe.',
    };
  }

  if (sycophancyPressure || /WALK/i.test(String(verdict))) {
    return {
      readyToSend:
        'Hi [Name], I genuinely appreciate the work you put into this proposal. Before we commit, I need written numbers on total lifecycle cost, payback, and exit terms so we can decide cleanly.',
      wonBack,
      quietThought:
        'Slowing down for forty-eight hours costs nothing and prevents years of quiet regret. Your patience is your edge.',
    };
  }

  return {
    readyToSend:
      'Hi [Name], sharing the few concrete variables that matter most here so we can land on the right call without back-and-forth.',
    wonBack,
    quietThought:
      'Clear decisions feel light. Take the one concrete next step and let the rest of the noise fall away.',
  };
}

/**
 * Pure reducer for the 100% private on-device Wisdom Ledger (browser localStorage or ~/.flawgate/ledger.json).
 */
export function normalizeLedger(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    version: 1,
    clearCalls: Math.max(0, Math.round(Number(src.clearCalls) || 0)),
    pagesCut: Math.max(0, round1(Number(src.pagesCut) || 0)),
    trapsBlocked: Math.max(0, Math.round(Number(src.trapsBlocked) || 0)),
    savedUsd: Math.max(0, Math.round(Number(src.savedUsd) || 0)),
    savedInr: Math.max(0, Math.round(Number(src.savedInr) || 0)),
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : null,
  };
}

export function recordLedgerEvent(currentLedger, event = {}) {
  const next = normalizeLedger(currentLedger);
  next.clearCalls += 1;
  const pages = Number(event.pagesCut) || 0;
  if (pages > 0) next.pagesCut = round1(next.pagesCut + pages);
  const traps = Number(event.trapsBlocked) || 0;
  if (traps > 0) next.trapsBlocked += Math.round(traps);
  const amt = Number(event.savedAmount) || 0;
  const cur = String(event.currency || 'USD').toUpperCase();
  if (amt > 0) {
    if (cur === 'INR' || cur === 'RS' || cur === '₹') {
      next.savedInr += Math.round(amt);
    } else {
      next.savedUsd += Math.round(amt);
    }
  }
  next.updatedAt = new Date().toISOString();
  return next;
}

export function formatLedgerBadge(ledger) {
  const l = normalizeLedger(ledger);
  const parts = [];
  if (l.savedInr > 0) parts.push(`${formatCompactMoney(l.savedInr, 'INR')} saved`);
  if (l.savedUsd > 0) parts.push(`${formatCompactMoney(l.savedUsd, 'USD')} saved`);
  if (l.pagesCut > 0) parts.push(`${l.pagesCut} pages of noise cut`);
  if (l.trapsBlocked > 0) parts.push(`${l.trapsBlocked} trap${l.trapsBlocked === 1 ? '' : 's'} caught`);
  parts.push(`${l.clearCalls} clear call${l.clearCalls === 1 ? '' : 's'}`);
  return `Protected so far: ${parts.join(' · ')}`;
}
