'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FilmSlate, MagicWand, MagnifyingGlass, Palette, PencilSimple, UploadSimple } from '@phosphor-icons/react/ssr';

const colours = ['#ffdf95', '#cde7ff', '#e0d7ff', '#ffdae2', '#c6eedb', '#ffcfad'];
const make = '/app/characters/make';

function CharacterCard({ person, colour, custom, full }) {
  const { id, name, about, hue, img, happy, ready } = person;
  const edit = `${make}?${custom ? 'id' : 'base'}=${id}`;
  const start = `/app/new?who=${custom ? '' : 'lib:'}${id}`;
  const label = custom ? 'Edit' : 'Recolour';
  return <article className="castCard">
    <Link className="castStage" style={{ backgroundColor: colour }} href={ready ? start : edit}
      aria-label={ready ? `Start a video with ${name}` : `Finish creating ${name}`}>
      <span className="castArt" style={hue ? { filter: `hue-rotate(${hue}deg)` } : undefined}>
        {img && <img src={img} alt="" loading="lazy" />}
        {happy && <img src={happy} alt="" loading="lazy" />}
      </span>
      {custom && <span className="tag">{ready ? 'Yours' : 'Draft'}</span>}
    </Link>
    <div className="castInfo">
      <h3>{name}</h3>
      <p title={about || undefined}>{ready ? about || 'Custom character' : 'Finish editing to use in videos.'}</p>
      <div className="castLinks">
        {ready ? <>
          <Link className="btn s" href={start} aria-label={`Use ${name} in video`}><FilmSlate size={18} weight="bold" />Use in video</Link>
          {(custom || !full) && <Link className="castEdit" href={edit} aria-label={`${label} ${name}`} title={`${label} ${name}`}>
            {custom ? <PencilSimple size={20} weight="bold" /> : <Palette size={21} weight="bold" />}
          </Link>}
        </> : <Link className="btn ink s" href={edit}><PencilSimple weight="bold" />Finish editing</Link>}
      </div>
    </div>
  </article>;
}

export function Characters({ mine, house, max, draws }) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const full = mine.length >= max;
  const match = c => [c.name, c.about, c.base].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const groups = [
    ['all', 'All', mine.length + house.length],
    ['mine', 'Your cast', mine.length],
    ['house', 'House cast', house.length]
  ];
  const cards = [
    ...(group === 'house' ? [] : mine.filter(match).map((person, i) => ({ person, custom: true, i }))),
    ...(group === 'mine' ? [] : house.map((person, i) => ({ person, custom: false, i })).filter(({ person }) => match(person)))
  ];

  return <div className="castPage">
    <header className="castHero">
      <div>
        <h1>Characters</h1>
        <p>{full ? 'Your cast is full. Edit a saved character or use anyone in the house cast.' :
          draws ? 'Create a character once and bring them back in every episode.' : 'Recolour a house character to make a regular for your videos.'}</p>
        <div className="castActions">
          {full ? <Link className="btn ink" href="/app/billing">View plans <ArrowRight weight="bold" /></Link> :
            <>
              {draws && <Link className="btn ink" href={make}><MagicWand weight="bold" />Describe</Link>}
              {draws && <Link className="btn white" href={`${make}?method=upload`}><UploadSimple weight="bold" />Upload</Link>}
              <Link className={draws ? 'btn white' : 'btn ink'} href={`${make}?method=cast`}><Palette weight="bold" />Recolour</Link>
            </>}
        </div>
      </div>
      <div className="castPortrait" aria-hidden="true">
        <img src="/art/characters/robot/happy.webp" alt="" />
        <img src="/art/characters/fox/point.webp" alt="" />
        <img src="/art/characters/knight/happy.webp" alt="" />
      </div>
    </header>
    <div className="castTools">
      <div className="videoFilters" role="group" aria-label="Filter characters">
        {groups.map(([key, label, count]) => <button key={key} aria-pressed={group === key} onClick={() => setGroup(key)}>
          {label} <span>{count}</span>
        </button>)}
      </div>
      <label className="castSearch"><MagnifyingGlass size={19} weight="bold" />
        <input type="search" aria-label="Search characters" placeholder="Search characters" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
    </div>
    <div className="castSummary">
      <h2 aria-live="polite">{query.trim() ? `${cards.length} result${cards.length === 1 ? '' : 's'}` : group === 'mine' ? 'Your cast' : group === 'house' || !mine.length ? 'House cast' : 'All characters'}</h2>
      <div><meter min={0} max={max} value={mine.length} aria-label="Character slots used" />{mine.length} of {max} {max === 1 ? 'slot' : 'slots'} used</div>
    </div>
    {cards.length > 0 ? <div className="castGrid">
      {cards.map(({ person, custom, i }) => <CharacterCard key={person.id} person={person}
        colour={colours[i % colours.length]} custom={custom} full={full} />)}
    </div> : <div className="emptyResults">
      {!query.trim() && group === 'mine' ? <>
        <img src="/art/characters/cat/happy.webp" width="92" alt="" />
        <h3>No saved characters yet</h3>
        <Link href={make} className="btn ink">Create your first character</Link>
      </> : <>
        <MagnifyingGlass size={30} /><h3>No matching characters</h3>
        <button className="btn white s" onClick={() => { setQuery(''); setGroup('all'); }}>Show all characters</button>
      </>}
    </div>}
  </div>;
}
