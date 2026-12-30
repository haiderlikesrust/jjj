import 'server-only'; import { all, one, planOf, settings } from './db.mjs'; import { character } from './catalog.mjs';
// Turns a chosen character id into what the video engine needs. "lib:cat" is a built-in one, anything else belongs to the user.
export function resolveCharacter(user, id) {
  if (!id) return null;
  if (id.startsWith('lib:')) { const c = character(id.slice(4)); return c ? { id, base: c.id, name: c.name, hue: 0 } : null; }
  const c = one('SELECT * FROM characters WHERE id=? AND user=?', id, user); if (!c) return null;
  if (c.rig) return { id, src: c.src, rig: JSON.parse(c.rig), name: c.name, hue: c.hue }; if (c.drawing) return { id, name: c.name, about: c.about, drawing: JSON.parse(c.drawing) }; const moves = c.moves ? { moves: JSON.parse(c.moves) } : {}; return c.poses ? { id, poses: JSON.parse(c.poses), ...moves, name: c.name, hue: c.hue } : c.src ? { id, src: c.src, ...moves, name: c.name } : { id, base: c.base, name: c.name, hue: c.hue };
}
export const words = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
/* Everything the character page needs for one character, joints and first picture included. */
export function fullCharacter(user, id) { const c = myCharacters(user, true).find((x) => x.id === id); if (!c) return null; const x = one('SELECT spec,original,before FROM characters WHERE id=?', id); return { ...c, back: !!x.before, spec: x.spec ? JSON.parse(x.spec) : null, original: x.original }; }
export const myCharacters = (user, all2 = false) => all('SELECT id,name,base,hue,src,about,poses,moves,drawing,rig,ready FROM characters WHERE user=? ORDER BY created DESC', user).filter((c) => all2 || c.ready).map((c) => ({ ...c, rig: c.rig ? JSON.parse(c.rig) : null, poses: c.poses ? JSON.parse(c.poses) : null, moves: c.moves ? JSON.parse(c.moves) : null, drawing: c.drawing ? JSON.parse(c.drawing) : null }));
/* A person's own characters in the shape the script writer needs. */
export const mineFor = (user) => all('SELECT id,name,about FROM characters WHERE user=? AND ready=1 ORDER BY created DESC LIMIT 30', user).map((c) => ({ ...c, character: resolveCharacter(user, c.id) }));
const TONES = ['friendly', 'funny', 'serious', 'spicy'];
/* What a person wants every new video to start with. Empty means: let the style decide. */
export function prefsOf(u) { let p = {}; try { p = JSON.parse(u.prefs || '{}'); } catch {} return { style: '', character: '', captions: '', music: '', tone: 'friendly', seconds: 25, volume: 0.5, ...p }; }
export { TONES };
export function me(u) { const s = settings(), p = planOf(s, u.plan); return { id: u.id, name: u.name, email: u.email, role: u.role, credits: u.credits, plan: u.plan, planName: p.name, characters: u.role === 'admin' ? 99 : p.characters, spicy: s.spicy && (u.role === 'admin' || !!p.spicy), watermark: u.role !== 'admin' && !!p.watermark }; }
export const publicSettings = () => { const s = settings(); return { watermark: s.watermark, announcement: s.announcement, maintenance: s.maintenance, creditsPer45: s.creditsPer45, reExport: s.reExport, maxSeconds: s.maxSeconds, making: s.making, signups: s.signups, signupCredits: s.signupCredits, plans: s.plans, packs: s.packs, paymentsNote: s.paymentsNote, styles: s.styles }; };
