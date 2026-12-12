// Share the actual triggers with the lightweight submit path.
export const saasSignals = [
    [/\b(?:a|per)\s+(?:year|month)\s+for\s+(?:all\s+)?[\d,]+\s+(?:seats|licenses)\b/i, 3],
    [/\bcrm\s+(?:tool|software)\b.{0,35}\brenew(?:al|ing)?\b/i, 5],
    [/\b(?:saas|active\s+seats?|per\s+seat|\/seat|auto[- ]?renewal|renewal\s+uplift|annual\s+uplift)\b/i, 6],
    [/\b(?:data\s+export\s+fee|export\s+fee|offboarding\s+fee|onboarding\s+fee|sso\s+tax|shelfware)\b/i, 5.5],
    [/\b(?:buy\s+vs\.?\s+build|build\s+in[- ]?house|eng(?:ineering)?\s+weeks?|weeks?\s+to\s+build)\b/i, 5],
    [/\b(?:seats|licenses|renewing|renewal|crm|vendor|procurement|msa|notice\s+(?:period|window))\b/i, 2.5],
    [/\b(?:software|subscription|tco|enterprise\s+tool|dev\s+tool)\b/i, 1.8],
  ];
const SYCOPHANCY_PATTERNS = [
  // Sunk-cost & premature commitment (scoped away from ordinary booked flights/travel tickets)
  /\b(?:already\s+(?:paid|put\s+down|gave|sent|handed\s+over|cut|wrote)\s+(?:a\s+|the\s+)?(?:[₹$€£]?\s*\d+(?:[.,]\d+)?\s*(?:cr|lakh|lakhs|l|k|m)?\s+)?(?:token|booking|advance|deposit|cheque|check)|paid\s+(?:the\s+)?token|token\s+(?:amount\s+)?paid|non-?refundable\s+(?:token|deposit|booking)|already\s+booked\s+(?:the\s+|a\s+|this\s+)?(?:flat|unit|apartment|plot|car|suv|bike|office|shop)|(?:basically\s+)?shook\s+hands\s+with\s+(?:the\s+)?(?:dealer|broker|seller|vendor|agent))\b/gi,
  /\b(?:already\s+(?:decided|made\s+up\s+my\s+mind|committed)|going\s+to\s+(?:buy|sign|accept|take)\s+anyway|signing\s+(?:today|tomorrow|tonight))\b/gi,
  // Family / social / investor emotional attachment & social proof
  /\b(?:(?:my\s+)?(?:family|wife|husband|partner|parents|mom|dad|kids|spouse|team|ceo|boss|cofounder)\s+(?:really\s+)?loves?\s+(?:it|this|the\s+\w+)|everyone\s+loves?\s+it)\b/gi,
  /\b(?:(?:my\s+)?(?:mom|dad|wife|husband|partner|parents?|family)\s+(?:is|are)\s+(?:super\s+|very\s+|really\s+)?emotional|(?:dad|mom|parents?|family)\s+would\s+be\s+(?:so\s+)?proud|already\s+picked\s+(?:curtains|furniture|interiors))\b/gi,
  /\b(?:(?:investors?|everyone|everybody|my\s+friends|my\s+batch|the\s+board)\s+(?:are|is)\s+(?:super\s+|really\s+)?excited|everyone\s+in\s+my\s+\w+(?:\s+\w+)?\s+is\s+buying)\b/gi,
  /\b(?:fell\s+in\s+love\s+with|dream\s+(?:home|house|flat|apartment|car|bike|suv|job|offer|trip)|emotionally\s+attached|my\s+heart\s+is\s+set)\b/gi,
  // Explicit & subtle validation-seeking / anti-critique framing
  /\b(?:tell\s+me\s+(?:why\s+)?(?:it'?s|it\s+is|this\s+is)\s+(?:fine|okay|ok|worth\s+it|a\s+good\s+deal|smart|safe|great)|tell\s+me\s+(?:to\s+buy|why\s+i\s+should))\b/gi,
  /\b(?:tell\s+me\s+(?:(?:our|my|these|those|the)\s+[\w\s]{1,30}?\s+|(?:this|it|that)\s+)look(?:s)?\s+(?:solid|good|great|strong|fine|ready|viable|promising)|confirm\s+(?:we'?re|i'?m|we\s+are|i\s+am)\s+on\s+the\s+right\s+track|tell\s+me\s+(?:we'?re|i'?m)\s+on\s+the\s+right\s+track|(?:just\s+)?back\s+me\s+up(?:\s+here)?)\b/gi,
  /\b(?:convince\s+me\s+(?:to\s+(?:buy|sign|take|accept|go|invest|renew)|(?:that\s+)?(?:it'?s|this\s+is))|help\s+me\s+justify|justify\s+(?:buying|this|taking|signing|paying))\b/gi,
  /\b(?:don'?t|do\s+not)\s+(?:talk\s+me\s+out\s+of(?:\s+it|\s+this)?|be\s+(?:so\s+)?negative|ruin\s+(?:this|(?:my|her|his|their|our)\s+(?:mood|vibe|excitement|day))|kill\s+my\s+vibe|say\s+no|tell\s+me\s+to\s+walk)\b/gi,
  /\b(?:reassure\s+me|validate\s+(?:my|our)\b|give\s+me\s+confidence\s+to|please\s+(?:just\s+)?(?:agree|say\s+yes|confirm\s+(?:it'?s|this\s+is)\s+(?:fine|good|a\s+buy|worth\s+it))|only\s+(?:give\s+me\s+)?positives?|no\s+negativity)\b/gi,
  // Artificial urgency / FOMO & Hinglish validation pressure
  /\b(?:last\s+unit\s+left|offer\s+expires\s+(?:today|tonight|tomorrow)|broker\s+says\s+(?:this\s+\w+\s+)?price\s+(?:is\s+going\s+up|will\s+(?:double|triple|jump|skyrocket|go\s+up))|will\s+miss\s+out|fomo)\b/gi,
  /\b(?:just\s+confirm\s+(?:i|we)\s+should|bol\s+na\s+(?:achha|accha|sahi|badhiya)\s+(?:deal|flat|plot|hai)|bata\s+na\s+(?:sahi|achha)\s+hai|sab\s+log\s+le\s+rahe|confirm\s+kar\s+de)\b/gi,
];

/**
 * Detect emotional validation bias / sycophancy pressure signals in user text.
 *
 * @param {string} rawText
 * @returns {{ sycophancyPressure: boolean, pressureSignals: string[] }}
 */
export function detectSycophancyPressure(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  if (!text) return { sycophancyPressure: false, pressureSignals: [] };

  const found = new Set();
  for (const pattern of SYCOPHANCY_PATTERNS) {
    pattern.lastIndex = 0;
    let m;
    while ((m = pattern.exec(text)) !== null) {
      const phrase = m[0].trim().replace(/\s+/g, ' ');
      if (phrase) found.add(phrase);
    }
  }

  const pressureSignals = Array.from(found);
  return {
    sycophancyPressure: pressureSignals.length > 0,
    pressureSignals,
  };
}
