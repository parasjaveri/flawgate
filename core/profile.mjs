/**
 * FlawGate Optional Local User Edge Profile (`core/profile.mjs`)
 * Normalizes an optional local `userProfile` object (accepts both camelCase and snake_case)
 * and formats a compact `USER_EDGE_PROFILE:` prompt line (<=60 tokens, empty string if blank).
 *
 * Pure ESM, zero runtime dependencies, zero `node:fs` imports - runs identically in
 * Node >=18, Cloudflare Workers, and browsers / Chrome Extensions.
 */

export const PROFILE_FIELDS = Object.freeze([
  'homeCity',
  'communities',
  'hobbiesCraft',
  'workDomain',
  'cardsMiles',
  'vibeConstraints',
  'skinUndertone',
  'fitPreference',
  'wardrobeStaples',
]);

const FIELD_ALIASES = Object.freeze([
  ['homeCity', ['homeCity', 'home_city'], 'city'],
  ['communities', ['communities', 'networks'], 'networks'],
  ['hobbiesCraft', ['hobbiesCraft', 'hobbies_craft'], 'craft'],
  ['workDomain', ['workDomain', 'work_domain'], 'work'],
  ['cardsMiles', ['cardsMiles', 'cards_miles'], 'cards'],
  ['vibeConstraints', ['vibeConstraints', 'vibe_constraints'], 'vibe'],
  ['skinUndertone', ['skinUndertone', 'skin_undertone', 'skin_tone'], 'tone'],
  ['fitPreference', ['fitPreference', 'fit_preference'], 'fit'],
  ['wardrobeStaples', ['wardrobeStaples', 'wardrobe_staples', 'wardrobe'], 'wardrobe'],
]);

const MAX_PROFILE_LINE_CHARS = 240; // <= 60 tokens at ~4 chars/token

function cleanFieldValue(val) {
  if (val === undefined || val === null) return '';
  if (Array.isArray(val)) {
    return val
      .map((item) => String(item ?? '').trim())
      .filter(Boolean)
      .join(', ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return String(val).replace(/\s+/g, ' ').trim();
}

/**
 * Normalize an optional userProfile object supporting both camelCase and snake_case keys.
 * Returns a clean object with only non-empty canonical camelCase string fields.
 *
 * @param {object | null | undefined} rawProfile
 * @returns {Record<string, string>}
 */
export function normalizeUserProfile(rawProfile) {
  if (!rawProfile || typeof rawProfile !== 'object' || Array.isArray(rawProfile)) {
    return {};
  }

  const normalized = {};
  for (const [canonical, aliases] of FIELD_ALIASES) {
    for (const alias of aliases) {
      if (Object.prototype.hasOwnProperty.call(rawProfile, alias)) {
        const cleaned = cleanFieldValue(rawProfile[alias]);
        if (cleaned) {
          normalized[canonical] = cleaned;
          break;
        }
      }
    }
  }
  return normalized;
}

/**
 * Returns true if the given profile contains at least one non-empty field.
 *
 * @param {object | null | undefined} rawProfile
 * @returns {boolean}
 */
export function hasUserProfile(rawProfile) {
  return Object.keys(normalizeUserProfile(rawProfile)).length > 0;
}

/**
 * Format a compact `USER_EDGE_PROFILE:` prompt line guaranteed <=60 tokens (<=240 chars).
 * Returns an empty string if the profile is blank or missing.
 *
 * @param {object | null | undefined} rawProfile
 * @returns {string}
 */
export function formatUserProfileLine(rawProfile) {
  const profile = normalizeUserProfile(rawProfile);
  const parts = [];

  for (const [canonical, , shortLabel] of FIELD_ALIASES) {
    if (profile[canonical]) {
      parts.push(`${shortLabel}=${profile[canonical]}`);
    }
  }

  if (parts.length === 0) return '';

  const prefix = 'USER_EDGE_PROFILE: ';
  const full = `${prefix}${parts.join(' | ')}`;
  if (full.length <= MAX_PROFILE_LINE_CHARS) {
    return full;
  }

  // Fit cleanly within <=240 chars (<=60 tokens) by trimming individual parts proportionally
  const budget = MAX_PROFILE_LINE_CHARS - prefix.length;
  const separatorOverhead = (parts.length - 1) * 3;
  const perPartMax = Math.max(16, Math.floor((budget - separatorOverhead) / parts.length));

  const trimmedParts = parts.map((p) => {
    if (p.length <= perPartMax) return p;
    return `${p.slice(0, Math.max(8, perPartMax - 1)).trimEnd()}…`;
  });

  const compact = `${prefix}${trimmedParts.join(' | ')}`;
  if (compact.length <= MAX_PROFILE_LINE_CHARS) {
    return compact;
  }
  return `${compact.slice(0, MAX_PROFILE_LINE_CHARS - 1).trimEnd()}…`;
}
