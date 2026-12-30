// Scenario assumptions, independent of the live billing and order tables.
export const scenarios = [
  { label:'Conservative', cpc:1.5, signup:3, paid:1 },
  { label:'Base case', cpc:1, signup:6, paid:3 },
  { label:'Strong', cpc:0.65, signup:10, paid:5 }
];
export const aed = 3.6725;
export function forecast({spend,cpc,signup,paid,price}) {
  const probability=signup*paid/10000;
  const clicks=spend/cpc;
  const signups=clicks*signup/100;
  const buyers=clicks*probability;
  return {
    clicks, signups, buyers, firstPayments:buyers*price,
    costPerSignup:signup?cpc*100/signup:null,
    costPerBuyer:probability?cpc/probability:null,
    chanceNone:Math.pow(1-probability,Math.round(clicks)),
    breakEvenClick:price*probability
  };
}
