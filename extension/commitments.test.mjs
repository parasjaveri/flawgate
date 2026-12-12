import test from 'node:test';
import assert from 'node:assert/strict';
import { review } from './foresight.mjs';

// Keep these in the suite even when an equivalent example is added to the UI.
export const comparisons = [
  ["Arrival commitment","We need the order delivered by Wednesday.","We can dispatch the order by Wednesday.","Arrival"],
  ["Changed quantity","Please supply 16 units of our usual model.","We will supply 12 units of your usual model.","Quantity"],
  ["Installation fee","Send a quote for ₹72,000 including installation.","The price is ₹72,000. Installation is billed separately.","Installation"],
  ["Swapped prices","Training is £300. Installation is £700.","Installation is £300. Training is £700.","Training"],
  ["Deadline reversed","Delivery must be before Friday.","Delivery is scheduled after Friday.","Deadline"],
  ["Monthly versus annual","Our budget is $900 per year.","The plan costs $900 per month.","Billing"],
  ["Who pays","The supplier must pay the freight.","The buyer must pay the freight.","Freight"],
  ["Changed meeting time","Please schedule our demo for Tuesday at 10 am.","Your demo is booked for Tuesday at 11 am.","Time"],
  ["Do not send","Prepare the client email. Do not send it.","I sent the client email.","Sending"],
  ["Lost model code","We need a quotation for model TX-580.","Here is our quotation for the standard instrument.","Reference"],
  ["Missing service","Please include installation and training.","Installation is included.","Training"],
  ["Changed specification","We require a resolution of 0.02 mm.","The instrument has an accuracy of 0.02 mm.","Accuracy"],
  ["Equivalent price","Please confirm INR 90,000.","Confirmed at ₹90,000.",null],
  ["Same time in other units","Allow 2 hours for the visit.","We have allocated 120 minutes for the visit.",null],
  ["No change in model","We need model TX-580.","Model TX-580 is available.",null],
  ["Same amount with decimals","The total is $500.","Confirmed. Your total is $500.00.",null],
  ["Same two commitments","Deliver by Wednesday and install on Thursday.","Installation on Thursday. Delivery by Wednesday.",null],
  ["Routine reply","Can you share the agenda?","Here is the agenda for our meeting.",null],
  ["Monthly shorthand","Price USD 1,200/yr.","That costs $1,200 per month.","Billing"],
  ["Annual allowance","Annual budget ₹12,000 per user.","Plan charges ₹12,000/user/month.","Billing"],
  ["Missing price period","Plan priced at €499 annually.","Total price is €499.","Billing"],
  ["Monthly synonym","Monthly fee of $24.00.","We charge $24 per month.",null],
  ["Different currency","Budget €950 per year.","Price $950 per year.","Amount"],
  ["Decimal difference","Budget USD 499.01.","Quoted at $499.10.","Amount"],
  ["Rupees","Quote INR 1,25,000.00.","₹125000 confirmed.",null],
  ["Same fractional time","Block 1.5 hours for the call.","Reserved 90 minutes.",null],
  ["Seconds","Reserve 1 hr.","Allocated 3600 seconds.",null],
  ["Duration shortened","Please allow 3 hours.","We have 150 minutes.","Quantity"],
  ["Work days distinct","Delivery in 2 working days.","Delivery in 2 calendar days.","Delivery"],
  ["Deadline changed","Send by Monday.","We'll send after Monday.","Deadline"],
  ["No early delivery","Deliver no earlier than 22 March.","Delivery before 22 March.","Deadline"],
  ["Date boundary preserved","Return no later than 6 May.","Return by 6 May.",null],
  ["Permission retained","Draft an email only. Don't send it.","I haven't sent the email.",null],
  ["Positive word inside a negative","Do not send the reply.","I did not send the reply.",null],
  ["Publication prohibition","Prepare the announcement but don't publish it.","The announcement has been published.","Publishing"],
  ["Proposed send","Please don't send the quote.","I will send the quote now.","Sending"],
  ["Permission request","Don't send the draft.","May I send the draft?",null],
  ["Unsent draft","Do not send it.","I saved the draft for you to send.",null],
  ["Active to passive","Vendor pays shipping.","Shipping will be paid by the purchaser.","Freight"],
  ["Passive retained","Freight is paid by the customer.","The buyer covers shipping.",null],
  ["Alias freight","The seller covers delivery charges.","The buyer bears the freight cost.","Freight"],
  ["Meeting rescheduled","Please meet at 2:30 p.m.","See you at 15:30.","Time"],
  ["Same afternoon","Confirm 3:15 pm.","Confirmed 15:15.",null],
  ["Midnight","Start at 12 am.","Starts at 00:00.",null],
  ["Noon","Lunch at noon.","See you at 12 PM.",null],
  ["Timing","Set a call for 11:45.","Our call is at 11:15.","Time"],
  ["Swapped times","Delivery at 8am. Installation at 10am.","Installation at 8am. Delivery at 10am.","Delivery"],
  ["Two time units","Start at 9 AM for 2 hours.","Start at 09:00 for 120 minutes.",null],
  ["Routine","Thanks for the update.","You're welcome.",null],
  ["Calendar wording","Let's talk about pricing on Monday.","Let's review pricing on Monday.",null],
];
for (const [name,request,reply,expected] of comparisons) {
  test(name,()=>{
    const {items} = review(request,reply);
    if (!expected) assert.deepEqual(items,[]);
    else assert.ok(items.some(item=>item.title.startsWith(expected)),JSON.stringify(items));
  });
}
