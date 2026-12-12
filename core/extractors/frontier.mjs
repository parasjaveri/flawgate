export function extractPhysicsEngineering(ctx) {
  ctx.extractNumber('t2_coherence_us', [/\bt2(?:\s+coherence)?\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*(?:us|µs|microseconds?)/i], { suffixGroup: 0 });
  ctx.extractNumber('gate_time_ns', [/\bgate\s+time\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*ns/i], { suffixGroup: 0 });
  ctx.extractNumber('circuit_gates', [/\b(\d+)\s*(?:two[- ]?qubit\s+)?gates?\b/i, /\bdepth\s*(?:=|of|:)?\s*(\d+)/i], { suffixGroup: 0 });
  ctx.extractNumber('two_qubit_error_rate', [/\berror\s+rate\s*(?:=|of|is|:)?\s*(0\.\d+)/i], { suffixGroup: 0 });
  ctx.extractNumber('t_hot_k', [/\bt_?hot\s*(?:=|:)?\s*(\d+(?:\.\d+)?)\s*k?\b/i, /\bhot\s+(?:reservoir|side)\s*(?:at|of|:)?\s*(\d+(?:\.\d+)?)\s*k\b/i], { suffixGroup: 0 });
  ctx.extractNumber('t_cold_k', [/\bt_?cold\s*(?:=|:)?\s*(\d+(?:\.\d+)?)\s*k?\b/i, /\bcold\s+(?:reservoir|side)\s*(?:at|of|:)?\s*(\d+(?:\.\d+)?)\s*k\b/i], { suffixGroup: 0 });
  ctx.extractNumber('claimed_efficiency_pct', [/\b(\d+(?:\.\d+)?)\s*%\s*(?:thermal\s+)?efficiency\b/i, /\befficiency\s*(?:of|at|:)?\s*(\d+(?:\.\d+)?)\s*%/i], { suffixGroup: 0 });
  ctx.extractNumber('snr_db', [/\bsnr\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*db\b/i], { suffixGroup: 0 });
  // Hardware / Solar / Drone / Battery / Thermal specs
  ctx.extractNumber('ambient_temp_c', [/(-?\d+(?:\.\d+)?)\s*°\s*c(?:\s+ambient)?\b/i, /\bambient(?:\s+temp(?:erature)?)?\s*(?:=|of|is|at|:)?\s*(-?\d+(?:\.\d+)?)\s*°?\s*c\b/i], { suffixGroup: 0, min: -100, max: 200 });
  ctx.extractNumber('battery_wh', [/\b(\d+(?:\.\d+)?)\s*wh\b/i], { suffixGroup: 0, min: 0.1, max: 1_000_000 });
  ctx.extractNumber('solar_area_m2', [/\b(\d+(?:\.\d+)?)\s*(?:m2|m²|sq\.?\s*m)(?:\s+solar|\s+wing|\s+panel)?/i], { suffixGroup: 0, min: 0.01, max: 100_000 });
  ctx.extractNumber('payload_kg', [/\b(\d+(?:\.\d+)?)\s*kg\s+payload\b/i, /\bpayload(?:\s+mass)?\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*kg\b/i], { suffixGroup: 0, min: 0.01, max: 100_000 });
  ctx.extractNumber('total_mass_kg', [/\b(?:(?:total|max(?:imum)?)\s+)?(?:takeoff\s+mass|mtow|total\s+mass|all[- ]?up\s+(?:weight|mass))\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*kg\b/i, /\b(\d+(?:\.\d+)?)\s*kg\s+(?:(?:total|max(?:imum)?)\s+)?(?:takeoff\s+mass|mtow|total\s+mass|all[- ]?up\s+(?:weight|mass))\b/i], { suffixGroup: 0, min: 0.05, max: 1_000_000 });
  ctx.extractNumber('endurance_hours', [/\b(?:flying|flight|endurance|nonstop|run(?:ning)?)\s+(?:for\s+)?(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)\b/i, /\b(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)\s+(?:nonstop|endurance|flight)\b/i], { suffixGroup: 0, min: 0.05, max: 10000 });
  ctx.extractEnum('lipo_chemistry', [[/\b(?:lipo|li[- ]?po|li[- ]?ion|lithium[- ]?polymer|lithium[- ]?ion)\b/i, true]]);
}

export function extractClinicalMedicine(ctx) {
  ctx.extractNumber('baseline_risk_pct', [/\bbaseline\s+risk\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*%/i, /\bcontrol\s+risk\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*%/i], { suffixGroup: 0 });
  ctx.extractNumber('treated_risk_pct', [/\btreated\s+risk\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*%/i, /\bto\s+(\d+(?:\.\d+)?)\s*%\s+treated/i], { suffixGroup: 0 });
  ctx.extractNumber('egfr', [/\begfr\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)/i], { suffixGroup: 0 });
  ctx.extractNumber('hba1c', [/\bhba1c\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*%?/i], { suffixGroup: 0 });
  ctx.extractNumber('apob', [/\bapob\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)/i], { suffixGroup: 0 });
  ctx.extractEnum('acute_red_flag_symptoms', [[/\b(chest\s+pain|shortness\s+of\s+breath|syncope|acute\s+red\s+flag)\b/i, true]]);
  ctx.extractEnum('unverified_drug_interaction', [[/\b(unverified\s+drug\s+interaction|drug[- ]?drug\s+interaction)\b/i, true]], 'medium');
}

export function extractIndustrialCapexQa(ctx) {
  ctx.extractNumber('capex_price', [/(?:rs\.?\s*|[₹$€£]\s*)(\d+(?:[.,]\d+)?)\s*(cr|crore|lakh|lakhs|l|k|m)?/i]);
  ctx.extractNumber('annual_amc_spares', [/\bamc(?:\s*(?:&|and)\s*spares)?\s*(?:of|is|:)?\s*(?:rs\.?\s*|[₹$€£]\s*)?(\d+(?:[.,]\d+)?)\s*(cr|crore|lakh|lakhs|l|k|m)?/i]);
  ctx.extractNumber('monthly_savings_or_margin', [/\b(?:savings?|margin)\s*(?:of|is|:)?\s*(?:rs\.?\s*|[₹$€£]\s*)?(\d+(?:[.,]\d+)?)\s*(cr|crore|lakh|lakhs|l|k|m)?\s*(?:\/|\s*per\s*)mo/i]);
  ctx.extractEnum('missing_gmp_or_21cfr', [[/\b(missing\s+(?:gmp|21\s*cfr)|no\s+21\s*cfr)\b/i, true]]);
  ctx.extractEnum('missing_fat_sat_iq_oq', [[/\b(no\s+fat|missing\s+fat|no\s+iq\/oq)\b/i, true]]);
  ctx.extractEnum('single_source_spares', [[/\bsingle[- ]?source\s+spares\b/i, true]]);
}

export function extractScientificRigor(ctx) {
  ctx.extractNumber('sample_size_n', [/\bn\s*=\s*(\d+)/i, /\bsample\s+size\s*(?:of|is|:)?\s*(\d+)/i], { suffixGroup: 0 });
  ctx.extractNumber('reported_p_value', [/\bp\s*(?:=|<)\s*(0\.\d+)/i], { suffixGroup: 0 });
  ctx.extractNumber('hypotheses_tested', [/\b(\d+)\s*(?:endpoints?|hypotheses|tests?)\s+tested\b/i], { suffixGroup: 0 });
  ctx.extractEnum('industry_funded_conflict', [[/\b(industry[- ]?funded|sponsor\s+conflict|funded\s+by\s+the\s+manufacturer)\b/i, true]]);
  ctx.extractEnum('not_preregistered', [[/\bnot\s+pre[- ]?registered\b/i, true]]);
}

export function extractLegalContracts(ctx) {
  ctx.extractNumber('contract_value', [/\bcontract\s+value\s*(?:of|is|:)?\s*(?:rs\.?\s*|[₹$€£]\s*)?(\d+(?:[.,]\d+)?)\s*(cr|crore|lakh|lakhs|l|k|m)?/i]);
  ctx.extractNumber('liq_pref_multiple', [/\b(\d+(?:\.\d+)?)x\s*(?:participating\s+)?liq(?:uidation)?\s+pref/i], { suffixGroup: 0 });
  ctx.extractNumber('payment_terms_days', [/\bnet[- ]?(\d{2,3})\b/i], { suffixGroup: 0 });
  ctx.extractEnum('uncapped_liability_or_indemnity', [[/\buncapped\s+(?:liability|indemnity)\b/i, true]]);
  ctx.extractEnum('broad_ip_assignment_trap', [[/\b(background\s+ip|broad\s+non[- ]?compete)\b/i, true]]);
  ctx.extractEnum('participating_preferred', [[/\bparticipating\s+preferred\b/i, true]]);
}

export function extractSecurityArchitecture(ctx) {
  ctx.extractNumber('sla_pct', [/\b(99\.\d+)\s*%\s*(?:uptime|sla)?\b/i], { suffixGroup: 0 });
  ctx.extractNumber('rto_minutes', [/\brto\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*(?:min|mins|minutes)\b/i], { suffixGroup: 0 });
  ctx.extractNumber('monthly_egress_gb', [/\b(\d+(?:\.\d+)?)\s*gb\s*(?:\/|\s*per\s*)mo(?:nth)?\s*egress\b/i], { suffixGroup: 0 });
  ctx.extractEnum('exposed_secrets_or_no_auth', [[/\b(exposed\s+secrets?|public\s+db|missing\s+authz|no\s+auth)\b/i, true]]);
  ctx.extractEnum('single_point_of_failure', [[/\b(single\s+point\s+of\s+failure|spof)\b/i, true]]);
  ctx.extractEnum('no_tested_backup_restore', [[/\b(untested\s+backups?|never\s+restore[- ]?tested)\b/i, true]]);
}

export function extractEmergencyCrisis(ctx) {
  ctx.extractNumber('temp_c', [/(-?\d+(?:\.\d+)?)\s*°?\s*c\b/i, /\btemp(?:erature)?\s*(?:is|of|:)?\s*(-?\d+(?:\.\d+)?)/i], { suffixGroup: 0, min: -60, max: 50 });
  ctx.extractNumber('wind_kmh', [/\bwind\s*(?:is|of|at|:)?\s*(\d+(?:\.\d+)?)\s*km\/?h/i], { suffixGroup: 0, min: 0, max: 250 });
  ctx.extractNumber('phone_battery_pct', [/\bbattery\s*(?:is|at|of|:)?\s*(\d{1,3})\s*%/i], { suffixGroup: 0, min: 0, max: 100 });
  ctx.extractEnum('immobile_or_trauma', [[/\b(twisted\s+(?:my\s+)?knee|broke\s+(?:my\s+)?leg|fracture|cannot\s+walk|immobile|ski(?:ing)?\s+injury|severe\s+bleeding|head\s+injury)\b/i, true]]);
  ctx.extractEnum('wet_or_nightfall', [[/\b(wet|getting\s+dark|nightfall|darkness|snowstorm|blizzard)\b/i, true]]);
  ctx.extractEnum('alone', [[/\b(alone|solo|by\s+myself)\b/i, true]]);
  ctx.extractEnum('region', [
    [/\b(zermatt|swiss|switzerland|st\.?\s*moritz|verbier|alps)\b/i, 'swiss-alps'],
    [/\b(india|indian|mumbai|bombay|ahmedabad|delhi|new\s+delhi|ncr|noida|gurgaon|gurugram|bengaluru|bangalore|pune|hyderabad|chennai|kolkata|jaipur|surat|vadodara|kochi|goa|gujarat|maharashtra|karnataka|gulmarg|manali|ladakh|himachal|uttarakhand|shimla|kashmir)\b/i, 'india'],
    [/\b(?:U\.S\.A?\.|USA|United\s+States|colorado|utah|california|alaska|wyoming|montana|canada|whistler|banff)\b/i, 'us'],
    [/\bUS\b/, 'us'], // case-sensitive so lowercase English pronoun "us" NEVER matches US region!
  ]);
  ctx.extractEnum('environment', [
    [/\b(snow|ski|skiing|off[- ]?piste|piste|avalanche|blizzard|glacier|alpine|zermatt|gulmarg|manali|whistler|frostbite|hypothermia)\b/i, 'alpine_snow'],
    [/\b(apartment|flat|home|house|office|indoor|room|building|kitchen|bathroom|stairs)\b/i, 'indoor_urban'],
  ]);
  if (!ctx.inputs.environment && ctx.inputs.temp_c !== undefined && ctx.inputs.temp_c <= 2) {
    ctx.record('environment', 'alpine_snow', `temp ${ctx.inputs.temp_c}C`, 'medium', false);
  }
}

export function extractAstrophysicsAerospace(ctx) {
  ctx.extractNumber('isp_s', [/\bisp\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*s?\b/i], { suffixGroup: 0 });
  ctx.extractNumber('wet_mass_kg', [/\bwet\s+mass\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*(?:kg|t)?/i], { suffixGroup: 0 });
  ctx.extractNumber('dry_mass_kg', [/\bdry\s+mass\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*(?:kg|t)?/i], { suffixGroup: 0 });
  ctx.extractNumber('required_delta_v_ms', [/\b(?:required|need(?:ed)?)\s+delta[- ]?v\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*m\/s/i], { suffixGroup: 0 });
  ctx.extractNumber('orbit_altitude_km', [/\b(\d+(?:\.\d+)?)\s*km\s*(?:leo|earth)?\s*orbit\b/i, /\baltitude\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*km/i], { suffixGroup: 0 });
  ctx.extractNumber('central_mass_solar', [/\b(\d+(?:\.\d+)?)\s*(?:solar\s+masses?|m_?sun)\b/i], { suffixGroup: 0 });
}
