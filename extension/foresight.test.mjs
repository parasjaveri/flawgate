import test from 'node:test';
import assert from 'node:assert/strict';
import { review, examples, LIMIT } from './foresight.mjs';

const pairs = [
  ["Please quote ₹85,000 including installation and training.","Price ₹85,000. Installation and training are both included.",[]],
  ["Training is free. Installation is extra.","Training costs extra. Installation is free.",["Installation needs","Training may"]],
  ["Include training, installation and shipping.","Installation and shipping are included. Training is extra.",["Training may"]],
  ["Quote $100 for installation and $50 for training.","$50 for installation, $100 for training.",["Installation amount","Training amount"]],
  ["Installation $100. Training $50.","Installation $50. Training $100.",["Installation amount","Training amount"]],
  ["Deliver by Friday, install on Monday.","Deliver Monday, install Friday.",["Delivery day","Installation day"]],
  ["We need delivery by Friday.","We ship Friday. Delivery Monday.",["Delivery day"]],
  ["Delivery by Friday.","Delivery by Friday is not possible.",["Arrival date"]],
  ["Delivery by Friday.","Delivery is expected Friday.",["Arrival date"]],
  ["Please quote including installation.","Installation at no additional cost.",[]],
  ["Deliver by 12 December 2026.","Deliver by 12 December 2027.",["Delivery date"]],
  ["Please keep the deadline of 14 Feb.","Deadline is 14 February.",[]],
  ["Please quote 5 units, including 2 years of warranty.","5 units, warranty for 2 years.",["Warranty scope"]],
  ["Flight must be nonstop.","A nonstop flight without any connections.",[]],
  ["Please send a quote for model MK-23 including tax.","We quote MK-23 plus tax.",["Tax may"]],
  ["Net 30 days. Warranty 60 days.","Net 60 days. Warranty 30 days.",["Payment term","Warranty term"]],
  ["Delivery by Friday.","We can deliver by Friday.",[]],
  ["We need a firm quote with training included.","Quote includes training.",[]],
  ["Delivery on Monday.","Dispatch on Friday for delivery Monday.",[]],
  ["$500 including VAT.","$500 excluding VAT.",["Tax may"]],
  ["Price ₹50,000.","₹50,000 plus taxes.",["Tax may"]],
  ["The gallery must be immediately after the hero.","The gallery is near the top.",["Placement"]],
  ["Nonstop flight only.","We couldn't find a nonstop flight.",["Check the stopover"]],
  ["We need 5 units.","We can supply 5 units.",[]],
  ["Include installation.","We can include installation for a fee.",["Installation may"]],
  ["Specify measurement resolution of 0.01 mm.","Accuracy is 0.01 mm.",["Accuracy and resolution"]],
  ["Remember to meet the support team.","We will meet the support team.",[]],
  ["Send a model AX-200.","Offering model AX-300.",["Reference differs"]],
  ["Delivery by Friday.","Delivery by Fri.",[]],
  ["£1,200 or less.","£1200.",[]],
  ["Please book two seats.","The confirmation is attached.",["Check the attachment"]],
  ["Hello there","Hello!",[]],
  ["Please include shipping and training.","Shipping is included.",["Training is missing"]],
  ["Please deliver by Friday.","We plan to ship by Friday.",["Arrival date"]],
  ["Please confirm 25 seats at ₹85,000.","Confirmed 20 seats at INR 85000.",["Quantity or term"]],
  ["Delivery on Monday.","Shipment will be dispatched Friday. Delivery on Monday.",[]],
  ["Please confirm 8 licenses.","8 licenses confirmed.",[]],
  ["Keep 5% deposit.","Deposit is 15%.",["Deposit term"]],
  ["Please include training.","Training is not included.",["Training may"]],
];
for (const [source,reply,prefixes] of pairs) {
  test(source+' / '+reply,()=>{
    const result=review(source,reply);
    assert.equal(result.compared,true);
    const titles=result.items.map(item=>item.title);
    assert.equal(titles.length,prefixes.length,titles.join(', '));
    for (const expected of prefixes) assert.ok(titles.some(title=>title.startsWith(expected)),titles.join(', '));
    for (const item of result.items) assert.ok(item.question.endsWith('?'));
  });
}
test('Shipped examples each show a single specific issue',()=>{
  for (const pair of Object.values(examples)) assert.equal(review(...pair).items.length,1);
});
test('Source only is never labeled a comparison',()=>{
  const result=review('Please send a quotation for installation and training.');
  assert.equal(result.compared,false);
  assert.match(result.items[0].question,/installation, training/);
  assert.deepEqual(review('Good morning!'),{items:[],compared:false});
});
test('Missing source or oversized passages are rejected, never truncated',()=>{
  assert.throws(()=>review(' ','reply'),/original request/);
  assert.throws(()=>review('x'.repeat(LIMIT+1)),/shorter/);
  assert.throws(()=>review('original','y'.repeat(LIMIT+1)),/shorter/);
});
test('User prose stays out of the copyable question',()=>{
  const [item]=review('Confidential note to Alex. Please deliver by Friday.','Dispatch Friday.').items;
  assert.doesNotMatch(item.question,/Alex|Confidential/);
  assert.match(item.question,/Friday/);
});
test('Swapped commitments preserve their actual evidence',()=>{
  const report=review('Installation $100. Training $50.','Training $100. Installation $50.');
  assert.deepEqual(report.items.map(item=>[item.from,item.to]),[['$100','$50'],['$50','$100']]);
});
