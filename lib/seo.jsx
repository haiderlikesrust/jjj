import { EXAMPLES, FILMS3D } from './examples.mjs'; import { linesOf } from './voices.mjs';
export const SITE = (process.env.SITE_URL || 'http://localhost:4310').replace(/\/$/, '');
export const Ld = ({ data }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c') }} />;
export const film = (slug) => EXAMPLES.find((e) => e.slug === slug) || FILMS3D.find((f) => f.slug === slug) || null;
/* Everything said or written in a video, in order, for people who cannot watch it and for search engines. */
export const transcript = (e) => { if (e.script) return e.script; if (!e.project) return []; const said = linesOf(e.project), out = []; e.project.scenes.forEach((s, i) => { if (s.title) out.push({ who: '', text: s.title, head: true }); const l = said.filter((x) => x.i === i); if (l.length) l.forEach((x) => out.push({ who: x.who, text: x.text })); else [s.text, s.label].filter(Boolean).forEach((text) => out.push({ who: '', text })); }); return out; };
export const lengthOf = (e) => (e.project ? Math.round(e.project.scenes.reduce((t, s) => t + s.seconds, 0)) : e.seconds);
export const card = (title, description, path, image, more = {}) => ({ title, description, alternates: { canonical: path }, openGraph: { title, description, url: path, siteName: 'Jellycut', type: 'website', images: [{ url: image, width: 1200, height: 630 }], ...more }, twitter: { card: 'summary_large_image', title, description, images: [image] } });
