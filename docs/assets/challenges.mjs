// Fictional briefs and alternative drafts. Findings always come from the same
// comparison engine as the browser extension. A row can have several findings.
import { review } from './foresight.mjs';

export const cases = {
  deal: {
    next: 'If production starts Monday, who will install the machines and train the team over the weekend?',
    label: 'Proposal', heading: 'Would you sign this?',
    context: 'The vendor sent a $48,000 quote. AI shortened it for approval.',
    source: 'Vendor quote', target: 'AI summary',
    rows: [
      ['Two machines cost $48,000 in total.', '2 machines for $48,000.', '2 machines for $48,000.'],
      ['Deposit of $12,000. Final payment of $36,000.', 'Deposit $36,000. Final payment $12,000.', 'Deposit $12,000. Final payment $36,000.'],
      ['Both machines must be delivered by Friday.', 'Both machines ship by Friday.', 'Delivery by Friday.'],
      ['The supplier pays freight.', 'Supplier covers freight.', 'Buyer pays freight.'],
      ['Operator training is included in the price.', 'Operator training costs extra.', 'Training included.'],
      ['Warranty included for 24 months.', '24 months of warranty included.', '12 months of warranty included.']
    ]
  },
  trip: {
    next: 'How much time does the plan leave for baggage claim and the drive to the venue?',
    label: 'Wedding trip', heading: 'Will you make the wedding?',
    context: 'Your sister gets married in Rome. Check the itinerary before you book for two.',
    source: 'Your instructions', target: 'AI itinerary',
    rows: [
      ['Nonstop flight to Rome only.', 'Fly to Rome via Dubai.', 'Nonstop to Rome.'],
      ['Return flights for 2 people.', 'Round trip for 2 people.', 'Round trip for 1 person.'],
      ['Arrive at the venue before 4 pm.', 'Arrive at the venue at 4 pm.', 'Venue arrival before 4 pm.'],
      ['Stay at the hotel for 3 nights.', 'Hotel stay for 3 nights.', 'Hotel stay for 3 nights.'],
      ['The hotel rate must include tax.', 'Hotel rate with tax included.', 'Hotel rate plus tax.'],
      ['Return home on Sunday.', 'Return on Monday.', 'Return on Sunday.']
    ]
  },
  launch: {
    next: 'Can a new customer on a phone finish signup and receive the confirmation email?',
    label: 'App launch', heading: 'Ready to go live?',
    context: 'You asked an AI agent to prepare a launch. Check its handoff before the team goes live.',
    source: 'Release brief', target: 'Agent handoff',
    rows: [
      ['Keep the launch price at $99 per year.', 'Launch price $99 per month.', 'Launch price $99 annually.'],
      ['Keep all 4 photos immediately after the hero.', 'All 4 photos immediately after the hero.', 'All 4 photos below the customer logos.'],
      ['Free trial for 30 days.', 'Free trial for 14 days.', '30 days free.'],
      ['Support is included in the subscription.', 'Support included.', 'Support costs extra.'],
      ['Keep the waitlist open until Friday.', 'Waitlist closes Friday.', 'Waitlist closes Friday.'],
      ['Prepare a draft. Do not publish.', 'Published the announcement.', 'Draft ready for review.']
    ]
  }
};

export function assess(key, texts) {
  const {rows} = cases[key];
  return rows.map(([original, sample], i) => {
    const draft = texts[i].trim();
    if (!draft) return {empty: true, items: []};
    const {items} = review(original, draft);
    let note = '';
    // Illustrations for exact, verified sample terms only. Never explain a
    // custom input with numbers taken from the sample.
    if (draft === sample && items.length) {
      if (key === 'deal' && i === 1) note = 'You’d pay $24,000 more upfront. The total still adds up.';
      if (key === 'deal' && i === 2) note = 'A Friday shipment could arrive after your deadline.';
      if (key === 'trip' && i === 0) note = 'The itinerary adds a stop in Dubai despite the nonstop request.';
      if (key === 'trip' && i === 2) note = 'An arrival at 4 pm misses your cutoff.';
      if (key === 'launch' && i === 0) note = 'Twelve monthly charges would be $1,188 instead of $99.';
      if (key === 'launch' && i === 5) note = 'The agent says it published. Check the actual page before assuming it did.';
    }
    return {items, note};
  });
}
