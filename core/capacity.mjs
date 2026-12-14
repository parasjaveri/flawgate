export function annualUnused(seats,active,rate) {
  if (![seats,active].every(Number.isSafeInteger) || active<0 || active>seats || seats<1 ||
      !Number.isFinite(rate) || rate<=0 || Math.abs(rate*100-Math.round(rate*100))>1e-6) return;
  const cents = (seats-active)*Math.round(rate*100)*12;
  if (Number.isSafeInteger(cents)) return cents/100;
}
