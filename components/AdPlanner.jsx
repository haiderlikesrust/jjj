'use client';
import { useState } from 'react';
import { aed, forecast, scenarios } from '@/lib/forecast.mjs';

const number=(value,places=0)=>value.toLocaleString('en-US',{maximumFractionDigits:places});
const money=(value,places=0)=>value==null?'—':'$'+number(value,places);
function Slider({label,value,format,set,min,max,step}) {
  return <label className="adSlider">
    <span>{label}<b>{format}</b></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e=>set(+e.target.value)}/>
  </label>;
}

export function AdPlanner({plans}) {
  const [spend,setSpend]=useState(150), [price,setPrice]=useState(plans[0]?.price||19);
  const [rates,setRates]=useState(scenarios[1]);
  const model=forecast({...rates,spend,price});
  const set=field=>value=>setRates(prev=>({...prev,label:'', [field]:value}));
  return <>
    <div className="bar"><div><h1>Ad planner</h1>
      <p className="mid">Estimate a US campaign in USD. Changing these numbers only updates this forecast.</p></div></div>
    <div className="adPlanner">
      <section className="adminPanel">
        <h2>Test assumptions</h2>
        <div className="adPresets">{scenarios.map(s=><button key={s.label} aria-pressed={rates.label===s.label}
          onClick={()=>setRates(s)}>{s.label}</button>)}</div>
        <Slider label="Budget" format={money(spend)+' · AED '+number(spend*aed)} value={spend} min={25} max={3000} step={25} set={setSpend}/>
        <Slider label="Cost per website click" format={money(rates.cpc,2)} value={rates.cpc} min={0.1} max={4} step={0.05} set={set('cpc')}/>
        <Slider label="Clicks to signups" format={rates.signup+'%'} value={rates.signup} min={0} max={30} step={0.5} set={set('signup')}/>
        <Slider label="Signups to plans in 6 months" format={rates.paid+'%'} value={rates.paid} min={0} max={15} step={0.5} set={set('paid')}/>
        <label className="field">First payment per buyer<select className="inp" value={price} onChange={e=>setPrice(+e.target.value)}>
          {plans.map(p=><option key={p.name} value={p.price}>{p.name} · {money(p.price,2)}</option>)}
        </select></label>
      </section>
      <section className="adminPanel adResults">
        <h2>Expected results</h2>
        <div className="adFunnel">
          <div><span>Website clicks</span><b>{number(model.clicks)}</b></div>
          <div><span>Free signups</span><b>{number(model.signups,1)}</b></div>
          <div><span>New subscribers</span><b>{number(model.buyers,2)}</b></div>
        </div>
        <p>With {number(model.clicks)} clicks, the estimated chance of zero subscriptions is <strong>{number(model.chanceNone*100,1)}%</strong>. Fractions are averages across repeated campaigns.</p>
        <dl>{[['Cost per signup',money(model.costPerSignup,2)],['Cost per subscriber',money(model.costPerBuyer,2)],
          ['Expected first payments',money(model.firstPayments,2)],['Break-even click cost on first payments',money(model.breakEvenClick,3)]].map(([label,value])=>
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <p>Assumes independent clicks with equal odds. Excludes renewals, packs, refunds, fees and operating costs.</p>
      </section>
      <section className="adminPanel adCompare">
        <h2>Same budget, different outcomes</h2>
        <div className="tw"><table><thead><tr>{['Scenario','Click cost','Signup rate','Plan rate','Signups','Subscribers','Cost per buyer'].map(label=><th key={label}>{label}</th>)}</tr></thead>
        <tbody>{scenarios.map(s=>{
          const r=forecast({...s,spend,price});
          return <tr key={s.label}><td>{s.label}</td><td>{money(s.cpc,2)}</td><td>{s.signup}%</td><td>{s.paid}%</td>
            <td>{number(r.signups,1)}</td><td>{number(r.buyers,2)}</td><td>{money(r.costPerBuyer,2)}</td></tr>;
        })}</tbody></table></div>
        <p className="mid">These are planning assumptions. Compare actual website click costs with <a href="https://www.wordstream.com/blog/instagram-ads-cost">WordStream</a> and conversion rates with <a href="https://chartmogul.com/reports/saas-conversion-report/">ChartMogul</a>. Both cover wider markets than Jellycut. Currency uses 3.6725 AED per USD.</p>
      </section>
    </div>
  </>;
}
