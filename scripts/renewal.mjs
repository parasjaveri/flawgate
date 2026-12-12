// Bundle with npm run demo:build. No calls to the hosted service or browser storage.
import { saasVendorPack } from '../core/packs/saas-vendor.mjs';

const form = document.querySelector('#renewal');
const [annual, paid, active] = form.querySelectorAll('input');
const amount = form.querySelector('#unused');
const note = form.querySelector('#breakdown');
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2,
});

function render() {
  const total = annual.valueAsNumber;
  const seats = paid.valueAsNumber;
  const used = active.valueAsNumber;
  const issue = !annual.validity.valid ? 'Enter an annual bill of $0 or more, to the nearest cent.'
    : !paid.validity.valid ? 'Enter at least one paid seat as a whole number.'
    : !active.validity.valid ? 'Enter a whole number of active users, including zero.'
    : used > seats ? 'Active users exceed paid seats. Check both counts.' : '';
  amount.parentElement.classList.toggle('invalid', Boolean(issue));
  if (issue) {
    amount.textContent = '';
    note.textContent = issue;
    return;
  }
  const { metrics } = saasVendorPack.calculate({
    currency: 'USD', seats, active_seats: used, monthly_price_per_seat: total / seats / 12,
  });
  const idle = seats - used;
  amount.textContent = usd.format(metrics.annual_unused_seat_waste);
  const approx = Math.round(total * 100) % seats ? 'about ' : '';
  note.textContent = idle ? idle + ' unused seat' + (idle === 1 ? '' : 's') +
    ' at ' + approx + usd.format(total / seats) + ' each per year' : 'All paid seats are in use.';
}

form.addEventListener('input', render);
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('reset', () => setTimeout(render, 0));
render();
