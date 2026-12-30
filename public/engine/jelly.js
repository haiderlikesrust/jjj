/* Jellycut video engine. Draws any moment of a project from its time in seconds, so the
   live editor preview and the exported MP4 come from exactly the same code.
   Rules: never read the clock, never use Math.random, always set everything from t. */
(function (G) {
  /* The look being drawn right now. Each look has its own lettering, paper and boxes. */
  let SK = 'pop'; const WIDE = { chalk: 0.45, notebook: 0.45, comic: 0.43, poster: 0.43 }, GROW = { chalk: 1.42, notebook: 1.34, comic: 1.2, poster: 1.34 };
  const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const pr = (t, s, d) => cl((t - s) / d);
  const out = (x) => 1 - (1 - x) ** 3;
  const back = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);
  const io = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
  const mix = (a, b, x) => a + (b - a) * x;
  const wave = (t, hz, ph = 0) => Math.sin((t * hz + ph) * Math.PI * 2);
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
  const css = (el, o) => { for (const k in o) el.style[k] = o[k]; };
  const tf = (el, x, y, s = 1, r = 0) => { el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg) scale(${s.toFixed(4)})`; };
  const fit = (s, base, room) => Math.min(base * (GROW[SK] || 1), Math.floor(room / Math.max(1, String(s || '').length * (WIDE[SK] || 0.56))));

  const PALETTES = {
    peach: { a: '#FFA184', b: '#FFB79E', ink: '#2B1E4A', tag: '#1FA573', hi: '#FFD84D', soft: '#FFF3EC' },
    blush: { a: '#FF9DB0', b: '#FFB4C2', ink: '#3A1840', tag: '#6A4BD8', hi: '#FFE066', soft: '#FFF0F3' },
    butter: { a: '#FFD362', b: '#FFDF86', ink: '#2E2348', tag: '#F0536F', hi: '#FFFFFF', soft: '#FFF9E3' },
    mint: { a: '#86DBBE', b: '#A0E6CE', ink: '#123B45', tag: '#F0536F', hi: '#FFE066', soft: '#EFFBF6' },
    sky: { a: '#80C1FF', b: '#9DD0FF', ink: '#1C2458', tag: '#F0536F', hi: '#FFE066', soft: '#EFF7FF' },
    lilac: { a: '#B9A4FF', b: '#C9B8FF', ink: '#2A1A57', tag: '#1FA573', hi: '#FFE066', soft: '#F5F1FF' },
    grape: { a: '#7B4E9C', b: '#8C5EAE', ink: '#22103A', tag: '#1FA573', hi: '#FFD84D', soft: '#F6EDFB' },
    night: { a: '#26234F', b: '#322E66', ink: '#121033', tag: '#FF5C7A', hi: '#FFD84D', soft: '#ECEBFF' }
  };
  const BOARD = { peach: '#5A372B', blush: '#5A3040', butter: '#4B4526', mint: '#1F4A3D', sky: '#22405E', lilac: '#393259', grape: '#3B2449', night: '#22262E' }, NEON = { peach: '#FF9A6B', blush: '#FF6FA3', butter: '#FFD84D', mint: '#4BF0C0', sky: '#4CC9FF', lilac: '#B08CFF', grape: '#E07BFF', night: '#FF5C9A' }, MARK = { peach: '#FFC2A8', blush: '#FFC0CF', butter: '#FFE58A', mint: '#B4EED6', sky: '#BFE0FF', lilac: '#DCCFFF', grape: '#E9C8F5', night: '#CFCBF5' };
  /* Any colour at all: a hex value becomes a full set of matching colours. */
  function anyColour(x) { const v = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)), to = (k, b) => '#' + v.map((c, i) => Math.round(c + ([255, 255, 255][i] * b - c * (b ? 1 : 0)) * k * (b ? 1 : 0) + (b ? 0 : -c * k)).toString(16).padStart(2, '0')).join(''), light = (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11) / 255; return { a: x, b: to(0.22, 1), ink: to(light < 0.25 ? 0.6 : 0.78, 0), tag: light > 0.5 && v[0] > v[2] ? '#2F7BE8' : '#E5305A', hi: '#FFE066', soft: to(0.85, 1) }; }
  function dress(name) {
    const P = /^#/.test(name || '') ? anyColour(name) : PALETTES[name] || PALETTES.peach;
    if (SK === 'chalk') return { ...P, a: BOARD[name] || BOARD.mint, b: BOARD[name] || BOARD.mint, ink: '#F7F2E4', line: '#F7F2E4', tag: '#8FE0B0', hi: '#FFE07A', cap: '#F7F2E4', card: '#F7F2E4', ct: '#24332F' };
    if (SK === 'notebook') return { ...P, a: '#FBF8EE', b: MARK[name] || MARK.butter, ink: '#26356B', line: '#26356B', tag: '#D8343F', hi: MARK[name] || MARK.butter, cap: '#26356B', now: '#D8343F' };
    if (SK === 'comic') return { ...P, ink: '#141018', line: '#141018', tag: '#E8343F', cap: '#141018', now: '#D2222E' };
    if (SK === 'poster') { const dark = name === 'night' || name === 'grape'; return { ...P, ink: dark ? '#FFF6E6' : P.ink, line: P.ink, tag: dark ? '#FF5C7A' : P.ink, cap: dark ? '#FFF6E6' : P.ink, now: dark ? '#FFD84D' : '#FFFFFF', card: dark ? '#FFF6E6' : '#fff', ct: P.ink }; }
    if (SK === 'arcade') return { ...P, a: '#120C38', b: '#1D1552', ink: NEON[name] || NEON.sky, line: '#0B0726', tag: NEON[name] || NEON.sky, hi: '#FFE95C', cap: '#fff', now: '#FFE95C', card: '#1D1552', ct: '#fff' };
    return P;
  }
  const POSES = ['idle', 'happy', 'point', 'shock'];

  const CSS = `
.jc{position:relative;width:1080px;height:1920px;overflow:hidden;background:#26234F;font-family:"Jelly Display","Gabarito Variable",system-ui,sans-serif;font-weight:800;line-height:1.08;-webkit-font-smoothing:antialiased;text-align:left;letter-spacing:0}
.jc *{box-sizing:border-box;margin:0;padding:0}
.jc .sc{position:absolute;inset:0;overflow:hidden;visibility:hidden}
.jc .ab{position:absolute;left:0;top:0;transform-origin:50% 50%;will-change:transform}
.jc .fill{position:absolute;inset:0;width:100%;height:100%}
.jc svg{overflow:visible;display:block}
.jc .ln{stroke-linecap:round;stroke-linejoin:round}
.jc .cap{position:absolute;left:70px;right:70px;text-align:center;z-index:6}
.jc .cap span{display:inline-block;margin:0 .12em;white-space:pre}
.jc .cap.pop{font-size:82px;color:#fff;-webkit-text-stroke:20px var(--ink);paint-order:stroke fill}
.jc .cap.clean{font-size:62px;color:var(--ink)}
.jc .cap.clean .in{display:inline-block;background:#fff;border-radius:34px;padding:20px 40px 24px;box-shadow:0 14px 40px #0002}
.jc .cap.one{font-size:96px;color:#fff;text-shadow:0 6px 26px #0008}
.jc .cap.soft{font-family:"Jelly Serif",Georgia,serif;font-style:italic;font-weight:500;font-size:78px;line-height:1.24;color:#FFF9EC;text-shadow:0 2px 3px #000c,0 0 16px #000a,0 0 44px #0009}
.jc .badge{width:150px;height:150px;border-radius:50%;background:var(--hi);border:9px solid var(--ink);color:var(--ink);text-align:center;font-size:66px;padding-top:18px;line-height:1}
.jc .badge small{display:block;font-size:30px;font-weight:700}
.jc .lab{background:#fff;color:var(--ink);border:9px solid var(--ink);border-radius:26px;padding:12px 34px 16px;font-size:50px;white-space:nowrap}
.jc .big{background:var(--tag);color:#fff;border:9px solid var(--ink);border-radius:32px;padding:14px 40px 22px;white-space:nowrap}
.jc .ttl{color:#fff;-webkit-text-stroke:22px var(--ink);paint-order:stroke fill;text-align:center;line-height:1.02}
.jc .cm,.jc .mv,.jc .ly{position:absolute;inset:0}.jc .cm{transform-origin:50% 50%}.jc .ly{z-index:900;overflow:hidden}.jc .la{position:absolute;width:max-content;visibility:hidden}.jc .la .t{white-space:pre-wrap;overflow-wrap:break-word;line-height:1.1}.jc .la .t span{display:inline-block;white-space:pre}
.jc.k-chalk,.jc.k-notebook{font-family:"Jelly Hand","Patrick Hand",cursive;font-weight:400}.jc.k-comic{font-family:"Jelly Comic",Bangers,sans-serif;font-weight:400;letter-spacing:.03em}.jc.k-poster{font-family:"Jelly Tall",Anton,sans-serif;font-weight:400}
.k-chalk .ttl,.k-notebook .ttl,.k-poster .ttl,.k-arcade .ttl{-webkit-text-stroke:0!important}.k-chalk .ttl{color:#F7F2E4;text-shadow:0 0 2px #fff8,3px 2px 0 #fff2}.k-chalk .lab{background:none;color:var(--ink);border:7px solid var(--ink);border-radius:255px 18px 225px 18px/18px 225px 18px 255px;font-size:62px;padding:6px 34px 10px}.k-chalk .big{background:none;color:var(--hi);border:0;padding:6px 6px 0;border-radius:0;border-bottom:9px solid var(--hi)}.k-chalk .badge{background:none;color:var(--hi);border:8px solid var(--hi);border-radius:48% 52% 46% 54%/53% 47% 55% 45%;font-size:84px;padding-top:6px}.k-chalk .badge small{font-size:36px}.k-chalk .cap.pop{font-size:98px;-webkit-text-stroke:0;text-shadow:0 0 14px #0007}
.k-notebook .ttl{color:var(--ink)}.k-notebook .lab{background:none;border:0;color:var(--tag);font-size:66px;padding:12px 6px}.k-notebook .big{background:linear-gradient(100deg,transparent 1%,var(--hi) 3% 97%,transparent 99%) 0 62%/100% 70% no-repeat;color:var(--ink);border:0;border-radius:0;padding:8px 26px 14px}.k-notebook .badge{background:none;color:var(--tag);border:9px solid var(--tag);border-radius:54% 46% 50% 50%/46% 54% 48% 52%;font-size:84px;padding-top:6px;transform-origin:50%}.k-notebook .badge small{font-size:36px}.k-notebook .cap.pop{font-size:98px;-webkit-text-stroke:0}
.k-comic .ttl{color:#FFE13B;-webkit-text-stroke:24px #141018;filter:drop-shadow(12px 14px 0 #E8343F)}.k-comic .lab{background:#fff;border-radius:0;border-width:8px;font-size:58px;transform-origin:0 50%}.k-comic .big{background:#E8343F;border-radius:0;border-width:9px;box-shadow:14px 14px 0 #141018}.k-comic .badge{border-radius:0;font-size:86px;padding-top:10px}.k-comic .badge small{font-size:36px;font-weight:400}.k-comic .cap.pop{font-size:78px;-webkit-text-stroke:0}.k-comic .cap.pop .in{display:inline-block;background:#FFF3A6;border:8px solid #141018;padding:14px 26px 12px;box-shadow:12px 12px 0 #141018}.k-comic .sd{background-image:radial-gradient(#1410182e 32%,#0000 34%)!important;background-size:40px 40px!important}
.k-poster .ttl,.k-poster .big,.k-poster .lab,.k-poster .cap,.k-poster .btnn{text-transform:uppercase}.k-poster .ttl{-webkit-text-stroke:0;color:var(--ink);line-height:1.08}.k-poster .lab{background:var(--ink);color:var(--pa);border:0;border-radius:0;padding:10px 26px 12px}.k-poster .big{background:none;border:0;border-radius:0;color:var(--ink);padding:0;line-height:1.1}.k-poster .badge{background:var(--ink);border:0;border-radius:0;color:var(--pa)}.k-poster .cap.pop{font-size:88px;-webkit-text-stroke:0}.k-poster .rep{border:0!important;border-radius:0!important;background:var(--ink)!important;color:var(--pa)!important;padding-top:18px!important}.k-poster .brr{border:0!important;border-radius:0!important;height:26px!important;background:#ffffff70!important}.k-poster .btnn{border-radius:0!important;background:var(--ink)!important;color:var(--pa)!important}
.k-arcade .ttl{color:#fff;-webkit-text-stroke:0;text-shadow:0 0 12px var(--ink),0 0 44px var(--ink),0 0 90px var(--ink)}.k-arcade .lab{background:#120C38;color:#fff;border:6px solid var(--ink);box-shadow:0 0 34px var(--ink),inset 0 0 18px var(--ink)}.k-arcade .big{background:var(--ink);color:#120C38;border:0;box-shadow:0 0 60px var(--ink)}.k-arcade .badge{background:#120C38;color:#fff;border:7px solid var(--ink);box-shadow:0 0 34px var(--ink)}.k-arcade .cap.pop{-webkit-text-stroke:0;text-shadow:0 0 18px #000,0 0 26px var(--ink)}.k-arcade .prp{filter:drop-shadow(0 0 36px var(--ink))}.k-notebook .act img{filter:drop-shadow(7px 0 0 #fff) drop-shadow(-7px 0 0 #fff) drop-shadow(0 7px 0 #fff) drop-shadow(0 -7px 0 #fff) drop-shadow(0 10px 14px #0003)}
.jc .say{background:#fff;color:#1d1420;border:8px solid #1d1420;border-radius:44px;padding:24px 40px 30px;font-size:58px;line-height:1.12;text-align:center}.jc .say i{position:absolute;left:calc(var(--tail,50%) - 24px);bottom:-37px;width:48px;height:38px;background:#fff;border:solid #1d1420;border-width:0 8px 8px 0;clip-path:polygon(-20% -20%,120% -20%,120% 120%);transform:skewX(24deg)}
.jc .mark{position:absolute;left:48px;top:52px;z-index:950;pointer-events:none;display:flex;align-items:center;min-height:78px;max-width:960px;padding:10px 21px 10px 16px;border-radius:40px;background:rgba(255,253,251,.93);border:2px solid #1b0b3826;box-shadow:0 4px 16px #190b3921;font:800 34px/1.05 "Jelly Display",sans-serif;color:#190b39;letter-spacing:-.02em;overflow-wrap:anywhere}
.jc .mark img{display:block;width:155px;height:56px;max-width:none}
.jc .mark.custom{padding:12px 24px}
`;
  function addStyle(doc) {
    if (doc.getElementById('jelly-css')) return;
    const s = doc.createElement('style'); s.id = 'jelly-css'; s.textContent = CSS; doc.head.appendChild(s);
  }

  /* ---------- shared pieces ---------- */
  let rough = 0;
  function propSvg(name, ink, size) {
    const chalk = SK === 'chalk' && ink === '#F7F2E4', q = chalk ? 'rg' + ++rough : '';
    const body = (G.JellyProps[name] || G.JellyProps.star).replaceAll('"I"', `"${ink}"`);
    return chalk ? `<svg class="ln prp" width="${size}" height="${size}" viewBox="0 0 200 200" fill="none" stroke="${ink}" stroke-width="7"><filter id="${q}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter><g filter="url(#${q})" fill-opacity=".34">${body}</g></svg>` : `<svg class="ln prp" width="${size}" height="${size}" viewBox="0 0 200 200" fill="none" stroke="${ink}" stroke-width="9">${body}</svg>`;
  }
  const DOODLE = ['M0 0h60M30-30v60', 'M0 30L30-30 60 30z', 'M30 0m-30 0a30 30 0 1 0 60 0a30 30 0 1 0-60 0', 'M0 0q15-30 30 0t30 0 30 0', 'M30-32l9 22 24 2-18 15 6 24-21-13-21 13 6-24-18-15 24-2z', 'M0 20q10-50 30-50t30 50M12 0h36', 'M0 0h50l-14-14M50 0L36 14', 'M0 26V-26l22 30L44-26v52'];
  const BACK = {
    chalk(P) {
      const r = rng(77), g = h('<svg class="fill" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice"><defs><filter id="ck' + ++rough + '"><feGaussianBlur stdDeviation="46"/></filter></defs><rect width="1080" height="1920" fill="' + P.a + '"/><g filter="url(#ck' + rough + ')" fill="#fff" opacity=".1">' + [...Array(7)].map(() => '<ellipse cx="' + r() * 1080 + '" cy="' + r() * 1920 + '" rx="' + (200 + r() * 260) + '" ry="' + (40 + r() * 70) + '" transform="rotate(' + (r() * 40 - 20) + ' 540 960)"/>').join('') + '</g><g fill="none" stroke="#F7F2E4" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".2">' + [...Array(16)].map((_, i) => '<path d="' + DOODLE[i % 8] + '" transform="translate(' + (i % 2 ? 860 + r() * 130 : 40 + r() * 110) + ' ' + (560 + Math.floor(i / 2) * 135 + r() * 60) + ') rotate(' + (r() * 50 - 25) + ') scale(' + (0.9 + r() * 0.6) + ')"/>').join('') + '</g><path d="M0 0H1080V1920H0z" fill="none" stroke="#8A5D3B" stroke-width="52"/><path d="M26 26H1054V1894H26z" fill="none" stroke="#0004" stroke-width="8"/></svg>');
      return { node: g, at() {} };
    },
    notebook(P) {
      const r = rng(12); let d = ''; for (let y = 210; y < 1920; y += 86) d += '<path d="M0 ' + y + 'H1080" stroke="#BBD3EC" stroke-width="4"/>'; for (let y = 150; y < 1920; y += 270) d += '<circle cx="44" cy="' + y + '" r="22" fill="#DAD5C6"/>';
      return { node: h('<svg class="fill" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice"><rect width="1080" height="1920" fill="' + P.a + '"/>' + d + '<path d="M112 0V1920" stroke="#F29A9A" stroke-width="5"/><g fill="none" stroke="' + P.ink + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".3">' + [...Array(8)].map((_, i) => '<path d="' + DOODLE[(i * 3) % 8] + '" transform="translate(' + (i % 2 ? 900 + r() * 90 : 150 + r() * 60) + ' ' + (640 + i * 125) + ') rotate(' + (r() * 60 - 30) + ') scale(1.1)"/>').join('') + '</g></svg>'), at() {} };
    },
    poster(P) {
      const g = h('<svg class="fill" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice"><rect width="1080" height="1920" fill="' + P.a + '"/><g><circle cx="540" cy="1090" r="470" fill="' + P.b + '"/></g><path d="M0 1690H1080V1920H0z" fill="' + P.b + '"/></svg>'), c = g.querySelector('g');
      return { node: g, at(t) { c.setAttribute('transform', 'translate(540 1090) scale(' + (1 + wave(t, 0.25) * 0.035) + ') translate(-540 -1090)'); } };
    },
    arcade(P) {
      const r = rng(5), g = h('<svg class="fill" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="ar' + ++rough + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B0726"/><stop offset=".62" stop-color="#2A1A6B"/><stop offset=".7" stop-color="' + P.ink + '" stop-opacity=".75"/></linearGradient></defs><rect width="1080" height="1920" fill="#0B0726"/><rect width="1080" height="1920" fill="url(#ar' + rough + ')"/>' + [...Array(46)].map(() => '<circle cx="' + r() * 1080 + '" cy="' + r() * 1150 + '" r="' + (1.5 + r() * 3.5) + '" fill="#fff" opacity="' + (0.3 + r() * 0.7) + '"/>').join('') + '<path d="M0 1330H1080V1920H0z" fill="#120C38"/><g stroke="' + P.ink + '" stroke-width="5" opacity=".85">' + [...Array(15)].map((_, i) => '<path d="M' + (540 + (i - 7) * 46) + ' 1330L' + (540 + (i - 7) * 330) + ' 1920"/>').join('') + '<g class="hz"></g></g></svg>'), z = g.querySelector('.hz'), L = [...Array(9)].map(() => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'path'); z.appendChild(l); return l; });
      return { node: g, at(t) { L.forEach((l, i) => { const k = (i + ((t * 0.8) % 1)) / 9, y = 1330 + 590 * k ** 2.4; l.setAttribute('d', 'M0 ' + y.toFixed(1) + 'H1080'); }); } };
    }
  };
  function backdrop(kind, P) {
    if (BACK[SK]) return BACK[SK](P);
    const b = plainBack(kind, P); if (SK !== 'comic') return b;
    const q = 'ht' + ++rough, w = h('<div class="fill"></div>'); w.appendChild(b.node); w.appendChild(h('<svg class="fill" viewBox="0 0 1080 1920"><defs><pattern id="' + q + '" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="17" cy="17" r="11" fill="#141018"/></pattern><linearGradient id="' + q + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="' + q + 'm"><rect width="1080" height="1920" fill="url(#' + q + 'g)"/></mask></defs><rect width="1080" height="1920" fill="url(#' + q + ')" mask="url(#' + q + 'm)" opacity=".3"/><path d="M0 0H1080V1920H0z" fill="none" stroke="#fff" stroke-width="56"/><path d="M28 28H1052V1892H28z" fill="none" stroke="#141018" stroke-width="12"/></svg>'));
    return { node: w, at: b.at };
  }
  function plainBack(kind, P) {
    const g = h(`<svg class="fill" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice"><rect width="1080" height="1920" fill="${P.a}"/><g></g></svg>`);
    const layer = g.querySelector('g'); let d = '';
    if (kind === 'dots') for (let y = 0; y < 15; y++) for (let x = 0; x < 9; x++) d += `<circle cx="${x * 150 + (y % 2) * 75 - 60}" cy="${y * 150 - 90}" r="26" fill="${P.b}"/>`;
    else if (kind === 'waves') for (let i = 0; i < 9; i++) d += `<path d="M-300 ${i * 240 + 60}q150-90 300 0t300 0 300 0 300 0 300 0 300 0v120q-150-90-300 0t-300 0-300 0-300 0-300 0-300 0z" fill="${P.b}"/>`;
    else if (kind === 'blobs') d = `<circle cx="150" cy="420" r="420" fill="${P.b}"/><circle cx="1010" cy="1130" r="380" fill="${P.b}"/><circle cx="220" cy="1780" r="330" fill="${P.b}"/>`;
    else for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, b = a + 0.26; d += `<path d="M540 980L${540 + 1900 * Math.cos(a)} ${980 + 1900 * Math.sin(a)}L${540 + 1900 * Math.cos(b)} ${980 + 1900 * Math.sin(b)}z" fill="${P.b}"/>`; }
    layer.innerHTML = d;
    return { node: g, at(t) {
      if (kind === 'dots') layer.setAttribute('transform', `translate(${(t * 22) % 150} ${(t * 22) % 300})`);
      else if (kind === 'waves') layer.setAttribute('transform', `translate(${((t * 50) % 600) - 300} 0)`);
      else if (kind === 'blobs') layer.setAttribute('transform', `translate(${wave(t, 0.08) * 40} ${wave(t, 0.1) * 50})`);
      else layer.setAttribute('transform', `rotate(${t * 5} 540 980)`);
    } };
  }
  /* ---------- things people can hold, throw or put anywhere ---------- */
  const PAINTED = { soda: 'soda can cola pop drink fizzy', donut: 'donut doughnut', lollipop: 'lollipop candy sweet sweets', toothbrush: 'toothbrush', glass: 'glass water cup', sugarspoon: 'sugar teaspoon', apple: 'apple fruit', meter: 'meter glucose', love: 'heart' };
  const ALIAS = { coffee: 'mug tea coffee', phone: 'phone mobile smartphone call', book: 'book newspaper magazine letter paper document page note notebook map menu contract', ball: 'ball football basketball snowball tennis volleyball', shelf: 'shelf bookshelf bookcase cupboard', barbell: 'barbell weight weights bar', dumbbell: 'dumbbell', sofa: 'sofa couch', box: 'box parcel package', gift: 'gift present', umbrella: 'umbrella', mic: 'mic microphone', pizza: 'pizza', cake: 'cake', cookie: 'cookie biscuit food snack', coin: 'coin money cash', star: 'star', rocket: 'rocket spaceship', fire: 'fire flame', plant: 'plant flower', tree: 'tree', house: 'house home', car: 'car taxi', chair: 'chair stool', carrot: 'carrot', bone: 'bone', brain: 'brain', clock: 'clock alarm', bulb: 'bulb lamp idea', milk: 'milk', balloon: 'balloon', sword: 'sword', shovel: 'shovel spade', broom: 'broom mop', spoon: 'spoon ladle', brush: 'brush paintbrush', pencil: 'pencil pen', guitar: 'guitar ukulele banjo', water: 'drop raindrop', planet: 'planet earth world', bolt: 'lightning bolt', sun: 'sun', moon: 'moon' };
  const HOLD = { barbell: { w: 1.12 }, sofa: { w: 0.95 }, dumbbell: { w: 0.26 }, shovel: { w: 0.62, r: 24 }, broom: { w: 0.66, r: 14 }, guitar: { w: 0.5, r: -62 }, spoon: { w: 0.36, r: 10 }, brush: { w: 0.32, r: 40 }, pencil: { w: 0.22, r: 30 }, mic: { w: 0.2 }, phone: { w: 0.17 }, book: { w: 0.34 }, soda: { w: 0.16 }, glass: { w: 0.17 }, coffee: { w: 0.2 }, toothbrush: { w: 0.34 }, sugarspoon: { w: 0.3 }, umbrella: { w: 0.62, y: -0.24 }, sword: { w: 0.55, y: -0.18 }, balloon: { w: 0.42, y: -0.18 }, cookie: { w: 0.17 }, box: { w: 0.42 }, gift: { w: 0.34 } };
  function thingId(name) { const q = String(name || '').toLowerCase(); if (!q) return ''; if (PAINTED[q] || G.JellyProps[q]) return q; const w = q.split(/[^a-z]+/).flatMap((x) => [x, x.replace(/e?s$/, '')]); for (const L of [PAINTED, ALIAS]) for (const k in L) if (L[k].split(' ').some((y) => w.includes(y))) return k; return w.find((x) => G.JellyProps[x]) || icon(w) || (w[0] ? 'word:' + String(name).trim().slice(0, 18) : ''); }
  const icon = (w) => { const L = G.JellyIcons || [], both = w.filter((_, i) => !(i % 2)).join('-'), k = L.find((n) => n === both) || w.map((x) => L.find((n) => n === x)).find(Boolean) || w.map((x) => x.length > 3 && L.find((n) => n.split('-').includes(x))).find(Boolean); return k ? 'icon:' + k : ''; };
  const boxed = (t) => 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 200 200" stroke="#1d1420" stroke-width="8" stroke-linejoin="round"><path d="M20 60h160v116H20z" fill="#D9A46A"/><path d="M20 60l22-28h116l22 28z" fill="#E9BE8C"/><text x="100" y="130" text-anchor="middle" stroke="none" fill="#1d1420" font-family="sans-serif" font-weight="800" font-size="' + Math.min(34, 230 / t.length) + '">' + esc(t.toUpperCase()) + '</text></svg>');
  function wearing(text, whole) { const m = whole ? [text] : [...String(text || '').matchAll(/\b(?:wearing|dressed (?:up )?(?:as|in|like)|puts on|in an?)\b([^,.;!?]*)/gi)].map((x) => x[1]), q = ' ' + m.join(' ').toLowerCase() + ' ', A = { tophat: 'top hat|magician|gentleman', partyhat: 'party hat|birthday hat', cowboy: 'cowboy|sheriff', wizard: 'wizard|witch|magic hat', chefhat: 'chef|cook', santa: 'santa|christmas hat', helmet: 'helmet|hard hat|builder', crown: 'crown|king|queen|princess|prince', cap: '\\bcap\\b|baseball|\\bhat\\b|beanie', halo: 'halo|angel', horns: 'horns|devil|viking', bow: 'hair bow|ribbon|\\bbow\\b(?! tie)', headphones: 'headphones|headset|earphones', sunglasses: 'sunglasses|shades', glasses: '(?<!sun)glasses|spectacles', mask: 'mask|superhero|thief|burglar', moustache: 'mou?stache', beard: 'beard|pirate', tie: '\\btie\\b|suit|businessman', scarf: 'scarf' }, L = []; for (const k in A) if (new RegExp(A[k]).test(q)) L.push(k); return L.filter((k, i) => !(k === 'cap' && L.some((x) => /hat|cowboy|wizard|santa/.test(x)))).slice(0, 5); }
  /* "a paper" also finds the drawing called "fake paper". */
  const drawnOf = (all, name, kind) => { const d = G.JellyDrawn?.find(all, name); if (d) return !kind || d.kind === kind ? d : null; if (kind !== 'thing' || !all || !name) return null; const w = String(name).toLowerCase().split(/[^a-z]+/).filter((x) => x.length > 2), k = Object.keys(all).find((n) => all[n].kind === 'thing' && n.split(/[^a-z]+/).some((x) => x.length > 2 && w.includes(x))); return k ? all[k] : null; };
  const thingSrc = (id, art) => (/^(?:\/|a\/|data:)/.test(id) ? id : id.startsWith('icon:') ? (art?.[id] || '/art/icons/' + id.slice(5) + '.svg') : id.startsWith('word:') ? boxed(id.slice(5)) : PAINTED[id] ? (art?.[id] || '/art/things/' + id + '.webp') : 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 200 200" fill="none" stroke="#1d1420" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">' + (G.JellyProps[id] || G.JellyProps.star).replaceAll('"I"', '"#1d1420"') + '</svg>'));

  let MADE = [];
  /* ---------- a character. Every movement is worked out by body.js from plain words. ---------- */
  function actor(ch, size, act, o = {}) {
    if (!ch || ![ch, ...(o.wear || [])].some((l) => l.src)) return null; const B = G.JellyBody, n = h('<div class="ab act" data-part="' + (o.part || 'character') + '" style="width:1080px;height:1920px;pointer-events:none"><canvas style="position:absolute;inset:0;width:1080px;height:1920px"></canvas></div>'), c = n.firstElementChild, x = c.getContext('2d'), looks = [{ at: -1, ...ch }, ...(o.wear || [])].filter((l) => l.src), wait = [], X0 = o.x ?? 540, Y0 = o.y ?? 1700;
    looks.forEach((l) => { l.pic = B.picture(l.src); wait.push(l.pic.ok); l.key = l.src; for (const k in l.rig?.layers || {}) wait.push(B.picture(l.rig.layers[k]).ok); for (const s of l.rig?.sheets || []) wait.push(B.picture(s.src).ok); if (l.rig?.look?.src) wait.push(B.picture(l.rig.look.src).ok); }); const S = B.plan(act || 'talks', o.d || 3, { home: X0, own: o.own, spots: o.spots }), items = {}; if (LINES) S.says = LINES.filter((q) => q.by === 0).map(sayOf); for (const b of S.beats) if (b.v === 'ride' && !b.thing && !b.hold) b.thing = /surf/.test(act) ? 'surfboard' : 'skateboard'; for (const b of S.beats) for (const w of [b.hold, b.thing, b.carry, b.D.hold]) { if (b.v === 'hug') continue; const mine = drawnOf(o.drawn, w, 'thing'), id = mine ? 'drawn' : thingId(w); if (w && id && !items[w]) { const p = B.picture(mine ? G.JellyDrawn.still(mine) : thingSrc(id, o.art)); items[w] = { id, hid: mine ? thingId(w) : id, p }; wait.push(p.ok); } }
    const hats = [...new Set([...wearing(o.wearing, true), ...wearing(Array.isArray(act) ? act.map((q) => q[0]).join('. ') : act)])].map((id) => { const p = B.picture('data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 200 200" overflow="visible" fill="none" stroke="#1d1420" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">' + G.JellyWear[id] + '</svg>')); wait.push(p.ok); return { id, p }; });
    const onFace = hats.length ? (x, R) => { const e = R.eyes, ex = (e[0][0] + e.at(-1)[0]) / 2, ey = e[0][1], span = e.at(-1)[0] - e[0][0] + e[0][2] * 2, [l, r, top] = R.face || [ex - span * 1.4, ex + span * 1.4, ey - span * 1.4], w = Math.min((r - l) * 0.96, span * 3.4); for (const { id, p } of hats) { const d = (cx, cy, z) => x.drawImage(p.i, cx - z / 2, cy - z / 2, z, z); if (/glasses|mask/.test(id)) d(ex, ey, Math.max(span * 1.5, w * 0.72)); else if (id === 'moustache') d(R.mouth[0], R.mouth[1] - R.mouth[2] * 0.2, R.mouth[2] * 1.7); else if (id === 'beard') d(R.mouth[0], R.mouth[1] + w * 0.24, w * 0.8); else if (id === 'tie' || id === 'scarf') d(R.neck ? ex : R.mouth[0], (R.neck || R.mouth[1] + w * 0.36) + w * (id === 'tie' ? 0.3 : 0.12), w * (id === 'tie' ? 0.5 : 0.8)); else if (id === 'headphones') d(ex, ey - w * 0.42, w * 1.16); else { const z = w * 0.95; d(ex, Math.max(top + w * 0.16, 0) - z * 0.42, z); } } } : null;
    const first = looks[0].rig, size0 = first ? size * cl((first.floor / Math.max(first.w * 0.8, first.floor)), 0.6, 1) : size;
    if (first) { const leg = first.floor - (first.legs[0][1] + first.legs[2][1]) / 2; S.leg = ((first.step || Math.max(leg, first.floor * 0.17)) * size0) / first.floor; } S.seed = o.seed || 0;
    const holding = (n) => { const b = n.go; if (!b) return null; const own = [b.hold, b.thing, b.carry].find((w) => items[w]), name = own || (items[n.hold] ? n.hold : ''); if (!name || (b.v === 'throw' && n.p > 0.5) || (b.v === 'pick' && n.p < 0.5) || (b.v === 'give' && n.p > 0.95)) return null; return items[name]; };
    const me = { node: n, wait, plan: S, rest() { if (c.width > 1) c.width = c.height = 1; }, at(t, k = {}) {
      if (c.width !== 1080) { c.width = 1080; c.height = 1920; } x.clearRect(0, 0, 1080, 1920); const L = looks.findLast((l) => t >= l.at) || looks[0], R = L.rig, X = k.x, Y = k.y ?? Y0;
      if (!L.pic.i.complete || !L.pic.i.naturalWidth) return; if (!R) { const i = L.pic.i, w = size0 * (i.naturalWidth / i.naturalHeight); x.save(); x.translate(X ?? X0, Y); x.rotate(Math.sin(t * 5) * 0.03); x.scale(1, 1 + Math.sin(t * 10) * 0.012); x.drawImage(i, -w / 2, -size0, w, size0); x.restore(); return; }
      const q = B.pose(R, S, t); if (o.flip) q.flip = !q.flip; const it = holding(q), lie = q.keep * Math.abs(Math.sin(q.rot * Math.PI / 180)), px0 = X != null ? X + (q.X - X0) : q.X, half = Math.min(500, size0 * q.s * 0.56), px = lie > 0.01 && px0 > -60 && px0 < 1140 ? mix(px0, cl(px0, half + 24, 1056 - half), lie) : px0; if (o.shadow !== false) { const up = cl(1 - q.y * 1.4, 0.25, 1); x.save(); x.globalAlpha = 0.17 * up * q.fade; x.fillStyle = '#1d1420'; x.beginPath(); x.ellipse(px + q.x * size0, Y + size0 * 0.004, size0 * (Math.abs(q.rot) > 45 ? 0.42 : 0.24) * up * Math.max(0, q.s), size0 * 0.026 * up, 0, 0, 7); x.fill(); x.restore(); }
      const held = it && it.p.i.naturalWidth ? (x, H, q, m) => { const f = HOLD[it.hid] || { w: 0.3 }, two = (S.beats.length && (q.both || (q.go.v === 'lift'))) || ['read', 'push'].includes(q.go.v), w = f.w * m.H * (two && it.id !== 'barbell' && it.id !== 'book' ? 1.1 : 1) * (R.neck ? 1 : 0.85), i = it.p.i, hh = w * (i.naturalHeight / i.naturalWidth), [a, b] = [H[0].Z, H[1].Z]; x.save(); if (two) { x.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (it.id === 'barbell' ? 0 : hh * 0.28)); x.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); } else { x.translate(b[0], b[1] + (f.y || 0) * m.H); x.rotate((f.r || 0) * Math.PI / 180 + (Math.abs(q.rot) > 30 ? 0 : cl(H[1].a * 0.3, -0.42, 0.42)) * (f.still ? 0 : 1)); } x.drawImage(i, -w / 2, -hh / 2, w, hh); x.restore(); } : null;
      const ride = it && q.go.D.f && /^(?:ride|drive)$/.test(q.go.v) && it.p.i.naturalWidth, board = () => { const w = size0 * (it.id === 'skateboard' || it.id === 'surfboard' ? 0.62 : 0.86), hh = w * (it.p.i.naturalHeight / it.p.i.naturalWidth), low = it.id === 'skateboard' ? 0.5 : it.id === 'surfboard' ? 0.42 : 0.86; x.save(); x.translate(px + q.x * size0, Y + size0 * 0.03); if (q.flip) x.scale(-1, 1); x.drawImage(it.p.i, -w / 2, -hh * low, w, hh); x.restore(); };
      const out = B.draw(x, L.pic.i, R, q, { X: px, Y, size: size0 * (k.s ?? 1), t, hue: +ch.hue || 0, seed: o.seed || 0, key: L.key, held: ride ? null : held, talk: o.talk !== false, onFace }); if (!out) return out; if (ride) board(); if (hats.some((q) => !/glasses|mask|moustache|beard|tie|scarf|headphones/.test(q.id))) out.head = [out.head[0], out.head[1] - size0 * 0.2 * (k.s ?? 1)];
      /* A thrown thing keeps flying. */
      const b = q.go; if (b?.v === 'throw' && q.p > 0.5) { const w = [b.thing, b.hold, b.carry].find((w) => items[w]); if (w) { const i = items[w].p.i, v = (q.p - 0.5) * b.len * 1.6, dir = b.to === 'left' || q.flip ? -1 : 1, z = (HOLD[items[w].hid]?.w || 0.24) * size0; x.save(); x.translate(out.hands[1][0] + dir * v * 1300, out.hands[1][1] - v * 700 + v * v * 1500); x.rotate(v * 9 * dir); x.drawImage(i, -z / 2, -z / 2, z, z * (i.naturalHeight / i.naturalWidth)); x.restore(); } }
      return out;
    } }; MADE.push(me); return me;
  }
  /* What a character does when nobody said: s.act always wins. */
  const doing = (s, usual) => (s.act && s.act !== 'still' ? s.act : s.act === 'still' ? 'stands' : usual);
  let LINES = null; const sayOf = (q) => [q.at, q.at + q.dur, q.env || '', q.text || ''];
  function captions(sc, d, mode, P, y) {
    const words = String(sc.text || '').trim().split(/\s+/).filter(Boolean);
    const node = h(`<div class="cap ${mode}" style="top:${y}px"></div>`);
    if (!words.length) return { node, at() {} };
    if (mode === 'soft') {
      const rows = (max) => { const L = []; let cur = ''; for (const w of words) { if ((cur + ' ' + w).length > max && cur) { L.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; } L.push(cur); return L; };
      /* As few lines as possible, then as even as possible, so no word is left alone. */ let lines = rows(23); for (let m = 22; m > 9; m--) { const L = rows(m); if (L.length > lines.length) break; lines = L; }
      const els = lines.map((l) => { const e = document.createElement('div'); e.textContent = l; node.appendChild(e); return e; });
      const step = Math.min(0.9, (d * 0.45) / els.length); if (y + lines.length * 97 > 1850) node.style.top = 1850 - lines.length * 97 + 'px';
      return { node, at(t) { els.forEach((e, i) => { const x = io(pr(t, 0.35 + i * step, 0.8)); css(e, { opacity: x, transform: `translateY(${(1 - x) * 22}px)` }); }); } };
    }
    const max = mode === 'one' ? 2 : 4, groups = []; let g = [];
    for (const w of words) { g.push(w); if (g.length >= max || /[.!?,:]$/.test(w) || g.join(' ').length > 17) { groups.push(g); g = []; } }
    if (g.length) groups.push(g);
    /* With a recorded voice every word shows when it is spoken. */
    const V = (sc.voice || []).find((q) => q.key === 't'), W = V && String(V.text).split(' '), wt = W && W.map((w) => 1.6 + w.length + (/[.!?]$/.test(w) ? 5 : /[,:;]$/.test(w) ? 2.5 : 0)), sumW = wt && wt.reduce((a, b) => a + b, 0), T0 = V ? words.map((_, i) => V.at + (V.dur * wt.slice(0, Math.max(0, W.length - words.length + i)).reduce((a, b) => a + b, 0)) / sumW) : null;
    const step = Math.max(0.12, (d - 0.55) / words.length), when = (i) => (T0 ? (i < T0.length ? T0[i] : V.at + V.dur) : 0.25 + i * step); let n = 0;
    const gs = groups.map((ws) => {
      const line = h('<div style="position:absolute;left:0;right:0;top:0"><span class="in"></span></div>'); const inn = line.firstElementChild; css(inn, { margin: 0, whiteSpace: 'normal' });
      const from = when(n); const els = ws.map((w) => { const s = document.createElement('span'); s.textContent = w; inn.appendChild(s); const k = n++, at = mode === 'one' ? from : when(k); return { s, at, end: when(k + 1) }; });
      node.appendChild(line); return { line, from, to: when(n), els };
    });
    gs[gs.length - 1].to = d + 9;
    return { node, at(t) {
      for (const q of gs) {
        const on = t >= q.from && t < q.to; q.line.style.visibility = on ? 'inherit' : 'hidden'; if (!on) continue;
        for (const { s, at, end } of q.els) {
          const x = pr(t, at, 0.16), now = t >= at && t < end;
          if (mode === 'clean') css(s, { opacity: 0.32 + 0.68 * x, color: now ? P.tag : P.ink });
          else css(s, { opacity: x > 0 ? 1 : 0, transform: `scale(${mix(0.5, 1, back(x)).toFixed(3)})`, color: mode === 'pop' ? (now ? P.now || P.hi : P.cap || '#fff') : '#fff' });
        }
      }
    } };
  }
  function particles(kind, seed) {
    const c = h('<canvas class="fill" width="540" height="960"></canvas>'), x = c.getContext('2d'), r = rng(seed);
    const N = { rain: 110, snow: 90, dust: 46, embers: 40, bubbles: 34 }[kind] || 0;
    const P = [...Array(N)].map(() => [r(), r(), r(), r()]);
    return { node: c, at(t) {
      x.clearRect(0, 0, 540, 960);
      for (const [a, b, s, q] of P) {
        if (kind === 'rain') { const y = ((b + t * (1.1 + s * 0.6)) % 1) * 1040 - 40, X = a * 620 - y * 0.1; x.strokeStyle = `rgba(235,244,255,${0.16 + s * 0.3})`; x.lineWidth = 1 + s; x.beginPath(); x.moveTo(X, y); x.lineTo(X - 4, y + 26 + s * 18); x.stroke(); }
        else {
          const up = kind === 'embers' || kind === 'bubbles', v = kind === 'dust' ? 0.012 : 0.05 + s * 0.06;
          let y = (b + (up ? -1 : 1) * t * v) % 1; if (y < 0) y += 1;
          const X = a * 540 + Math.sin(t * (0.6 + s) + q * 6.28) * 16, R = kind === 'snow' ? 1.6 + s * 3.4 : kind === 'bubbles' ? 2 + s * 5 : 1 + s * 1.8;
          const al = kind === 'dust' ? 0.25 + 0.35 * Math.abs(Math.sin(t * 0.8 + q * 6)) : 0.35 + s * 0.5;
          x.beginPath(); x.arc(X, y * 980 - 10, R, 0, 7);
          if (kind === 'bubbles') { x.strokeStyle = `rgba(225,250,255,${al * 0.8})`; x.lineWidth = 1.2; x.stroke(); }
          else { x.fillStyle = kind === 'embers' ? `rgba(255,178,92,${al})` : `rgba(255,252,240,${al})`; x.fill(); }
        }
      }
    } };
  }
  const place = (el, x, y, s, r) => tf(el, x, y, s, r);
  const add = (n, ...k) => { k.forEach((e) => e && n.appendChild(e.node || e)); return n; };

  /* ---------- scene kinds: each returns at(t) ---------- */
  const K = {}, SK2 = (P) => (P.a === '#120C38' || P.cap === '#F7F2E4' ? '#17122e' : '#fff');

  K.hook = (n, s, c) => {
    const bg = backdrop(s.bg || 'rays', c.P), a = actor(c.ch, 860, doing(s, c.i ? 'jumps up and gasps' : 'walks in and waves, then talks'), { y: 1790, d: c.d });
    const lines = wrap(s.title || s.text, 13), size = Math.min(170, ...lines.map((l) => fit(l, 170, 960)));
    const T = h(`<div class="ab ttl" style="left:40px;right:40px;width:1000px;font-size:${size}px;top:${a ? 230 : 620}px"></div>`);
    const els = lines.map((l) => { const e = document.createElement('div'); e.textContent = l; T.appendChild(e); return e; });
    const p = !a && s.prop && h(`<div class="ab">${propSvg(s.prop, c.P.line || c.P.ink, 460)}</div>`);
    add(n, bg, a, T, p); const cap = s.title && s.text ? captions(s, c.d, c.cap, c.P, 1560) : null; cap && add(n, cap);
    return (t) => {
      bg.at(t); els.forEach((e, i) => { const x = back(pr(t, 0.05 + i * 0.12, 0.35)); e.style.transform = `scale(${mix(0.3, 1, x)}) rotate(${(1 - x) * -6}deg)`; e.style.opacity = pr(t, 0.05 + i * 0.12, 0.08); });
      const e = back(pr(t, 0.15, 0.5)); a && a.at(t);
      p && place(p, 310, 1080 + wave(t, 0.6) * 16, mix(0.2, 1, e), wave(t, 0.4) * 6); cap && cap.at(t);
    };
  };

  K.fact = (n, s, c) => {
    const bg = backdrop(s.bg || 'rays', c.P), a = actor(c.ch, 840, doing(s, ({ happy: ['cheers and talks', 'laughs and talks'], point: ['points and talks', 'points up and talks'], shock: ['talks and gasps', 'panics and talks'] }[s.pose] || ['walks in, talks and points', 'thinks, has an idea and talks', 'shrugs, talks and points', 'claps and talks'])[c.i % (s.pose ? 2 : 4)]), { x: s.prop ? 390 : 540, y: 1560, d: c.d }), big = s.title || '';
    const B = s.count ? h(`<div class="ab badge">${esc(String(s.count).split('/')[0])}<small>of ${esc(String(s.count).split('/')[1] || '')}</small></div>`) : null;
    const left = B ? 238 : 80, L = s.label ? h(`<div class="ab lab" style="transform-origin:0 50%">${esc(s.label)}</div>`) : null;
    const T = h(`<div class="ab big" style="transform-origin:0 50%;font-size:${fit(big, 104, 1080 - left - 160)}px">${esc(big)}</div>`);
    const ps = a ? 380 : 760, p = s.prop ? h(`<div class="ab" style="width:${ps}px;height:${ps}px">${propSvg(s.prop, c.P.line || c.P.ink, ps)}</div>`) : null, cap = captions(s, c.d, c.cap, c.P, 1590);
    add(n, bg, a, p, B, L, T, cap); const hit = Math.min(1.5, c.d * 0.4);
    return (t) => {
      bg.at(t); B && place(B, 60, 214, back(pr(t, 0.08, 0.3))); L && place(L, mix(1100, left, out(pr(t, 0.12, 0.32))), 196); place(T, left, L ? 306 : 230, back(pr(t, 0.35, 0.35)));
      const won = t > hit;
      if (a) {
        const j = won ? Math.max(0, Math.sin(pr(t, hit, 0.45) * Math.PI)) : 0;
        a.at(t);
        if (p) { const x = pr(t, hit - 0.75, 0.75), e = out(x); place(p, mix(1150, 672, e), 640 - Math.sin(x * Math.PI) * 120 + (won ? wave(t, 0.8) * 14 : 0), won ? 1 + Math.exp(-(t - hit) * 6) * 0.25 : 1, mix(80, won ? wave(t, 0.5) * 7 : 0, e)); }
      } else if (p) place(p, 160, 700 + wave(t, 0.7) * 22, back(pr(t, 0.3, 0.5)) * (1 + (won ? Math.exp(-(t - hit) * 5) * 0.12 : 0)), wave(t, 0.4) * 5);
      cap.at(t);
    };
  };

  /* The flat picture of a free scene. */
  function flatStage(n, s, c) {
    const world = h('<div class="fill" style="transform-origin:0 0"></div>'), mine = drawnOf(c.drawn, s.place, 'place'), bg = mine ? G.JellyDrawn.place(mine) : s.image ? { node: h('<img class="fill" alt="" src="' + esc(s.image) + '" style="object-fit:cover">'), at() {} } : G.JellyPlaces && s.place ? G.JellyPlaces.make(s.place, c.P) : backdrop(s.bg || 'dots', c.P); world.appendChild(bg.node); n.appendChild(world);
    const floor = +s.floor || 1640, own = c.ch ? [{ ...c.ch }] : [], cast = (s.cast?.length ? s.cast : c.ch && !s.empty ? [{}] : []).map((k, i) => ({ ...(own[0] || {}), ...k, ...(drawnOf(c.drawn, k.drawn, 'person') ? { hue: 0, ...G.JellyDrawn.person(drawnOf(c.drawn, k.drawn, 'person')) } : {}), i })).filter((k) => k.src), N = cast.length, things = (s.things || []).filter((k) => k.image || thingId(k.what) || drawnOf(c.drawn, k.what, 'thing'));
    const spots = {}; cast.forEach((k, i) => { k.x ??= N === 1 ? 540 : N === 2 ? [310, 780][i] : 160 + (760 / (N - 1)) * i; if (k.name) spots[k.name.toLowerCase()] = k.x; }); things.forEach((k) => { if (k.what) spots[k.what.toLowerCase()] = k.x ?? 540; });
    const A = cast.map((k, i) => actor(k, k.size || (N > 2 ? 560 : N === 2 ? 700 : 900), k.act, { x: k.x, y: k.y ?? floor, d: c.d, wear: k.wear, wearing: k.wearing, flip: k.flip, part: k.part || 'character' + (i ? i + 1 : ''), seed: i, own: c.moves, spots: Object.fromEntries(Object.entries(spots).filter(([, v]) => v !== k.x)), art: c.art, drawn: c.drawn, talk: k.quiet !== true }));
    const T = things.map((k, i) => { const w = k.w || 260, art = !k.image && drawnOf(c.drawn, k.what, 'thing'); if (art) { const v = G.JellyDrawn.thing(art), e = h('<div class="ab" data-part="thing' + (i + 1) + '" style="width:' + w + 'px;height:' + w + 'px"></div>'); e.appendChild(v.node); css(v.node, { width: '100%', height: '100%' }); v.node.firstElementChild.style.overflow = 'visible'; return { k, e, w, live: v }; } const e = h('<div class="ab" data-part="thing' + (i + 1) + '" style="width:' + w + 'px"><img alt="" src="' + esc(k.image || thingSrc(thingId(k.what), c.art)) + '" style="width:100%;display:block' + (k.plain ? '' : ';filter:drop-shadow(5px 0 0 #fff) drop-shadow(-5px 0 0 #fff) drop-shadow(0 5px 0 #fff) drop-shadow(0 -5px 0 #fff) drop-shadow(0 8px 10px #0003)') + '"></div>'); return { k, e, w }; });
    T.filter((x) => x.k.back).forEach((x) => world.appendChild(x.e)); A.forEach((a) => world.appendChild(a.node)); T.filter((x) => !x.k.back).forEach((x) => world.appendChild(x.e));
    return { cast, A, draw(t, z, sh) {
      bg.at(t, c.d); const m = Math.max(1, z.zoom || 1), X = cl(540 - (z.x ?? 540) * m, 1080 - 1080 * m, 0), Y = cl(960 - (z.y ?? 960) * m, 1920 - 1920 * m, 0); world.style.transform = 'translate(' + (X + Math.sin(t * 71) * sh).toFixed(2) + 'px,' + (Y + Math.cos(t * 83) * sh).toFixed(2) + 'px) scale(' + (m + sh * 0.002).toFixed(4) + ')';
      const got = A.map((q) => q.at(t));
      T.forEach(({ k, e, w, live }) => {
        const t0 = k.at || 0, on = t >= t0 && (!k.until || t < k.until), p = pr(t, t0, 0.45), hh = e.offsetHeight || w; e.style.visibility = on ? 'inherit' : 'hidden'; if (!on) return; live?.at(t - t0, c.d - t0); let x = k.x ?? 540, y = k.y ?? 700, sc = 1, r = k.r || 0; const by = k.enter || 'pop'; if (by === 'drop') y -= (1 - out(p)) * 1500; else if (by === 'left') x -= (1 - back(p)) * 900; else if (by === 'right') x += (1 - back(p)) * 900; else if (by === 'up') y += (1 - back(p)) * 1400; else if (by === 'pop') sc = back(p);
        if (k.to) { const v = io(pr(t, k.goAt ?? t0 + 0.5, k.goFor || 0.6)); x = mix(x, k.to[0], v); y = mix(y, k.to[1], v) - Math.sin(v * Math.PI) * (k.arc ?? 160); sc *= mix(1, k.to[2] ?? 1, v); r += v * (k.spin || 0); } if (k.loop === 'float') y += wave(t, 0.5) * 18; if (k.loop === 'shake') r += wave(t, 5) * 6; if (k.loop === 'spin') r += t * 120; if (k.loop === 'pulse') sc *= 1 + Math.max(0, wave(t, 1.2)) * 0.12; if (k.grow) sc *= mix(1, k.grow, io(pr(t, t0 + 0.4, c.d - t0 - 0.6)));
        place(e, x - w / 2, y - hh / 2, sc, r);
      });
      return got.map((g) => (g ? { head: [g.head[0] * m + X, g.head[1] * m + Y] } : null));
    } };
  }
  const BITS = { thingId, HOLD, wearing, drawnOf };

  /* The free scene: any place, any number of characters each doing what they are told, any things, any camera moves. */
  K.stage = (n, s, c) => {
    /* In 3D videos the picture comes from the 3D engine. Titles, captions and speech bubbles stay the same. */
    const d3 = c.d3 && G.Jelly3D ? G.Jelly3D.stage(s, c, BITS) : null; if (d3) { n.appendChild(d3.node); MADE.push(d3); }
    const flat = d3 ? null : flatStage(n, s, c), { cast, A } = d3 || flat, fx3 = d3 && s.fx ? particles(s.fx, c.i * 77 + 5) : null; if (fx3) n.appendChild(fx3.node);
    /* People notice each other: they look at whoever is speaking or doing something, and jump when something big happens. */
    const talks = cast.map((k, i) => (s.says || []).filter((q) => (q.by || 0) === i).map((q) => [q.at || 0, q.until ?? (q.at || 0) + Math.max(1, String(q.text).split(/\s+/).length * 0.34), null, q.text])), LOUD = /^(?:trip|fall|slip|faint|explode|shout|vanish|appear|grow|shrink|panic|flail|throw|kick|punch|sneeze|melt)$/;
    A.forEach((a, i) => { if (!a) return; const S = a.plan, mates = A.map((q, j) => ({ q, j })).filter(({ q, j }) => q && j !== i); if (s.voice?.length) S.says = s.voice.filter((q) => q.by === i).map(sayOf); else if (s.says?.length) S.says = talks[i]; if (!mates.length) return; const nowOf = (q, t) => q.plan.beats.findLast((b) => b.at <= t) || q.plan.beats[0], xOf = (q, t) => { const b = nowOf(q, t); return b.D.go ? mix(b.x0, b.x1, cl((t - b.at) / b.len)) : b.x1; };
      const pops = mates.flatMap(({ q }) => q.plan.beats.filter((b) => LOUD.test(b.v)).map((b) => ({ at: b.at + (b.v === 'throw' ? 0.5 : b.v === 'trip' ? 0.3 : 0.12), q })));
      S.see = (t, me) => { const loud = mates.find(({ j }) => talks[j].some((q) => t >= q[0] - 0.12 && t < q[1])), mine = talks[i].some((q) => t >= q[0] && t < q[1]); let m = loud || (mine ? mates.reduce((a, b) => (Math.abs(xOf(b.q, t) - me) < Math.abs(xOf(a.q, t) - me) ? b : a)) : mates.find(({ q }) => !['idle', 'talk'].includes(nowOf(q, t).v)) || mates[Math.floor(Math.max(0, t) / 2.6 + i) % mates.length]); const dx = xOf(m.q, t) - me; if (Math.abs(dx) < 30) return null; /* now and then a look at the viewer */ const w = (t * 0.41 + i * 0.37) % 1; if (!loud && w > 0.74) return [0, 0, 0]; return [Math.sign(dx) * cl(Math.abs(dx) / 420, 0.55, 1), nowOf(m.q, t).D.lie ? 0.45 : 0, loud ? 1 : 0]; };
      S.jolt = (t, me) => { const p = pops.findLast((q) => t >= q.at && t < q.at + 1.1); if (!p) return null; const k = cl((t - p.at) / 0.12) * (1 - io((t - p.at - 0.55) / 0.55)); return [Math.sign(xOf(p.q, t) - me) || 1, k]; }; });
    const lines = s.title ? wrap(s.title, 15) : [], size = Math.min(132, ...lines.map((l) => fit(l, 132, 960))), H = s.title ? h('<div class="ab ttl" style="width:1000px;font-size:' + size + 'px">' + lines.map((l) => '<div>' + esc(l) + '</div>').join('') + '</div>') : null, L = s.label ? h('<div class="ab lab">' + esc(s.label) + '</div>') : null, cap = s.text ? captions(s, c.d, c.cap, c.P, 1700) : null; add(n, H, L, cap);
    const says = (s.says || []).map((q, i) => ({ ...q, e: h('<div class="ab say" data-part="speech' + (i + 1) + '" style="max-width:620px">' + esc(q.text) + '<i></i></div>') })); says.forEach((q) => n.appendChild(q.e));
    const draw = (t) => {
      const z = G.JellyBody.cameraAt(s.shots || [], t, A[s.follow]?.plan);
      const sh = (s.shakes || []).reduce((q, w) => q + (t >= w ? Math.exp(-(t - w) * 7) : 0), 0) * 22; const got = d3 ? d3.draw(t, z, sh) : flat.draw(t, z, sh); fx3?.at(t);
      H && place(H, 40, 190, back(pr(t, 0.05, 0.4))); L && place(L, (1080 - (L.offsetWidth || 400)) / 2, s.title ? 230 + lines.length * size : 210, back(pr(t, 0.3, 0.35))); cap?.at(t);
      says.forEach((q) => { const on = t >= (q.at || 0) && t < (q.until ?? 99), g = got[q.by || 0], w = q.e.offsetWidth || 400, hh = q.e.offsetHeight || 120; q.e.style.visibility = on ? 'inherit' : 'hidden'; if (!on) return; const hx = q.x ?? (g ? g.head[0] : 540), hy = q.y ?? (g ? g.head[1] - 30 : 700), x = cl(hx - w / 2, 40, 1040 - w), y = Math.max(150, hy - hh); q.e.style.setProperty('--tail', cl(hx - x, 60, w - 60) + 'px'); q.e.style.transformOrigin = (hx - x) + 'px 100%'; place(q.e, x, y, back(pr(t, q.at || 0, 0.3))); });
    }; return draw;
  };

  K.coach = (n, s, c) => {
    const bg = backdrop(s.bg || 'blobs', c.P), reps = Math.max(1, Math.min(30, +s.value || 8)), what = doing(s, { squat: 'squats', jump: 'star jumps', side: 'side bends', march: 'marches', lift: 'lifts a barbell' }[s.variant || 'squat']), a = actor(c.ch, 860, [['stands', 0.7], [reps + ' reps ' + what, c.d - 1.05], ['cheers', 0.35]], { y: 1480, d: c.d });
    const T = h(`<div class="ab big" style="font-size:${fit(s.title, 100, 640)}px;transform-origin:0 50%">${esc(s.title)}</div>`);
    const R = h('<div class="ab rep" style="width:220px;height:220px;border-radius:50%;background:var(--card,#fff);border:10px solid var(--ink);color:var(--ct,var(--ink));text-align:center;font-size:116px;padding-top:28px;line-height:1"><b></b><small style="display:block;font-size:34px">reps</small></div>');
    const bar = h('<div class="ab brr" style="width:920px;height:46px;border-radius:30px;background:#fff;border:9px solid var(--ink);overflow:hidden"><i style="display:block;height:100%;width:100%;background:var(--tag);transform-origin:0 50%"></i></div>');
    const cap = captions(s, c.d, c.cap, c.P, 1640); add(n, bg, a, T, R, bar, cap);
    const num = R.firstElementChild, fill = bar.firstElementChild, st = 0.7, cyc = (c.d - st - 0.35) / reps;
    return (t) => {
      bg.at(t); place(T, 80, 250, back(pr(t, 0.1, 0.35))); const q = cl((t - st) / cyc, 0, reps), ph = q % 1, k = t < st || q >= reps ? 0 : Math.sin(ph * Math.PI), done = Math.min(reps, Math.floor(q + 0.5));
      num.textContent = done; place(R, 800, 215, back(pr(t, 0.2, 0.35)) * (1 + (ph > 0.5 ? Math.exp(-(ph - 0.5) * 12) * 0.16 : 0))); place(bar, 80, 1540); fill.style.transform = `scaleX(${q / reps})`;
      a && a.at(t); cap.at(t);
    };
  };

  K.picture = (n, s, c) => {
    const z = +s.zoom || 1, img = h(`<img alt="" class="ab" src="${esc(s.image)}" style="width:1080px;height:1920px;object-fit:cover">`), fx = particles(s.fx, c.i * 77 + 5);
    const shade = h('<div class="fill" style="background:linear-gradient(#120e2a99,#120e2a22 34%,#0000 55%,#120e2a55)"></div>'), cap = captions(s, c.d, c.cap, c.P, s.capY || (c.cap === 'soft' ? 260 : 1500)); add(n, img, fx, shade, cap);
    const [dx, dy, a, b] = { in: [0, -20, 1.05, 1.2], out: [0, 10, 1.2, 1.05], left: [60, 0, 1.16, 1.16], right: [-60, 0, 1.16, 1.16], up: [0, 70, 1.14, 1.16] }[s.variant || 'in'] || [0, 0, 1.05, 1.2];
    return (t) => { const x = t / c.d; place(img, mix(dx, -dx, x), mix(dy, -dy, x), z * mix(a, b, x)); fx.at(t); cap.at(t); };
  };


  /* Dark parable: thin pale outlines on near-black, tiny side-view people, drawn entirely in code. */
  K.parable = (n, s, c) => {
    const L = '#D9D2C4', r = rng(31 + c.i), v = s.variant || 'crowd', man = (x, y, col, o = {}) => {
      const k = o.k || 1, up = o.up ? '<path class="arm" d="M8-92L46-150" stroke-width="13" stroke="' + col + '"/><path d="M8-92L46-150" stroke-width="3" transform="translate(7 3)"/>' : '<path d="M10-88l6 48" stroke-width="3"/>';
      return '<g class="m" data-x="' + x + '" data-y="' + y + '" data-k="' + k + '"><path d="M-9-46l-4 44h-9M9-46l5 44h-9" stroke-width="3" fill="none"/><path d="M-22-104q22-14 44 0l6 60h-56z" fill="' + col + '" stroke-width="3"/>' + up + '<circle cy="-128" r="21" fill="#B98263" stroke-width="3"/>' + (o.hat ? '<path d="M-24-134h48M-15-136v-20h30v20" fill="' + col + '" stroke-width="3"/>' : '<path d="M-20-134q4-20 22-18 16 2 18 16" fill="#2a2430" stroke-width="3"/>') + '</g>';
    };
    const house = (x, w, hh, lit) => '<g transform="translate(' + x + ' 1420)"><path d="M0 0V-' + hh + 'H' + w + 'V0z" fill="#1E1D26" stroke-width="3"/><path d="M-30-' + hh + 'L' + w / 2 + '-' + (hh + w * 0.42) + ' ' + (w + 30) + '-' + hh + 'z" fill="#262430" stroke-width="3"/><path d="M' + w * 0.4 + ' 0v-120h' + w * 0.2 + 'V0" fill="#14131b" stroke-width="3"/>' + [0.14, 0.68].map((q, i) => '<path class="win" d="M' + w * q + '-' + hh * 0.72 + 'h' + w * 0.18 + 'v80h-' + w * 0.18 + 'z" fill="' + ((lit >> i) & 1 ? '#C99A45' : '#12111a') + '" stroke-width="3"/>').join('') + '</g>';
    const cols = ['#3C5C7D', '#6B2B33', '#4B5A45', '#7A6236', '#51436B'];
    let far = '', mid = '', act = '';
    for (let i = 0; i < 6; i++) far += house(-260 + i * 300 + r() * 50, 190 + r() * 70, 260 + r() * 190, i % 4);
    if (v === 'bell') act = '<g><path d="M390 1420V760M690 1420V760M360 760h360M330 760L540 600l210 160zM390 1100h300M390 1420l300-320M690 1420L390 1100" fill="#3A2C22" fill-opacity=".55" stroke-width="4"/></g><g class="bell"><path d="M-70 150q20-20 22-90 6-56 48-56t48 56q2 70 22 90z" fill="#8A6B33" stroke-width="4"/><circle cy="164" r="15" fill="#5b4520" stroke-width="4"/></g>';
    else if (v === 'speaker') act = '<path d="M420 1420v-150h240v150z" fill="#4A3526" stroke-width="4"/><path d="M420 1320h240M480 1270v150M600 1270v150" stroke-width="2"/>' + man(540, 1270, '#7B2D35', { k: 1.5, hat: 1, up: 1 });
    else if (v === 'wall') act = '<path d="M700 1420V640h150v780z" fill="#2B2A35" stroke-width="4"/>' + [...Array(11)].map((_, i) => '<path d="M700 ' + (710 + i * 65) + 'h150M' + (i % 2 ? 750 : 800) + ' ' + (645 + i * 65) + 'v65" stroke-width="2"/>').join('');
    else if (v === 'coins') act = [...Array(18)].map((_, i) => { const row = i < 7 ? 0 : i < 12 ? 1 : i < 16 ? 2 : 3, k = i - [0, 7, 12, 16][row]; return '<ellipse class="coin" cx="' + (400 + row * 34 + k * 52) + '" cy="' + (1400 - row * 34) + '" rx="34" ry="17" fill="#B78A35" stroke-width="3"/>'; }).join('') + man(860, 1420, '#7B2D35', { k: 1.7, hat: 1 });
    else if (v === 'alone') act = man(540, 1420, '#7B2D35', { k: 1.9 });
    if (v !== 'alone') for (let i = 0; i < (v === 'crowd' ? 15 : 8); i++) mid += man((v === 'wall' ? 60 : v === 'coins' ? 10 : 40) + i * (v === 'crowd' ? 76 : v === 'coins' ? 44 : v === 'wall' ? 76 : 132) + r() * 18, 1440 + (i % 3) * 26, cols[Math.floor(r() * 5)], { k: 1.05 + r() * 0.16, hat: r() > 0.7 });
    const W = h('<svg class="fill ln" viewBox="0 0 1080 1920" stroke="' + L + '" fill="none"><rect x="-200" width="1500" height="1920" fill="#0F1119" stroke="none"/><g class="f" opacity=".62">' + far + '</g><path d="M-200 1420h1500v600H-200z" fill="#1B1718" stroke-width="3"/><g class="w">' + act + mid + '</g></svg>');
    const F = W.querySelector('.f'), M = W.querySelector('.w'), men = [...W.querySelectorAll('.m')], bell = W.querySelector('.bell'), coins = [...W.querySelectorAll('.coin')], cap = captions(s, c.d, 'one', c.P, 1010), sh = h('<div class="fill" style="background:radial-gradient(ellipse at 50% 58%,#0000 45%,#05060bcc)"></div>'); cap.node.style.fontSize = '74px'; cap.node.style.top = v === 'alone' ? '760px' : '430px'; add(n, W, sh, cap);
    const q0 = men.map(() => r());
    return (t) => {
      const x = t / c.d, T = Math.floor(t * 12) / 12, z = v === 'alone' ? mix(1.7, 1.5, x) : v === 'bell' ? mix(1.12, 1.24, x) : mix(1.3, 1.44, x); F.setAttribute('transform', 'translate(' + (540 + mix(30, -40, x)) + ' 1420) scale(' + (1 + (z - 1) * 0.6) + ') translate(-540 -1420)'); M.setAttribute('transform', 'translate(540 1500) scale(' + z + ') translate(-540 -1420)');
      men.forEach((e, i) => { const k = +e.dataset.k, hop = v === 'crowd' || v === 'bell' ? Math.abs(wave(T, 0.8, q0[i])) * 10 : 0, sx = v === 'wall' ? Math.min(1, pr(t, q0[i] * 0.5, 1.4)) * 0 - (1 - out(pr(t, q0[i] * 0.4, 1.3))) * 420 : 0; e.setAttribute('transform', 'translate(' + (+e.dataset.x + sx) + ' ' + (+e.dataset.y - hop) + ') rotate(' + wave(T, 0.45, q0[i]) * 2.2 + ') scale(' + k + ')'); const a = e.querySelector('.arm'); a && a.parentNode && e.querySelectorAll('.arm,.arm+path').forEach((p) => (p.style.transform = 'rotate(' + wave(T, 1.3) * 9 + 'deg)')); });
      bell && bell.setAttribute('transform', 'translate(540 775) rotate(' + wave(T, 0.75) * 24 + ')'); coins.forEach((e, i) => { e.style.opacity = t > 0.25 + i * (c.d * 0.035) ? 1 : 0; }); cap.at(t);
    };
  };

  /* Paper theatre: a drawn background with cut-out layers that move separately, on hand-drawn (12 a second) timing. */
  K.paper = (n, s, c) => {
    const bg = h('<img alt="" class="ab" src="' + esc(s.image) + '" style="width:1160px;height:2062px;left:-40px;top:-71px;object-fit:cover">'), sz = +s.size || 860, cut = s.cut ? h('<img alt="" class="ab" src="' + esc(s.cut) + '" style="width:' + sz + 'px;height:' + sz + 'px;object-fit:contain;transform-origin:50% 96%">') : null, fx = particles(s.fx, c.i * 41 + 3), v = s.variant || 'still', y = (+s.y || 1700) - sz, X = (+s.x || 540) - sz / 2;
    const cap = captions(s, c.d, c.cap, c.P, c.cap === 'soft' ? 250 : +s.capY || 420), sh = h('<div class="fill" style="background:radial-gradient(ellipse at 50% 55%,#0000 52%,#0b0a1c88)"></div>'); add(n, bg, cut, fx, sh, cap);
    return (t) => {
      const x = t / c.d, T = Math.floor(t * 12) / 12; place(bg, mix(16, -16, x), 0, 1 + x * 0.03);
      if (cut) { let px = X, py = y, r = 0, k = 1; if (v === 'walk') { px += mix(-190, 90, x); py -= Math.abs(wave(T, 0.9)) * 16; r = wave(T, 0.9) * 1.8; } else if (v === 'sail') { px += mix(-150, 130, x); py += wave(T, 0.16) * 12; r = wave(T, 0.13) * 2.2; } else if (v === 'sink') { py += mix(-60, 20, out(x)); r = mix(-3, 1, out(x)); } else if (v === 'haul') { px += mix(-130, 90, x); py -= Math.abs(wave(T, 0.7)) * 6; } else if (v === 'wave') { r = wave(T, 0.7) * 2.4; } else { r = wave(T, 0.25) * 0.8; k = 1 + wave(T, 0.3) * 0.006; } place(cut, px, py, k, r); }
      fx.at(t); cap.at(t);
    };
  };

  K.gentle = (n, s, c) => {
    const V = { kite: ['#5478B4', '#F0A98C', '#FFE0AE', '#9384B0', '#6B8D86', '#355B50'], balloon: ['#7CC4EE', '#CFEBF7', '#FFF4D6', '#A8C8E0', '#8CC5A0', '#5A9E7C'], boat: ['#1D2150', '#44488C', '#8E7FC0', '#3B3F7C', '#2C2F66', '#20224F'], tree: ['#FFC9B5', '#FFE3C2', '#FFF3D8', '#E8AFA0', '#C98F7C', '#8F6A58'] }, k = V[s.variant] ? s.variant : 'kite', v = V[k], u = 'g' + c.uid + c.i, r = rng(9);
    const sky = h(`<svg class="fill" viewBox="0 0 1080 1920"><defs><linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${v[0]}"/><stop offset=".5" stop-color="${v[1]}"/><stop offset=".72" stop-color="${v[2]}"/></linearGradient><filter id="${u}p" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="4" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="26"/></filter></defs><rect width="1080" height="1920" fill="url(#${u}s)"/>${k === 'boat' ? [...Array(60)].map(() => `<circle cx="${r() * 1080}" cy="${r() * 1050}" r="${1.5 + r() * 3}" fill="#fff" opacity="${0.3 + r() * 0.7}"/>`).join('') : ''}<circle cx="770" cy="${k === 'boat' ? 720 : 1000}" r="118" fill="#FFF4D0"/></svg>`);
    const lay = (svg) => h(`<div class="ab"><svg width="1480" height="1920" viewBox="-200 0 1480 1920"><g filter="url(#${u}p)">${svg}</g></svg></div>`);
    const cl1 = k === 'boat' ? null : lay('<g fill="#fff" opacity=".62"><ellipse cx="230" cy="800" rx="230" ry="50"/><ellipse cx="330" cy="758" rx="150" ry="55"/><ellipse cx="900" cy="900" rx="240" ry="42"/></g>');
    const h1 = lay(`<path d="M-200 1260q300-190 620-40t860-60v900H-200z" fill="${v[3]}"/>`), h2 = lay(`<path d="M-200 1420q360-170 700-20t780-90v800H-200z" fill="${v[4]}"/>`), h3 = lay(k === 'boat' ? `<path d="M-200 1560h1480v500H-200z" fill="${v[5]}"/>` : `<path d="M-200 1620q420-260 860-90t640-40v600H-200z" fill="${v[5]}"/>`);
    const kid = `<g stroke-linecap="round"><path d="M-10 90l-16 74M10 90l22 72" stroke="#2a2233" stroke-width="18"/><path d="M-35 0q35-24 70 0l12 98h-94z" fill="#E2574C"/><circle cy="-40" r="40" fill="#EDB993"/><path d="M-42-44q4-52 50-46 40 6 32 44-40-22-82 2z" fill="#3b2418"/>`;
    const top = h(`<svg class="fill" viewBox="0 0 1080 1920"><g class="k"></g><path class="str" fill="none" stroke="#FFF9EC" stroke-width="4"/><g class="o"></g></svg>`), kg = top.querySelector('.k'), og = top.querySelector('.o'), str = top.querySelector('.str');
    if (k === 'kite') { kg.innerHTML = kid + '<path d="M30 15l62-52" stroke="#E2574C" stroke-width="20"/></g>'; og.innerHTML = '<path d="M0-90L60 0 0 110-60 0z" fill="#FFCB4D"/><path d="M0-90L60 0H0zM0 110L-60 0H0z" fill="#F0705A"/><path d="M0 110q40 50 0 90t10 90" fill="none" stroke="#FFF9EC" stroke-width="6"/>'; }
    else if (k === 'balloon') og.innerHTML = '<path d="M0-230q150 0 150 140 0 90-110 170h-80q-110-80-110-170 0-140 150-140z" fill="#FF8FA6"/><path d="M0-230q60 0 60 140 0 90-36 170h-48q-36-80-36-170 0-140 60-140z" fill="#FFE07A"/><path d="M-36 84l10 60M36 84l-10 60" stroke="#6b4a3a" stroke-width="6"/><path d="M-40 142h80l-8 60h-64z" fill="#B97F52"/><circle cx="0" cy="124" r="22" fill="#EDB993"/>';
    else if (k === 'boat') og.innerHTML = '<path d="M-190 0h380q-30 86-110 90H-90Q-160 80-190 0z" fill="#E98F63"/><path d="M0-10V-300" stroke="#F3D9B8" stroke-width="12"/><path d="M14-290q170 120 170 250H14z" fill="#FFF4DC"/><path d="M-14-240q-120 90-130 200h130z" fill="#FFD9C7"/><circle cx="-104" cy="-34" r="26" fill="#EDB993"/><path d="M-134 0q30-26 60 0z" fill="#E2574C"/>';
    else { kg.innerHTML = '<path d="M0 260q-10-190 10-360" stroke="#7A5140" stroke-width="40" stroke-linecap="round" fill="none"/><g fill="#F79AA8"><circle cx="-100" cy="-130" r="120"/><circle cx="70" cy="-210" r="150"/><circle cx="150" cy="-70" r="110"/><circle cx="0" cy="-60" r="110"/></g>'; og.innerHTML = [...Array(16)].map(() => '<ellipse rx="13" ry="8" fill="#FFB9C4"/>').join(''); }
    const leaf = [...og.children], L = [...Array(16)].map(() => [r(), r(), r()]);
    const fig = s.cut ? h(`<img alt="" class="ab" src="${esc(s.cut)}" style="width:470px;height:470px;object-fit:contain;transform-origin:50% 98%">`) : null; if (fig) { if (k === 'kite') kg.innerHTML = ''; }
    const cap = captions(s, c.d, 'soft', c.P, 300); add(n, sky, cl1, h1, h2, k === 'boat' ? top : h3, k === 'boat' ? h3 : top, fig, cap);
    return (t) => {
      const x = t / c.d; cl1 && place(cl1, -200 + mix(-50, 70, x), 0); place(h1, -200 + mix(30, -30, x), 0); place(h2, -200 + mix(60, -60, x), 0); place(h3, -200 + (k === 'boat' ? wave(t, 0.12) * 30 : mix(100, -100, x)), k === 'boat' ? wave(t, 0.2) * 8 : 0);
      if (k === 'kite') { const X = 300 + wave(t, 0.22) * 60, Y = 900 + wave(t, 0.31, 0.2) * 46, kx = 700 - x * 200; kg.setAttribute('transform', `translate(${kx} 1410)`); og.setAttribute('transform', `translate(${X} ${Y}) rotate(${-14 + wave(t, 0.4) * 8})`); str.setAttribute('d', fig ? `M${X} ${Y}Q${(X + kx) / 2} 1240 ${kx + 126} 1122` : `M${X} ${Y}Q${(X + kx) / 2} 1330 ${kx + 92} 1373`); fig && place(fig, kx - 235, 1085, 1, wave(Math.floor(t * 12) / 12, 0.2) * 1.2); }
      else if (k === 'tree' && fig) place(fig, 560, 1240);
      else if (k === 'balloon') og.setAttribute('transform', `translate(${mix(420, 560, x)} ${mix(1180, 960, io(x)) + wave(t, 0.25) * 14}) rotate(${wave(t, 0.18) * 3})`);
      else if (k === 'boat') og.setAttribute('transform', `translate(${mix(420, 600, x)} ${1500 + wave(t, 0.2) * 14}) rotate(${wave(t, 0.17) * 4})`);
      else { kg.setAttribute('transform', `translate(380 1330) rotate(${wave(t, 0.14) * 1.4} 0 260)`); leaf.forEach((e, i) => { const [a, b, q] = L[i], y = (b + t * (0.06 + q * 0.05)) % 1; e.setAttribute('transform', `translate(${250 + a * 620 + y * 240 + wave(t, 0.3, q) * 40} ${1050 + y * 700}) rotate(${t * 60 + a * 360})`); }); }
      cap.at(t);
    };
  };

  K.chat = (n, s, c) => {
    const bg = backdrop(s.bg || 'blobs', c.P), lines = String(s.lines || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 8).map((l) => { const m = /^(me|them)\s*:\s*(.*)$/i.exec(l); return { me: m ? m[1].toLowerCase() === 'me' : false, x: m ? m[2] : l }; });
    const av = c.ch ? `<img alt="" src="${esc(c.ch.poses ? c.ch.poses.idle : c.ch.src)}" style="width:104px;height:104px;object-fit:contain;border-radius:50%;background:${c.P.b}">` : `<i style="width:104px;height:104px;border-radius:50%;background:${c.P.a}"></i>`;
    if (s.variant === 'phone' || s.variant === 'dark') {
      const D = s.variant === 'dark', C2 = D ? { bg: '#0E1420', bar: '#18202F', me: '#2F6BFF', mt: '#fff', th: '#222C3E', tt: '#EDF1FA', sub: '#8FA0BD', dd: '#ffffff0d' } : { bg: '#EFE7DC', bar: '#1F6F5C', me: '#D5F5C4', mt: '#16302A', th: '#FFFFFF', tt: '#1E2430', sub: '#CDEBE0', dd: '#7a5c3a1f' }, r = rng(3), W = h('<div class="ab" data-part="chat" style="width:1080px;height:1920px;background:' + C2.bg + ';font-family:\'Jelly Plain\',Figtree,sans-serif;font-weight:500"><svg width="1080" height="1920" style="position:absolute" fill="none" stroke="' + C2.dd + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">' + [...Array(60)].map((_, i) => '<path d="' + DOODLE[i % 8] + '" transform="translate(' + ((i % 6) * 190 + (Math.floor(i / 6) % 2) * 80) + ' ' + (330 + Math.floor(i / 6) * 165) + ') rotate(' + (r() * 80 - 40) + ')"/>').join('') + '</svg><div class="ms" style="position:absolute;left:44px;right:44px;top:330px;bottom:200px"></div><div style="position:absolute;left:0;right:0;top:0;height:290px;padding:104px 44px 0;background:' + C2.bar + ';color:#fff;display:flex;gap:30px;align-items:center;font-size:58px;font-weight:700"><svg width="38" height="64" fill="none" stroke="#fff" stroke-width="9"><path d="M30 6L8 32l22 26"/></svg>' + av + '<div style="flex:1">' + esc(s.title || 'Unknown') + '<small style="display:block;font-size:34px;font-weight:500;color:' + C2.sub + '" class="ty">online</small></div><svg width="70" height="60" fill="#fff"><path d="M4 12h42v36H4zM50 26l18-12v32L50 34z"/></svg></div><div style="position:absolute;left:36px;right:36px;bottom:54px;height:116px;border-radius:70px;background:' + (D ? '#222C3E' : '#fff') + ';color:#8A8F9C;font-size:46px;padding:24px 50px">Message</div></div>');
      const M = W.querySelector('.ms'), ty = W.querySelector('.ty'), gp = (c.d - 0.8) / Math.max(1, lines.length), E = lines.map((l) => { const e = h('<div style="position:absolute;' + (l.me ? 'right:0;background:' + C2.me + ';color:' + C2.mt + ';border-radius:44px 12px 44px 44px' : 'left:0;background:' + C2.th + ';color:' + C2.tt + ';border-radius:12px 44px 44px 44px') + ';max-width:800px;padding:26px 42px 32px;font-size:60px;line-height:1.2;box-shadow:0 4px 0 #0001;transform-origin:' + (l.me ? '100%' : '0') + ' 0"></div>'); e.textContent = l.x; M.appendChild(e); return e; }); add(n, W); let Q = null;
      return (t) => { if (!Q || !Q[0] || Q[0][1] < 30 || !c.locked()) { let y = 0; Q = E.map((e) => { const q = y; y += e.offsetHeight + 30; return [q, y]; }); } let sh = -1; E.forEach((_, i) => { if (t > 0.35 + i * gp) sh = i; }); const need = sh < 0 ? 0 : Math.max(0, Q[sh][1] - 1380); E.forEach((e, i) => { const x = back(pr(t, 0.35 + i * gp, 0.26)); e.style.opacity = t > 0.35 + i * gp && Q[i][1] - need > 0 ? 1 : 0; e.style.transform = 'translateY(' + (Q[i][0] - need) + 'px) scale(' + mix(0.5, 1, x) + ')'; }); const nx = lines[sh + 1]; ty.textContent = nx && !nx.me && t > 0.35 + (sh + 0.45) * gp ? 'typing...' : 'online'; };
    }
    const box = h(`<div class="ab" style="width:940px;height:1350px;background:#fff;border-radius:70px;box-shadow:0 40px 90px #0003;overflow:hidden"><div style="display:flex;gap:28px;align-items:center;padding:38px 46px;border-bottom:3px solid #EEEDF5;color:#232046;font-size:52px;height:180px">${av}<div>${esc(s.title || 'Unknown')}<small style="display:block;font-size:30px;color:#2FAE79;font-weight:600">online</small></div></div><div class="ms" style="position:absolute;left:44px;right:44px;top:200px;bottom:40px"></div></div>`);
    const ms = box.querySelector('.ms'), a = actor(c.ch, 450, doing(s, 'talks'), { x: 800, y: 1890, d: c.d }), gap = (c.d - 0.8) / Math.max(1, lines.length);
    const els = lines.map((l) => { const e = h(`<div style="position:absolute;${l.me ? 'right:0;background:#FF5C7A;color:#fff;border-radius:46px 46px 12px 46px' : 'left:0;background:#F0EFF8;color:#232046;border-radius:46px 46px 46px 12px'};max-width:680px;padding:24px 38px 30px;font-size:52px;font-weight:600;line-height:1.16;transform-origin:${l.me ? '100%' : '0'} 100%"></div>`); e.textContent = l.x; ms.appendChild(e); return e; });
    add(n, bg, box, a); let tops = null;
    const layout = () => { let y = 0; tops = els.map((e) => { const q = y; y += e.offsetHeight + 26; return [q, y]; }); };
    return (t) => {
      bg.at(t); if (!tops || !tops[0] || tops[0][1] < 30 || !c.locked()) layout();
      place(box, 70, 190 + (1 - back(pr(t, 0, 0.4))) * 500); let shown = 0; els.forEach((e, i) => { if (t > 0.45 + i * gap) shown = i; });
      const need = tops.length ? Math.max(0, tops[shown][1] - 1090) : 0;
      els.forEach((e, i) => { const x = back(pr(t, 0.45 + i * gap, 0.26)); e.style.opacity = t > 0.45 + i * gap ? 1 : 0; e.style.transform = `translateY(${tops[i][0] - need}px) scale(${mix(0.4, 1, x)})`; });
      a && a.at(t, { y: 1890 + (1 - back(pr(t, 0.3, 0.5))) * 500 });
    };
  };

  K.rank = (n, s, c) => {
    const bg = backdrop(s.bg || 'dots', c.P), N = h(`<div class="ab ttl" style="font-size:420px;width:600px;text-align:left">${esc(s.count || '1')}</div>`), T = h(`<div class="ab big" style="font-size:${fit(s.title, 128, 820)}px">${esc(s.title)}</div>`);
    const p = h(`<div class="ab" style="width:720px;height:720px">${propSvg(s.prop || 'star', c.P.line || c.P.ink, 720)}</div>`), V = s.label ? h(`<div class="ab lab" style="font-size:62px">${esc(s.label)}</div>`) : null, cap = captions(s, c.d, c.cap, c.P, 1600); add(n, bg, p, N, T, V, cap);
    return (t) => { bg.at(t); const x = back(pr(t, 0, 0.35)); place(N, 80, 130, mix(2.2, 1, x), (1 - x) * -12); N.style.opacity = pr(t, 0, 0.08); place(p, 180, 600 + wave(t, 0.5) * 20, back(pr(t, 0.2, 0.45)), wave(t, 0.3) * 6); const w = T.offsetWidth || 700; place(T, (1080 - w) / 2, 1290, back(pr(t, 0.45, 0.35))); if (V) place(V, (1080 - (V.offsetWidth || 500)) / 2, 1450, back(pr(t, 0.65, 0.3))); cap.at(t); };
  };

  K.quiz = (n, s, c) => {
    const bg = backdrop(s.bg || 'waves', c.P), opts = String(s.lines || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 4), right = cl((+s.value || 1) - 1, 0, opts.length - 1), ls = wrap(s.title, 18), sz = Math.min(118, ...ls.map((l) => fit(l, 118, 960)));
    const T = h(`<div class="ab ttl" style="width:1000px;font-size:${sz}px">${ls.map((l) => `<div>${esc(l)}</div>`).join('')}</div>`), els = opts.map((o, i) => h(`<div class="ab" style="width:860px;height:170px;border:10px solid var(--ink);border-radius:50px;background:var(--card,#fff);color:var(--ct,var(--ink));font-size:${fit(o, 78, 600)}px;display:flex;align-items:center;gap:34px;padding:0 36px"><i style="font-style:normal;width:96px;height:96px;border-radius:50%;background:var(--hi);color:var(--ct2,var(--ink));border:8px solid var(--ink);display:grid;place-items:center;font-size:54px;flex:none">${'ABCD'[i]}</i><b>${esc(o)}</b></div>`));
    const ring = h(`<svg class="ab" width="220" height="220" viewBox="0 0 220 220"><circle cx="110" cy="110" r="88" fill="#fff" stroke="${c.P.ink}" stroke-width="10"/><circle class="r" cx="110" cy="110" r="66" fill="none" stroke="${c.P.tag}" stroke-width="28" stroke-dasharray="414.7" transform="rotate(-90 110 110)"/></svg>`), rr = ring.querySelector('.r'), rev = c.d * 0.62, a = actor(c.ch, 450, doing(s, 'cheers then dances'), { x: 540, y: 0, d: c.d - rev }), cap = captions(s, c.d - rev, c.cap, c.P, 1640); add(n, bg, a, T, ring, ...els, cap);
    return (t) => {
      bg.at(t); place(T, 40, 210, back(pr(t, 0.05, 0.4))); const y0 = 620; els.forEach((e, i) => { const x = back(pr(t, 0.4 + i * 0.12, 0.35)), ok = i === right, on = t > rev; place(e, 110, y0 + i * 200, x * (on && ok ? 1.05 + Math.exp(-(t - rev) * 6) * 0.1 : 1)); css(e, { background: on && ok ? c.P.tag : c.P.card || '#fff', color: on && ok ? (SK2(c.P)) : c.P.ct || c.P.ink, opacity: on && !ok ? 0.42 : x > 0 ? 1 : 0 }); });
      const q = pr(t, 0.9, rev - 0.9); rr.setAttribute('stroke-dashoffset', 414.7 * q); const yy = y0 + els.length * 200; place(ring, 430, yy + 10, t > rev ? 1 - out(pr(t, rev, 0.2)) : back(pr(t, 0.7, 0.3)));
      a && a.at(Math.max(0, t - rev), { y: yy + 460 + (1 - back(pr(t, rev, 0.4))) * 900 }); cap.node.style.visibility = t > rev ? 'inherit' : 'hidden'; cap.at(t - rev);
    };
  };

  K.stat = (n, s, c) => {
    const bg = backdrop(s.bg || 'blobs', c.P), v = parseFloat(String(s.value).replace(/,/g, '')) || 0, pre = s.label2 || '', suf = s.unit || '', full = pre + v.toLocaleString('en-US') + suf;
    const N = h(`<div class="ab ttl" style="width:1080px;font-size:${fit(full, 330, 1000)}px"></div>`), L = h(`<div class="ab big" style="font-size:${fit(s.title, 92, 860)}px">${esc(s.title)}</div>`), p = h(`<div class="ab" style="width:640px;height:640px">${propSvg(s.prop || 'bulb', c.P.line || c.P.ink, 640)}</div>`), cap = captions(s, c.d, c.cap, c.P, 1590); add(n, bg, p, N, L, cap); const run = Math.min(1.6, c.d * 0.45);
    return (t) => { bg.at(t); const x = out(pr(t, 0.25, run)); N.textContent = pre + (v % 1 ? (v * x).toFixed(1) : Math.round(v * x).toLocaleString('en-US')) + suf; const e = Math.max(0, t - 0.25 - run); place(N, 0, 1040, back(pr(t, 0.1, 0.35)) * (1 + (e > 0 ? Math.exp(-e * 7) * 0.12 : 0))); place(p, 220, 320 + wave(t, 0.6) * 18, back(pr(t, 0, 0.4)) * (1 + Math.max(0, wave(t, 1.2)) * 0.03), wave(t, 0.35) * 5); place(L, (1080 - (L.offsetWidth || 700)) / 2, 1390, back(pr(t, 0.5, 0.35))); cap.at(t); };
  };

  K.compare = (n, s, c) => {
    const A = c.P, B = dress(s.palette2 || 'butter'), side = (P, l, v, p, x) => h(`<div class="ab sd" style="left:${x}px;width:540px;height:1920px;background-color:${P.a};overflow:hidden;--ink:${A.ink}"><div class="pp" style="position:absolute;left:60px;top:470px">${propSvg(p, A.line || A.ink, 420)}</div><div class="ttl" style="position:absolute;left:0;right:0;top:910px;font-size:${fit(v, 260, 470)}px">${esc(v)}</div><div class="ttl" style="position:absolute;left:0;right:0;top:1200px;font-size:${fit(l, 84, 480)}px;-webkit-text-stroke-width:16px">${esc(l)}</div></div>`);
    const L = side(A, s.label, s.value, s.prop || 'star', 0), R = side(B, s.label2, s.value2, s.prop2 || 'heart', 540), T = h(`<div class="ab big" style="font-size:${fit(s.title, 96, 880)}px">${esc(s.title)}</div>`), V = h('<div class="ab" style="width:170px;height:170px;border-radius:50%;background:var(--card,#fff);border:10px solid var(--ink);color:var(--ct,var(--ink));font-size:70px;display:grid;place-items:center">vs</div>'), cap = captions(s, c.d, c.cap, A, 1580); add(n, L, R, V, T, cap);
    const pl = L.querySelector('.pp'), pp = R.querySelector('.pp');
    return (t) => { place(L, mix(-560, 0, out(pr(t, 0, 0.35))), 0); place(R, mix(560, 0, out(pr(t, 0.08, 0.35))), 0); place(V, 455, 600, back(pr(t, 0.35, 0.3)), wave(t, 0.5) * 6); place(T, (1080 - (T.offsetWidth || 700)) / 2, 230, back(pr(t, 0.3, 0.35))); pl.style.transform = `translateY(${wave(t, 0.7) * 16}px) rotate(${wave(t, 0.4) * 5}deg)`; pp.style.transform = `translateY(${wave(t, 0.7, 0.4) * 16}px) rotate(${wave(t, 0.4, 0.5) * 5}deg)`; cap.at(t); };
  };

  K.type = (n, s, c) => {
    const words = String(s.title || s.text || '').split(/\s+/).filter(Boolean).slice(0, 10), gap = Math.min(0.42, (c.d * 0.7) / Math.max(1, words.length)), cols = [c.P.soft], dark = ['#26234F', '#7B4E9C', '#120C38'].includes(c.P.a) || c.P.cap === '#F7F2E4', tall = SK === 'poster', slim = tall || SK === 'comic' || SK === 'chalk' || SK === 'notebook'; n.style.background = c.P.a;
    const blob = h(`<div class="ab" style="width:1500px;height:1500px;border-radius:44% 56% 52% 48%;background:${c.P.b}"></div>`), box = h('<div class="ab" data-part="title" style="width:940px;left:70px;height:1920px;display:flex;flex-wrap:wrap;align-content:center;gap:10px 34px"></div>'), p = s.prop ? h(`<div class="ab">${propSvg(s.prop, c.P.line || c.P.ink, 330)}</div>`) : null;
    const long = Math.max(...words.map((w) => w.length), 4), size = slim ? Math.min(words.length > 6 ? 200 : 300, Math.floor((tall ? 2150 : 2000) / long)) : Math.min(words.length > 6 ? 150 : 210, Math.floor(1560 / long)), els = words.map((w, i) => { const e = h(`<span style="font-size:${size}px;line-height:${tall ? 1.12 : 1};${tall || SK === 'comic' ? 'text-transform:uppercase;' : ''}display:inline-block;${dark ? `color:${/[*]/.test(w) ? c.P.hi : cols[0]}` : /[*]/.test(w) ? slim ? `color:${SK === 'poster' ? '#fff' : c.P.tag}` : `color:#fff;-webkit-text-stroke:22px ${c.P.ink};paint-order:stroke fill` : `color:${c.P.ink}`}"></span>`); e.textContent = w.replace(/\*/g, ''); box.appendChild(e); return e; }); add(n, blob, box, p);
    return (t) => { place(blob, -210 + wave(t, 0.13) * 90, 210 + wave(t, 0.1) * 120, 1, t * 14); els.forEach((e, i) => { const x = back(pr(t, 0.08 + i * gap, 0.24)); e.style.opacity = t > 0.08 + i * gap ? 1 : 0; e.style.transform = `translateY(${(1 - x) * 90}px) scale(${mix(1.5, 1, x)}) rotate(${(1 - x) * 8}deg)`; }); box.style.transform = `scale(${1 + (t / c.d) * 0.05})`; p && place(p, 660, 290 + wave(t, 0.6) * 20, back(pr(t, 0.3, 0.4)), 10 + wave(t, 0.4) * 8); };
  };

  K.outro = (n, s, c) => {
    const bg = backdrop(s.bg || 'dots', c.P), a = actor(c.ch, 860, doing(s, 'dances'), { y: 1570, d: c.d }), ls = wrap(s.title || 'More tomorrow?', 14), sz = Math.min(156, ...ls.map((l) => fit(l, 156, 960))), T = h(`<div class="ab ttl" style="width:1000px;font-size:${sz}px">${ls.map((l) => `<div>${esc(l)}</div>`).join('')}</div>`), B = h(`<div class="ab btnn" style="font-size:62px;background:var(--card,#fff);color:var(--ct,var(--ink));border-radius:90px;padding:30px 66px 36px;white-space:nowrap;box-shadow:0 18px 40px #0002">${esc(s.label || 'Follow for more')}</div>`); add(n, bg, a, T, B);
    return (t) => { bg.at(t); place(T, 40, a ? 250 : 700, back(pr(t, 0.05, 0.4))); a && a.at(t, { y: 1570 + (1 - back(pr(t, 0.1, 0.45))) * 700 }); place(B, (1080 - (B.offsetWidth || 600)) / 2, 1620, back(pr(t, 0.5, 0.35)) * (1 + Math.max(0, wave(t, 0.8)) * 0.03)); };
  };

  function wrap(s, max) { const o = []; let c = ''; for (const w of String(s || '').split(/\s+/).filter(Boolean)) { if (c && (c + ' ' + w).length > max) { o.push(c); c = w; } else c = c ? c + ' ' + w : w; } if (c) o.push(c); return o.length ? o : ['']; }

  /* ---------- layers a person adds on top: words, pictures, stickers and shapes ---------- */
  const FONT = { round: '"Jelly Display","Gabarito Variable",sans-serif', plain: '"Jelly Plain","Figtree",sans-serif', soft: '"Jelly Serif",Georgia,serif', comic: '"Jelly Comic",Bangers,sans-serif', tall: '"Jelly Tall",Anton,sans-serif', hand: '"Jelly Hand","Patrick Hand",cursive' };
  const SHAPES = {
    circle: (c, e) => '<ellipse cx="100" cy="100" rx="88" ry="88" fill="' + c + '" stroke="' + e + '" stroke-width="9"/>', ring: (c) => '<path d="M104 18c-52-8-90 30-86 82s44 88 92 80 82-52 72-98S140 14 88 26" fill="none" stroke="' + c + '" stroke-width="12"/>',
    box: (c, e) => '<rect x="12" y="40" width="176" height="120" rx="22" fill="' + c + '" stroke="' + e + '" stroke-width="9"/>', arrow: (c, e) => '<path d="M14 128C50 60 96 50 138 74l-8-34 58 52-66 44 4-34C94 84 64 100 44 142z" fill="' + c + '" stroke="' + e + '" stroke-width="8"/>',
    burst: (c, e) => '<path d="M100 10l18 34 34-20 0 40 40 0-24 34 24 32-40 4 2 40-36-18-18 34-18-34-36 18 2-40-40-4 24-32-24-34 40 0 0-40 34 20z" fill="' + c + '" stroke="' + e + '" stroke-width="8"/>', bubble: (c, e) => '<path d="M34 24h132q24 0 24 24v70q0 24-24 24H92l-42 42 6-42H34q-24 0-24-24V48q0-24 24-24z" fill="' + c + '" stroke="' + e + '" stroke-width="9"/>',
    line: (c) => '<path d="M10 106q50-14 92-6t88-8" fill="none" stroke="' + c + '" stroke-width="16"/>', cross: (c) => '<path d="M32 34l136 134M166 30L36 170" fill="none" stroke="' + c + '" stroke-width="24"/>', tick: (c) => '<path d="M24 108l52 54L178 36" fill="none" stroke="' + c + '" stroke-width="26"/>'
  };
  function layer(l) {
    const W = h('<div class="la"><div class="a"></div></div>'), A = W.firstElementChild, bits = [], w = +l.w || 400, col = l.color || '#FFFFFF', edge = l.edge || '#232046'; W.style.opacity = l.opacity ?? 1;
    if (l.type === 'text') {
      const t = h('<div class="t"></div>'), size = +l.size || 90, st = l.style || 'outline'; css(t, { fontFamily: FONT[l.font] || FONT.round, fontSize: size + 'px', color: col, maxWidth: w + 'px', textAlign: l.align || 'center', fontWeight: l.font === 'comic' || l.font === 'tall' || l.font === 'hand' ? 400 : l.font === 'soft' ? 500 : l.font === 'plain' ? 700 : 800, fontStyle: l.font === 'soft' ? 'italic' : 'normal', textTransform: l.caps ? 'uppercase' : 'none', letterSpacing: l.font === 'comic' ? '.03em' : '0' });
      if (st === 'outline') css(t, { webkitTextStroke: Math.max(8, size * 0.2) + 'px ' + edge, paintOrder: 'stroke fill' }); else if (st === 'box') css(t, { background: edge, padding: size * 0.22 + 'px ' + size * 0.42 + 'px ' + size * 0.28 + 'px', borderRadius: size * 0.3 + 'px' }); else if (st === 'shadow') t.style.textShadow = '0 ' + size * 0.05 + 'px ' + size * 0.2 + 'px #000b'; else if (st === 'pop') t.style.textShadow = [1, 2, 3, 4, 5, 6].map((i) => i * size * 0.012 + 'px ' + i * size * 0.014 + 'px 0 ' + edge).join(','); else if (st === 'mark') { css(t, { background: 'linear-gradient(transparent 52%,' + edge + ' 52%,' + edge + ' 92%,transparent 92%)', padding: '0 .16em' }); }
      if (l.enter === 'letters' || l.enter === 'words') String(l.text || '').split(l.enter === 'words' ? /(\s+)/ : '').forEach((x) => { if (/^\s*$/.test(x)) return t.appendChild(document.createTextNode(x)); const s = document.createElement('span'); s.textContent = x; t.appendChild(s); bits.push(s); }); else t.textContent = l.text || ''; A.appendChild(t);
    } else if (l.type === 'image') { const f = [l.hue ? 'hue-rotate(' + +l.hue + 'deg)' : '', ...(l.sticker ? ['8px 0', '-8px 0', '0 8px', '0 -8px'].map((o) => 'drop-shadow(' + o + ' 0 #fff)') : [])].join(' '); A.appendChild(h('<img alt="" src="' + esc(l.src) + '" style="display:block;width:' + w + 'px;height:auto;border-radius:' + (+l.round || 0) + 'px;' + (f.trim() ? 'filter:' + f : '') + '">')); }
    else if (l.type === 'prop') A.appendChild(h(propSvg(l.prop, edge, w))); else A.appendChild(h('<svg class="ln" width="' + w + '" height="' + w + '" viewBox="0 0 200 200">' + (SHAPES[l.shape] || SHAPES.circle)(esc(col), esc(edge)) + '</svg>'));
    return { node: W, l, at(t) {
      const L = this.l, u = t - L.start, d = L.end - L.start, on = !L.hidden && u >= 0 && u < d; W.style.visibility = on ? 'visible' : 'hidden'; if (!on) return; css(W, { left: L.x + 'px', top: L.y + 'px', transform: 'translate(-50%,-50%) rotate(' + (+L.r || 0) + 'deg)' + (L.flip ? ' scaleX(-1)' : '') });
      let x = 0, y = 0, s = 1, r = 0, o = 1; const D = Math.min(0.4, d / 2), i = pr(u, 0, D), z = pr(u, d - D, D), e = L.enter || 'pop', q = L.leave || 'none';
      if (i < 1) { const b = back(i), v = 1 - out(i); if (e === 'pop') s = mix(0.2, 1, b); else if (e === 'fade') o = i; else if (e === 'up') { y = v * 420; o = pr(i, 0, 0.4); } else if (e === 'drop') y = (1 - b) * -900; else if (e === 'left') x = v * -1100; else if (e === 'right') x = v * 1100; else if (e === 'spin') { r = (1 - b) * -220; s = mix(0.1, 1, b); } else if (e === 'zoom') { s = mix(2.6, 1, out(i)); o = i; } }
      if (z > 0) { if (q === 'fade') o *= 1 - z; else if (q === 'pop') s *= 1 - z ** 2; else if (q === 'down') y += z * z * 1400; else if (q === 'left') x -= z * z * 1200; else if (q === 'right') x += z * z * 1200; }
      const m = L.loop; if (m === 'float') y += wave(u, 0.5) * 22; else if (m === 'wiggle') r += wave(u, 1.6) * 6; else if (m === 'pulse') s *= 1 + wave(u, 1.3) * 0.06; else if (m === 'spin') r += u * 70; else if (m === 'shake') { x += wave(u, 9) * 7; r += wave(u, 7) * 1.6; } else if (m === 'bounce') y -= Math.abs(wave(u, 0.9)) * 60;
      css(A, { transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + r.toFixed(2) + 'deg) scale(' + Math.max(0, s).toFixed(4) + ')', opacity: o }); const gap = Math.min(L.enter === 'words' ? 0.22 : 0.055, (d * 0.7) / Math.max(1, bits.length)); bits.forEach((b, k) => { const g = pr(u, k * gap, 0.14); css(b, { opacity: g > 0 ? 1 : 0, transform: L.enter === 'words' ? 'scale(' + mix(0.5, 1, back(g)) + ')' : 'none' }); });
    } };
  }
  /* Names each piece of a scene and puts it in a wrapper, so a person can move, size, turn or hide it. */
  function partsOf(cam) {
    const used = {}, o = {};
    [...cam.children].forEach((e) => {
      if (e.classList.contains('fill') || e.tagName === 'CANVAS' || (!e.dataset.part && (parseInt(e.style.width) > 1100 || parseInt(e.style.height) >= 1900 || (e.tagName === 'DIV' && !e.children.length && !e.textContent && !/ttl/.test(e.className))))) return;
      let n = e.dataset.part || (/\bcap\b/.test(e.className) ? 'caption' : /\bbadge\b/.test(e.className) ? 'counter' : /\blab\b/.test(e.className) ? 'label' : /\b(big|ttl)\b/.test(e.className) ? 'title' : e.querySelector('.ms') ? 'chat' : e.tagName === 'IMG' ? 'picture' : e.querySelector('img') ? 'character' : e.querySelector('svg') || e.tagName === 'svg' ? 'object' : 'part'); used[n] = (used[n] || 0) + 1; if (used[n] > 1) n += used[n];
      const w = h('<div class="mv" data-part="' + n + '"></div>'); cam.insertBefore(w, e); w.appendChild(e); o[n] = w;
    });
    return o;
  }
  const LOOK = { warm: 'sepia(.32) saturate(1.35) hue-rotate(-8deg)', cold: 'saturate(.8) hue-rotate(14deg) brightness(1.03)', mono: 'grayscale(1) contrast(1.12)', faded: 'contrast(.84) saturate(.68) brightness(1.1)', vivid: 'saturate(1.55) contrast(1.06)', dark: 'brightness(.62) contrast(1.12)' };

  const LOOKS = ['pop', 'chalk', 'notebook', 'comic', 'poster', 'arcade'];
  let uid = 0;
  function mount(root, project, opt = {}) {
    addStyle(root.ownerDocument); SK = LOOKS.includes(project.skin) ? project.skin : 'pop'; const id = ++uid, stage = h('<div class="jc k-' + SK + '"></div>'); root.appendChild(stage);
    const all = (project.scenes || []).filter((s) => K[s.kind]), scenes = [], waits = []; let at = 0, fontsIn = false; const usual = project.transition || 'slide';
    all.forEach((s, i) => {
      const len = cl(+s.seconds || 3, 0.3, 15), d = s.clip ? cl(+s.clip.of || len, 0.3, 15) : len, P = dress(PALETTES[s.palette] || /^#/.test(s.palette || '') ? s.palette : project.palette), node = h(`<div class="sc" style="--ink:${P.ink};--tag:${P.tag};--hi:${P.hi};--pa:${P.a};${P.card ? `--card:${P.card};--ct:${P.ct};--ct2:#17122e;` : ''}z-index:${i + 1}"><div class="cm"></div></div>`), cam = node.firstElementChild; stage.appendChild(node); if (LOOK[s.look]) node.style.filter = LOOK[s.look];
      const own1 = project.character?.drawn && drawnOf(project.drawn, project.character.drawn, 'person'), star = own1 && !own1.d3 ? { ...project.character, hue: 0, ...G.JellyDrawn.person(own1) } : project.character || null;
      const ctx = { P, d, i, uid: id, cap: project.captions || 'pop', ch: s.noCharacter || (project.dim === '3d' && s.kind !== 'stage') ? null : star, moves: project.moves, art: project.art, flat: project.flat, d3: project.dim === '3d', drawn: project.drawn, locked: () => fontsIn };
      LINES = s.voice?.length && s.kind !== 'stage' ? s.voice : null; MADE = []; const draw = K[s.kind](cam, s, ctx), acting = MADE; acting.forEach((a) => waits.push(...a.wait)); scenes.push({ acting, node, cam, start: at, d: len, from: s.clip ? +s.clip.from || 0 : 0, enter: s.enter || usual, move: s.cam, draw, parts: partsOf(cam) }); at += len;
    });
    const mark = String(project.watermark || '').trim();
    if (mark) {
      const badge = h('<div class="mark"></div>');
      if (/^(made with )?jellycut$/i.test(mark)) {
        const logo = document.createElement('img');
        logo.alt = mark;
        logo.src = opt.logo || '/art/jellycut.svg';
        badge.appendChild(logo);
      } else {
        badge.classList.add('custom');
        badge.textContent = mark;
        badge.style.fontSize = Math.min(34, Math.floor(880 / mark.length)) + 'px';
      }
      stage.appendChild(badge);
    }
    const host = h('<div class="ly"></div>'), made = new Map(); stage.appendChild(host);
    const pose = (l) => { const { x, y, r, start, end, flip, loop, leave, ...rest } = l; return JSON.stringify(rest); };
    function patch(p) {
      SK = 'pop';
      const kept = (p.scenes || []).filter((s) => K[s.kind]); scenes.forEach((s, i) => { const a = kept[i]?.adj || {}; for (const n in s.parts) { const w = s.parts[n], q = a[n]; w.style.display = q?.hide ? 'none' : ''; css(w, q ? { transformOrigin: (+q.px || 540) + 'px ' + (+q.py || 960) + 'px', transform: 'translate(' + (+q.x || 0) + 'px,' + (+q.y || 0) + 'px) rotate(' + (+q.r || 0) + 'deg) scale(' + (+q.s || 1) + ')' } : { transform: '' }); } });
      const ids = new Set(); (p.layers || []).forEach((l, i) => { ids.add(l.id); let m = made.get(l.id); const k = pose(l); if (!m || m.k !== k) { m?.v.node.remove(); m = { v: layer(l), k }; made.set(l.id, m); } m.v.l = l; if (host.children[i] !== m.v.node) host.insertBefore(m.v.node, host.children[i] || null); }); for (const [id, m] of made) if (!ids.has(id)) { m.v.node.remove(); made.delete(id); }
    }
    patch(project); const dur = at || 1; let last = 0;
    function seek(t) {
      last = t = cl(t, 0, dur - 0.0001);
      scenes.forEach((s, i) => {
        const k = t - s.start, next = scenes[i + 1], span = (e) => (e === 'cut' ? 0 : e === 'fade' || e === 'zoom' || e === 'circle' ? 0.5 : 0.3), T = span(s.enter), TN = next ? span(next.enter) : 0, tail = next && t >= next.start && t < next.start + TN, on = k >= 0 && k < s.d;
        if (!on && !tail) { if (s.node.style.visibility !== 'hidden') s.node.style.visibility = 'hidden'; s.acting.forEach((a) => a.rest()); return; }
        s.node.style.visibility = 'visible'; s.draw(s.from + (tail ? s.d - 0.001 : k)); const u = cl(k / s.d), m = s.move; if (m) s.cam.style.transform = m === 'in' ? `scale(${1 + u * 0.16})` : m === 'out' ? `scale(${1.16 - u * 0.16})` : m === 'left' ? `translateX(${mix(60, -60, u)}px) scale(1.13)` : m === 'right' ? `translateX(${mix(-60, 60, u)}px) scale(1.13)` : m === 'up' ? `translateY(${mix(-90, 90, u)}px) scale(1.11)` : `translate(${wave(k, 1.1) * 9 + wave(k, 2.7) * 5}px,${wave(k, 0.9, 0.3) * 9 + wave(k, 3.1) * 4}px) rotate(${wave(k, 0.7) * 0.5}deg) scale(1.04)`;
        const x = i && on && T ? pr(k, 0, T) : 1, e = on ? s.enter : next.enter, v = 1 - out(x), g = tail ? out(pr(t, next.start, TN)) : 0; let tr = 'none', op = 1, cp = 'none';
        if (x < 1) { if (e === 'fade') op = x; else if (e === 'zoom') { op = pr(x, 0, 0.6); tr = `scale(${1 + v * 0.7})`; } else if (e === 'circle') cp = `circle(${(out(x) * 1250).toFixed(0)}px at 540px 1000px)`; else if (e === 'left') tr = `translateX(${(v * 1080).toFixed(1)}px)`; else if (e === 'drop') tr = `translateY(${(-v * 1920).toFixed(1)}px)`; else tr = `translateY(${(v * 1920).toFixed(1)}px)`; } else if (tail) { if (e === 'left') tr = `translateX(${(-g * 420).toFixed(1)}px)`; else if (e === 'slide') tr = `translateY(${(-g * 420).toFixed(1)}px)`; else if (e === 'drop') tr = `translateY(${(g * 420).toFixed(1)}px)`; }
        css(s.node, { opacity: op, transform: tr, clipPath: cp });
      });
      for (const m of made.values()) m.v.at(t);
    }
    seek(0);
    const imgs = [...stage.querySelectorAll('img')];
    const ready = Promise.all([root.ownerDocument.fonts ? root.ownerDocument.fonts.ready : 0, ...waits, ...imgs.map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))]).then(() => { seek(last); fontsIn = true; });
    return { duration: dur, starts: scenes.map((s) => s.start), seek, ready, stage, patch(p) { patch(p); seek(last); }, parts: (i) => scenes[i]?.parts || {}, layer: (id) => made.get(id)?.v.node, destroy() { stage.remove(); scenes.forEach((s) => s.acting.forEach((a) => a.destroy?.())); } };
  }
  G.Jelly = { mount, LOOKS, PALETTES, KINDS: Object.keys(K), FONT, SHAPES, version: 2 };
})(window);
