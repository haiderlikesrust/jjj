import Link from 'next/link';
import { ArrowLeft, ArrowRight, MagnifyingGlass, Tray } from '@phosphor-icons/react/ssr';

export function AdminRecords({ result, title, description, empty, children, actions }) {
  const { rows,total,page,pages,params,path,filters,q,placeholder } = result;
  const to = p => path + '?' + new URLSearchParams({ ...params,p });
  const filtered = Object.keys(params).length > 0;
  return <>
    <div className="bar"><div><h1>{title} <small>{total.toLocaleString('en-US')}</small></h1>
      <p className="mid">{description}</p></div>{actions}</div>
    <form className="recordSearch" action={path} key={JSON.stringify(params)}>
      <label><MagnifyingGlass weight="bold" size={19} />
        <input type="search" name="q" aria-label={placeholder} placeholder={placeholder} defaultValue={q} maxLength={120} /></label>
      {filters.map(f => <select key={f.key} name={f.key} aria-label={f.label} defaultValue={f.value}>
        <option value="">{f.label}</option>
        {Object.entries(f.choices).map(([v,label]) => <option key={v} value={v}>{label}</option>)}
      </select>)}
      <button className="btn ink s">Search</button>
      {filtered && <Link href={path} className="resetSearch">Clear</Link>}
    </form>
    {rows.length ? <div className="records">{children}</div> :
      <div className="adminEmpty"><Tray size={38} weight="duotone" /><h2>{filtered ? 'No matching records' : empty}</h2>
        {filtered && <Link className="btn pale s" href={path}>Clear filters</Link>}
      </div>}
    {pages > 1 && <nav className="pages" aria-label="Result pages"><span>Page {page} of {pages}</span>
      {page > 1 && <Link className="btn s white" href={to(page - 1)}><ArrowLeft />Previous</Link>}
      {page < pages && <Link className="btn s white" href={to(page + 1)}>Next<ArrowRight /></Link>}
    </nav>}
  </>;
}
