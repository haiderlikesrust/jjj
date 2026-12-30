import test from 'node:test';
import assert from 'node:assert/strict';
import { forecast, scenarios } from '../lib/forecast.mjs';

test('US ad forecasts use the full funnel before rounding',()=>{
  const result=forecast({...scenarios[1],spend:150,price:19});
  assert.equal(result.clicks,150);
  assert.equal(result.signups,9);
  assert.ok(Math.abs(result.buyers-0.27)<1e-9);
  assert.equal(result.costPerBuyer.toFixed(2),'555.56');
  assert.equal(result.firstPayments.toFixed(2),'5.13');
  assert.equal(Math.round(result.chanceNone*100),76);
});
test('no paid conversions leaves customer acquisition cost undefined',()=>{
  const r=forecast({...scenarios[1],paid:0,price:39,spend:500});
  assert.equal(r.costPerBuyer,null);
  assert.equal(r.chanceNone,1);
});
