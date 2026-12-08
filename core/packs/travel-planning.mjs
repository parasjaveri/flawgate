/**
 * Pack 07 (Consumer / Life): Street-Smart Travel Planning Audit
 * Computes daily spendable burn, fixed flight+hotel share %, days-per-city pace ratio,
 * transit overhead %, and miles redemption value before the LLM plans a single day.
 */

import { round } from '../engine.mjs';

export const travelPlanningPack = {
  id: 'travel-planning',
  version: '1.1.0',
  name: 'Street-Smart Travel Plan & Pace Audit',
  category: 'consumer-life',
  tagline: 'Fixed-cost burn %, days-per-city pace check, transit overhead, and itinerary flaw teardown.',
  summary:
    'Airline-miles hacker, field photographer, and brutal travel fixer audit eliminating tourist-brochure airport marathons.',
  keywords: [
    'travel',
    'trip',
    'itinerary',
    'vacation',
    'flight',
    'hotel',
    'miles',
    'points',
    'train',
    'holiday',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Airline-Miles & Rail Hacker',
    verifier: 'Field Photographer',
    skeptic: 'Brutal Travel Fixer',
  },
  inputs: [
    {
      key: 'trip_days',
      label: 'Total usable trip days (excluding long-haul flights)',
      type: 'number',
      critical: true,
      hint: 'e.g. 8',
    },
    {
      key: 'cities_count',
      label: 'Number of cities / hotel bases planned',
      type: 'number',
      critical: true,
      hint: 'e.g. 4',
    },
    {
      key: 'total_budget',
      label: 'Total all-in trip budget',
      type: 'number',
      critical: true,
      hint: 'e.g. 250000',
    },
    {
      key: 'flights_and_hotels_cost',
      label: 'Estimated fixed flights + stays cost',
      type: 'number',
      critical: false,
      hint: 'Optional: e.g. 190000',
    },
    {
      key: 'total_transit_hours',
      label: 'Total in-trip transit hours (airports, trains, transfers)',
      type: 'number',
      critical: false,
      hint: 'Optional: e.g. 26',
    },
    {
      key: 'peak_season_or_holiday',
      label: 'Travelling during peak school/festival surge dates?',
      type: 'boolean',
      defaultValue: false,
      defaultNote: 'Assumed off-peak unless flagged',
    },
    {
      key: 'currency',
      label: 'Currency code',
      type: 'string',
      defaultValue: 'INR',
      defaultNote: 'Default INR',
    },
  ],
  calculate(inputs) {
    const {
      trip_days,
      cities_count,
      total_budget,
      flights_and_hotels_cost,
      total_transit_hours,
      currency,
    } = inputs;

    const metrics = { currency };
    const notes = [];

    if (trip_days > 0) {
      if (cities_count > 0) {
        metrics.days_per_base = round(trip_days / cities_count, 2);
      }
      if (total_budget > 0) {
        metrics.total_budget_per_day = round(total_budget / trip_days, 0);
        if (flights_and_hotels_cost !== undefined && flights_and_hotels_cost >= 0) {
          const remaining = total_budget - flights_and_hotels_cost;
          metrics.fixed_cost_share_pct = round((flights_and_hotels_cost / total_budget) * 100, 1);
          metrics.daily_spendable_cash = round(remaining / trip_days, 0);
        }
      }
      if (total_transit_hours !== undefined && total_transit_hours >= 0) {
        const awakeHours = trip_days * 14;
        metrics.transit_share_of_awake_pct = round((total_transit_hours / awakeHours) * 100, 1);
      }
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'airport-marathon-pace',
      severity: 'RED',
      label: 'Airport-Marathon Pace (<2.2 days/base)',
      penalty: 3.0,
      ruleText: 'If days_per_base < 2.2, deduct 3.0 pts (packing/check-in fatigue destroys the trip).',
      test: ({ metrics }) => {
        if (metrics.days_per_base == null) return null;
        return {
          triggered: metrics.days_per_base < 2.2,
          detail: `${metrics.days_per_base} days/base means constant packing and check-in friction; cut at least 1 city.`,
        };
      },
    },
    {
      id: 'fixed-cost-squeeze',
      severity: 'RED',
      label: 'Flights + Hotels Eating >72% of Budget',
      penalty: 2.5,
      ruleText: 'If fixed_cost_share_pct > 72%, deduct 2.5 pts (cash-starved on food/experiences).',
      test: ({ metrics }) => {
        if (metrics.fixed_cost_share_pct == null) return null;
        return {
          triggered: metrics.fixed_cost_share_pct > 72,
          detail: `Fixed bookings consume ${metrics.fixed_cost_share_pct}% of budget, leaving only ${metrics.currency} ${metrics.daily_spendable_cash}/day.`,
        };
      },
    },
    {
      id: 'excessive-transit-bleed',
      severity: 'RED',
      label: 'Transit Overhead >22% of Awake Trip Time',
      penalty: 2.5,
      ruleText: 'If transit_share_of_awake_pct > 22%, deduct 2.5 pts (burning vacation in terminals/cars).',
      test: ({ metrics }) => {
        if (metrics.transit_share_of_awake_pct == null) return null;
        return {
          triggered: metrics.transit_share_of_awake_pct > 22,
          detail: `${metrics.transit_share_of_awake_pct}% of awake hours lost to transit — reroute via open-jaw or rail hub.`,
        };
      },
    },
    {
      id: 'peak-surge-trap',
      severity: 'YELLOW',
      label: 'Peak-Season Surge & Crowd Penalty',
      penalty: 1.5,
      ruleText: 'If peak_season_or_holiday == true, deduct 1.5 pts (inflated fares, queues, sold-out trains).',
      test: ({ inputs }) => ({
        triggered: inputs.peak_season_or_holiday === true,
        detail: 'Peak holiday window adds 30-60% fare/hotel surge; shift +/-4 days or use nearby border hub.',
      }),
    },
  ],
  blindSpots: [
    'Check sneaky border-hub airports and open-jaw flights (fly into A, out of B) instead of backtracking [VERIFY]',
    'Verify live weather/monsoon, golden-hour light windows, and date-killing local holidays/strikes [VERIFY]',
    'Verify visa lead time, passport validity (>=6 months), and intercity rail reservation opening windows [VERIFY]',
  ],
};
