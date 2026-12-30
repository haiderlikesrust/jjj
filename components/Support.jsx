'use client';
import { Fragment, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  ArrowLeft, ArrowUp, ClockCounterClockwise, DotsThree, FilmStrip, Sparkle, CreditCard, SlidersHorizontal, CaretLeft, CaretRight, ChatCircleDots, CheckCircle, Flag, Headset, LockSimple,
  MagnifyingGlass, PaperPlaneRight, Plus, UserCircle, X
} from '@phosphor-icons/react/ssr';
import { call } from './api';
import './support.css';

const stamp = ms => new Date(ms).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const age = ms => {
  const mins = Math.max(0,Math.floor((Date.now()-ms)/60000));
  return mins < 1 ? 'Now' : mins < 60 ? mins+'m' : mins<1440 ? Math.floor(mins/60)+'h' : Math.floor(mins/1440)+'d';
};
const prompts = [
  ['Video details','Which video were you editing, and what happened just before the issue?'],
  ['Billing details','Please share your order ID so we can look it up. Keep card details and passwords private.'],
  ['Investigating','Thanks for reporting this. We’re looking into it and will follow up in this conversation.'],
  ['Check a fix','Could you refresh Jellycut and try again? Let us know if you still see the issue.']
];
const filters = [['open','Open'],['waiting','Needs reply'],['mine','Mine'],['free','Unassigned'],['priority','Priority'],['closed','Closed']];
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join('');

export function SupportChat({ compact, onOpen }) {
  const [shown,setShown] = useState(false), [badge,setBadge] = useState(0);
  const dialog = useRef(null);
  useEffect(() => {
    if (shown) { dialog.current.showModal(); return; }
    let active = true;
    const check = async () => {
      if (document.hidden) return;
      try {
        const r = await call('/api/support?badge=1');
        if (active) setBadge(r.unread);
      } catch { /* The next poll will retry. */ }
    };
    check();
    const timer = setInterval(check,15000);
    document.addEventListener('visibilitychange',check);
    return () => { active=false; clearInterval(timer); document.removeEventListener('visibilitychange',check); };
  }, [shown]);
  return <>
    <button className={compact?'btn ic supportLauncher miniSupport':'supportLauncher'} title="Support"
      aria-label={'Support' + (badge ? ', '+badge+' unread' : '')}
      onClick={() => { onOpen?.();setShown(true); }}>
      <ChatCircleDots weight={badge?'fill':'regular'} size={21} />{!compact && <span>Support</span>}
      {badge>0 && <b aria-live="polite">{badge}</b>}
    </button>
    {shown && createPortal(<dialog ref={dialog} className="ticketDialog" aria-label="Jellycut support"
      onClose={()=>setShown(false)} onClick={e=>{if(e.target===dialog.current) dialog.current.close();}}>
      <SupportDesk dismiss={()=>dialog.current.close()}/>
    </dialog>,document.body)}
  </>;
}

function Queue({ state, selected, pick, page, setPage, inbox, fresh }) {
  return <div className="ticketQueue">
    {!inbox && !state.tickets.some(t=>t.status==='open') && page===1 && <button className="btn ink s" onClick={fresh}><Plus />New ticket</button>}
    {state.tickets.map(t=><button key={t.id} className="ticketCard" aria-pressed={selected===t.id} onClick={()=>pick(t.id)}>
      <strong>{inbox?t.name:t.category}{!!t.priority && <Flag weight="fill" color="#cb2052"/>}<time>{age(t.updated)}</time></strong>
      <span>{t.subject}</span>
      <small>{!!t.unread && <b>{t.unread} new</b>}{t.status==='closed'?'Closed':inbox?(t.last==='customer'?'Needs reply':'Waiting on customer'):'Open'}
        {inbox && <> · {t.category}{t.assigned?' · Assigned':''}</>}</small>
    </button>)}
    {!state.total && <p className="ticketMuted">No matching tickets</p>}
    {state.pages>1 && <div className="ticketRow">
      <button disabled={page<=1} onClick={()=>setPage(page-1)} aria-label="Previous tickets"><CaretLeft /></button>
      {state.page} / {state.pages}
      <button disabled={page>=state.pages} onClick={()=>setPage(page+1)} aria-label="Next tickets"><CaretRight /></button>
    </div>}
  </div>;
}

const topics = [['General',ChatCircleDots],['Billing',CreditCard],['Editor',SlidersHorizontal],['Exports',FilmStrip],['Generation',Sparkle],['Account',UserCircle]];
const bubbleTime=ms=>new Date(ms).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const dateLabel=ms=>new Date(ms).toDateString()===new Date().toDateString()?'Today':new Date(ms).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
function Avatar() {
  return <span className="chatFox"><img src="/art/characters/fox/happy.webp" alt="" /></span>;
}

function ChatHeader({active, list, setList, dismiss, hasHistory, close, pending}) {
  const [actions,setActions]=useState(false);
  const menu=useRef(null);
  useEffect(()=>{
    if (!actions) return;
    const hide=e=>{if(!menu.current?.contains(e.target))setActions(false);};
    document.addEventListener('pointerdown',hide);
    return ()=>document.removeEventListener('pointerdown',hide);
  },[actions]);
  return <header className="chatHead">
    {list ? <button aria-label="Back to conversation" onClick={()=>setList(false)}><ArrowLeft size={21}/></button> : <Avatar/>}
    <section><h2>{list?'Ticket history':'Jellycut support'}</h2>
      <p>{list?'Your conversations':active?active.category+' · #'+active.id.slice(-6)+(active.status==='closed'?' · Closed':''):'Start a conversation'}</p>
    </section>
    {!list&&hasHistory&&<div ref={menu}>
      <button aria-label="Ticket actions" aria-expanded={actions} onClick={()=>setActions(!actions)}><DotsThree size={23} weight="bold"/></button>
      {actions && <div className="ticketMenu">
        <button onClick={()=>{setActions(false);setList(true);}}><ClockCounterClockwise size={18}/>Ticket history</button>
        {active?.status==='open' && <button disabled={pending} onClick={()=>{setActions(false);close();}}><CheckCircle size={18}/>Close ticket</button>}
      </div>}
    </div>}
    <button aria-label="Close support" onClick={dismiss}><X size={18} weight="bold"/></button>
  </header>;
}

function MessageList({ messages, inbox, more, earlier }) {
  const box = useRef(null), nearEnd=useRef(true);
  const last=messages.at(-1)?.id;
  useEffect(()=>{
    const el=box.current;
    if (nearEnd.current) el.scrollTop=el.scrollHeight;
  },[last]);
  return <div ref={box} className="ticketMessages" role="log" aria-label="Conversation" aria-live="polite"
    onScroll={e=>{const el=e.currentTarget;nearEnd.current=el.scrollHeight-el.scrollTop-el.clientHeight<90;}}>
    {more && <button className="ticketLink" onClick={earlier}>Show earlier messages</button>}
    {messages.map((m,i)=>{
      if (m.author==='system') return <p className="ticketNotice" key={m.id}>{m.body}</p>;
      const customer=m.author==='customer', own=inbox?!customer:customer;
      if (!inbox) {
        const same=i>0 && messages[i-1].author===m.author && m.created-messages[i-1].created<60000;
        return <Fragment key={m.id}>
          {(!i || dateLabel(m.created)!==dateLabel(messages[i-1].created)) && <div className="chatDay">{dateLabel(m.created)}</div>}
          <div className={'chatTurn'+(own?' fromMe':'')+(same?' continued':'')}>
            {!own && !same && <Avatar/>}
            <div><div className="chatBubble">{m.body}</div>
              <time title={stamp(m.created)}>{!own && !same && 'Jellycut  ·  '}{bubbleTime(m.created)}</time>
            </div>
          </div>
        </Fragment>;
      }
      return <div key={m.id} className={own?'ticketLine own':'ticketLine'}>
        <small>{customer?(inbox?'Customer':'You'):inbox&&m.author==='discord'?'Support via Discord':'Support'} · {stamp(m.created)}</small>
        <div>{m.body}</div>
      </div>;
    })}
  </div>;
}

export function SupportDesk({ inbox=false, dismiss }) {
  const [data,setData]=useState(null), [id,setId]=useState(''), [view,setView]=useState('open'), [q,setQ]=useState('');
  const [page,setPage]=useState(1), [list,setList]=useState(false), [fresh,setFresh]=useState(false);
  const [detail,setDetail]=useState(false), [pending,setPending]=useState(false), [error,setError]=useState('');
  const [offline,setOffline]=useState(false), [category,setCategory]=useState('General');
  const [mode,setMode]=useState('send'), [drafts,setDrafts]=useState({}), [version,setVersion]=useState(0);
  const [older,setOlder]=useState({}), [more,setMore]=useState(true);
  const lastRead=useRef(0), lock=useRef(false), attempt=useRef(null);
  const active=!fresh && data?.active && (!id || id===data.active.id) ? data.active : null;
  const key=(active?.id||'new')+'-'+mode, draft=drafts[key]||'';
  const setDraft=text=>setDrafts(prev=>({...prev,[key]:text}));
  const closed=active?.status==='closed';
  const refresh=()=>setVersion(v=>v+1);
  function pick(value) {
    setId(value);setFresh(false);setDetail(true);setList(false);setError('');setMode('send');
    setOlder({});setMore(true);
  }
  function reset() {
    pick('');setPage(1);setData(null);setDetail(false);
  }
  function start() {
    pick(''); setFresh(true); setCategory('General');
  }
  useEffect(()=>{
    let current=true, timer;
    const load=async()=>{
      if (!document.hidden) {
        try {
          const params = new URLSearchParams({id,view,q,page:String(page),closed:view==='closed'?'1':'0',inbox:inbox?'1':'0'});
          const next=await call('/api/support?'+params);
          if (!current) return;
          setData(next);setOffline(false);
          if (!id && !fresh && next.active) setId(next.active.id);
          if (next.page!==page) setPage(next.page);
        } catch {
          if (current) setOffline(true);
        }
      }
      if (current) timer=setTimeout(load,3500);
    };
    timer=setTimeout(load,q?220:0);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{current=false;clearTimeout(timer);document.removeEventListener('visibilitychange',refresh);};
  },[inbox,id,view,q,page,fresh,version]);

  useEffect(()=>{
    const last=data?.messages.at(-1)?.id;
    if (inbox || list || !active || !last || lastRead.current===last || document.hidden) return;
    lastRead.current=last;
    call('/api/support','POST',{action:'read',id:active.id,last}).catch(()=>{lastRead.current=0;});
  },[data,active,list,inbox]);

  async function earlier() {
    const first=older[active.id]?.[0]||data.messages[0];
    try {
      const r=await call('/api/support?'+new URLSearchParams({id:active.id,inbox:inbox?'1':'0',before:String(first.id)}));
      setOlder(old=>({...old,[active.id]:[...r.messages,...(old[active.id]||[])]}));
      setMore(r.more);
    } catch (e) {setError(e.message);}
  }
  async function send(action) {
    if (lock.current || (id && !active && !fresh)) return;
    if (action==='close' && !confirm('Close this support ticket? You can still read the conversation.')) return;
    const payload={inbox,id:active?.id,action,category,priority:!active?.priority,text:['send','note'].includes(action)?draft.trim():''};
    const signature=JSON.stringify(payload);
    if (attempt.current?.signature!==signature) attempt.current={signature,request:newKey()};
    lock.current=true;setPending(true);setError('');
    try {
      const result=await call('/api/support','POST',{...payload,request:attempt.current.request});
      attempt.current=null;
      if (action==='send'||action==='note') setDraft('');
      if (action==='send' && !active) { pick(result.id);setPage(1); }
      if (['close','reopen'].includes(action)) {setMode('send'); if (inbox) {setView(action==='close'?'closed':'open');setPage(1);} }
      refresh();
    } catch (e) {setError(e.message);refresh();}
    finally {lock.current=false;setPending(false);}
  }
  useEffect(()=>{
    if(inbox && data) window.dispatchEvent(new CustomEvent('support-waiting',{detail:data.counts.waiting}));
  },[inbox,data]);
  const queue=data && <Queue state={data} selected={active?.id} pick={pick} inbox={inbox} page={page}
    setPage={value=>{if (inbox) { pick('');setDetail(false); } setPage(value);}} fresh={start}/>;
  const newTicket=!inbox && (fresh || (data && !data.total && !id));
  const note=mode==='note';
  const previous=active && older[active.id] || [];
  return <div className={'supportDesk '+(inbox?'inbox':'customerChat')} data-detail={detail}>
    {inbox ? <header className="supportTitle">
      <div><h1>Support {data && <small>{data.counts.open} open</small>}</h1>
        <p>{data?data.counts.waiting+' awaiting a reply · '+data.counts.priority+' high priority':'Loading tickets…'}</p></div>
      {data && <span className="ticketSource">{data.server?'Discord configured':'Web inbox'}</span>}
    </header> : <ChatHeader active={active} list={list} setList={setList} dismiss={dismiss} pending={pending}
      hasHistory={!!data?.total} close={()=>send('close')}/>}
    {offline && <p role="alert" className="chatError">Connection lost. Retrying… <button onClick={refresh}>Retry now</button></p>}
    <div className="ticketBody">
      {inbox && <aside className="ticketSidebar">
        <label><MagnifyingGlass size={20}/><input placeholder="Name, email, ticket or message" type="search" value={q}
          aria-label="Search tickets" onChange={e=>{setQ(e.target.value);reset();}}/></label>
        <div className="ticketFilters">{filters.map(([value,label])=><button key={value}
          aria-pressed={view===value} onClick={()=>{reset();setView(value);}}>{label}
          {value!=='closed' && data && <b>{data.counts[value]}</b>}</button>)}</div>
        {queue}
      </aside>}
      <section className="ticketThread">
        {list ? queue : !data || (id&&!active&&!fresh) ? <p className="ticketMuted">Loading conversation…</p>
        : newTicket ? <div className="ticketWelcome">
          <div className="welcomeArt"><img src="/art/characters/fox/happy.webp" alt="" /><Sparkle size={23} weight="fill"/><Sparkle size={16} weight="fill"/></div>
          <h3>How can we help?</h3><p>Pick a topic, then send us a message.</p>
          <div className="topicTiles">{topics.map(([name,Icon])=>
            <button key={name} aria-pressed={category===name} onClick={()=>setCategory(name)}><Icon size={19} weight="bold"/>{name}</button>)}</div>
          <small>We’ll reply here. Keep passwords and card details private.{data.discord?' Messages are shared with our team on Discord.':''}</small>
        </div> : !active ? <div className="ticketEmpty"><ChatCircleDots size={44}/><h3>No tickets here</h3><p>New conversations appear automatically.</p></div>
        : <>
          {inbox && <div className="ticketHeader">
            <div className="ticketRow"><button className="queueBack" aria-label="Back to tickets" onClick={()=>setDetail(false)}><ArrowLeft size={20}/></button>
              <div className="ticketPerson"><strong>{active.name}</strong>
                <Link href={{pathname:'/admin/users',query:{q:active.email}}}>{active.email}</Link></div>
              <button className="btn ink s" disabled={pending} onClick={()=>send(closed?'reopen':'close')}>{closed?'Reopen':'Resolve'}</button>
            </div>
            <div className="ticketMeta">{active.plan} · {active.credits} credits · {active.category} · #{active.id.slice(-6)} · {stamp(active.created)}</div>
            <div className="ticketTools">
              <button disabled={pending||!!active.assigned&&!active.mine} onClick={()=>send(active.mine?'release':'claim')}>
                <UserCircle size={17}/>{active.mine?'Unassign me':active.assigned||'Assign to me'}</button>
              <button disabled={pending} aria-pressed={!!active.priority} onClick={()=>send('priority')}>
                <Flag weight={active.priority?'fill':'regular'}/>Priority</button>
              {active.channel && data.server && <a target="_blank" rel="noreferrer" href={'https://discord.com/channels/'+data.server+'/'+active.channel}>Discord ↗</a>}
            </div>
            {data.server && active.issue && <small className="err">{active.issue}</small>}
          </div>}
          {note ? <div className="ticketMessages notes">
            <p className="ticketNotice">Private notes stay in the admin inbox.</p>
            {data.notes.map(n=><div key={n.id} className="ticketLine"><small>{n.admin} · {stamp(n.created)}</small><div>{n.body}</div></div>)}
          </div> : <MessageList key={active.id} inbox={inbox} more={more&&data.more} earlier={earlier}
              messages={[...previous,...data.messages].filter((v,i,a)=>a.findIndex(x=>x.id===v.id)===i)}/>}
        </>}
        {error && <div className="chatError" role="alert">{error}</div>}
        {!list && active && closed && <div className="ticketResolved"><CheckCircle size={18}/>Ticket closed
          {!inbox && <button className="btn ink s" onClick={()=>{const open=data.tickets.find(t=>t.status==='open');if(open)pick(open.id);else start();}}>
            {data.tickets.some(t=>t.status==='open')?'Open conversation':'New ticket'}</button>}</div>}
        {!list && active && closed && inbox && !!data.notes.length && <details className="ticketArchive"><summary>Private notes ({data.notes.length})</summary>{data.notes.map(n=><p key={n.id}>{n.admin} · {n.body}</p>)}</details>}
        {!list && (newTicket||active&&!closed) && <form className={'ticketForm'+(note?' isNote':'')} onSubmit={e=>{e.preventDefault();if(draft.trim())send(mode);}}>
          {inbox && <div className="ticketTools">
            <button type="button" aria-pressed={!note} onClick={()=>setMode('send')}>Reply</button>
            <button type="button" aria-pressed={note} onClick={()=>setMode('note')}><LockSimple/>Notes ({data.notes.length})</button>
            {!note && <select aria-label="Saved replies" value="" onChange={e=>setDraft([draft,e.target.value].filter(Boolean).join('\n').slice(0,1500))}>
              <option value="" disabled>Quick replies</option>{prompts.map(([label,value])=><option value={value} key={label}>{label}</option>)}
            </select>}
          </div>}
          <div className="ticketInput"><textarea aria-label={note?'Private note':'Message'} placeholder={note?'Write a private note…':newTicket?'Describe the issue…':'Write a reply…'}
            maxLength={1500} required rows={inbox?3:1} disabled={pending} value={draft} onChange={e=>setDraft(e.target.value)}
            onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.nativeEvent.isComposing)e.currentTarget.form.requestSubmit();}}/>
          {!inbox && <button type="submit" className="chatSend" disabled={pending||!draft.trim()} aria-label={newTicket?'Open ticket':'Send'}><ArrowUp weight="bold" size={21}/></button>}
          </div>
          {!inbox && draft.length>=1350 && <small>{1500-draft.length} characters left</small>}
          {inbox && <div className="ticketRow"><small>{draft.length} / 1500</small>
            <button type="submit" disabled={pending||!draft.trim()} className={'btn s '+(note?'ink':'red')}>
              {note?<LockSimple/>:<PaperPlaneRight weight="fill"/>}{pending?'Saving…':newTicket?'Open ticket':note?'Save note':'Send'}</button></div>}
        </form>}
      </section>
    </div>
  </div>;
}
