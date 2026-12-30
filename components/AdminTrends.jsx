'use client';
import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ChartBar, CurrencyDollar, DownloadSimple, FilmSlate, UserPlus, WarningCircle } from '@phosphor-icons/react/ssr';

const fields = [
  ['revenue', 'Revenue', CurrencyDollar, '#33755e', '#d6f4e6'],
  ['signups', 'New customers', UserPlus, '#5543ad', '#e7e2ff'],
  ['exports', 'Completed exports', FilmSlate, '#265e92', '#dceeff'],
  ['failed', 'Failed exports', WarningCircle, '#b91e49', '#ffe1ea']
];
const day = n => new Date(n).toLocaleDateString('en-GB',{ day:'numeric', month:'short', timeZone:'UTC' });
const format = (key, value) => key === 'revenue' ? value.toLocaleString('en-US',{ style:'currency',currency:'USD' }) : value.toLocaleString('en-US');
function download(data) {
  const header = 'Date (UTC),New customers,Completed exports,Failed exports,Paid orders,Revenue USD,AI cost USD';
  const rows = data.map(d => [new Date(d.day).toISOString().slice(0,10), d.signups, d.exports, d.failed, d.payments, d.revenue.toFixed(2), d.ai.toFixed(5)].join(','));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([[header,...rows].join('\r\n')], { type:'text/csv;charset=utf-8' }));
  a.download = 'jellycut-' + new Date(data[0].day).toISOString().slice(0,10) + '-' + data.length + 'd.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function AdminTrends({ report }) {
  const [metric, setMetric] = useState('exports');
  const [index, setIndex] = useState(null);
  const {data, current, prior, days} = report;
  const [, title,, colour, tint] = fields.find(([key]) => key === metric);
  const peak = Math.max(...data.map(d => d[metric]));
  const point = data[index];
  return <section className="trends" aria-label="Performance">
    <div className="metricGrid">
      {fields.map(([key,label,Icon,ink,bg]) => {
        const delta = +(current[key] - prior[key]).toFixed(2);
        const Arrow = delta < 0 ? ArrowDownRight : ArrowUpRight;
        return <button key={key} style={{'--shade':bg,'--hue':ink}} aria-pressed={key === metric}
          onClick={() => { setMetric(key); setIndex(null); }}>
          <span><Icon weight="bold" size={19} />{label}</span>
          <b>{format(key, current[key])}</b>
          <small>{delta !== 0 && <Arrow weight="bold" />}{delta === 0 ? 'No change' : format(key, Math.abs(delta)) + (delta > 0 ? ' more' : key === 'revenue' ? ' less' : ' fewer')} vs prior {days} days</small>
        </button>;
      })}
    </div>
    <div className="adminPanel activityChart" style={{'--hue':colour,'--shade':tint}}>
      <div className="row"><div className="grow"><h2>{title}</h2>
        <small>{day(data[0].day)} – {day(data.at(-1).day)} · UTC · {metric === 'revenue' ? current.payments + ' payments' : 'Daily totals'}</small>
      </div><button className="btn pale s" onClick={() => download(data)}><DownloadSimple size={18} weight="bold" />CSV</button></div>
      <div className="chartCaption" role="status">{point ? <>{day(point.day)} <b>{format(metric,point[metric])}</b></> :
        <>Previous {days} days <b>{format(metric,prior[metric])}</b></>}</div>
      <div className="dailyPlot" onPointerLeave={() => setIndex(null)}>
        {peak === 0 && <span className="plotEmpty"><ChartBar size={20} />No activity in this period</span>}
        {data.map((d,i) => <button key={d.day} onFocus={() => setIndex(i)} onBlur={() => setIndex(null)} onPointerEnter={() => setIndex(i)} onClick={() => setIndex(i)}
          aria-label={day(d.day) + ', ' + format(metric,d[metric])}
          className={index === i ? 'picked' : ''}>
          <span style={{height: peak ? (d[metric] / peak * 100) + '%' : 0}} />
          <small>{(i === 0 || i === data.length - 1 || (i % Math.ceil(days/5) === 0 && i < days-3)) && day(d.day)}</small>
        </button>)}
      </div>
    </div>
  </section>;
}
