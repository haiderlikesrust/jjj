// What each kind of scene is called and which things a person can change in it.
export const TX = { title: ['Big words', 60], label: ['Small label', 36], text: ['Caption', 180], count: ['Number', 7], value: ['Number', 14], unit: ['After the number', 8] };
export const K = {
  stage: { n: 'Free scene', f: ['title', 'text', 'label'], s: { seconds: 4, bg: 'dots', cast: [{ act: 'walks in, waves and talks' }], text: 'Write the line here.' } },
  hook: { n: 'Opening line', f: ['title', 'text', 'act', 'prop', 'bg'], s: { title: 'Wait for it', seconds: 2.4 } },
  fact: { n: 'Fact', f: ['label', 'title', 'text', ['count', 'Counter, like 1/3'], 'act', 'prop', 'bg'], s: { label: 'Did it', title: 'New fact', text: 'Write one short sentence here.', prop: 'bulb', seconds: 3.6 } },
  coach: { n: 'Exercise', f: ['title', ['value', 'Reps'], 'variant', 'act', 'text'], v: { squat: 'Squat', jump: 'Jump', side: 'Side bend', lift: 'Lift', march: 'March' }, s: { title: 'Squats', value: '6', variant: 'squat', text: 'Slow down. Then up.', seconds: 5 } },
  chat: { n: 'Text messages', f: [['title', 'Name at the top'], 'lines', 'variant'], v: { card: 'Card', phone: 'Phone', dark: 'Dark phone' }, h: 'One message per line. Start each with me: or them:', s: { variant: 'phone', title: 'Mum', lines: 'them: are you up\nme: yes\nthem: liar', seconds: 6 } },
  type: { n: 'Moving words', f: ['title', 'prop'], h: 'Put *stars* around a word to make it stand out.', s: { title: 'Say it *loud*', seconds: 2.6 } },
  stat: { n: 'Big number', f: ['value', 'unit', ['label2', 'Before the number'], ['title', 'What it means'], 'text', 'prop', 'bg'], s: { value: '100', unit: '%', title: 'of people blink', prop: 'bulb', text: 'You just did it too.', seconds: 3.8 } },
  quiz: { n: 'Quiz question', f: [['title', 'Question'], 'lines', ['value', 'Right answer (1, 2, 3 or 4)'], ['text', 'Why it is right'], 'bg'], h: 'One answer per line, up to four.', s: { title: 'Which one is true?', lines: 'This one\nThat one\nNeither', value: '2', text: 'Because of this.', seconds: 7 } },
  compare: { n: 'This vs that', f: ['title', ['label', 'Left name'], ['value', 'Left number'], 'prop', ['label2', 'Right name'], ['value2', 'Right number'], 'prop2', 'palette2', 'text'], s: { title: 'Speed', label: 'Cat', value: '48', prop: 'bolt', label2: 'You', value2: '20', prop2: 'heart', palette2: 'butter', text: 'Not even close.', seconds: 3.8 } },
  rank: { n: 'Countdown place', f: [['count', 'Place'], 'title', 'label', 'text', 'prop', 'bg'], s: { count: '1', title: 'The winner', prop: 'star', text: 'Nobody saw that coming.', seconds: 3.6 } },
  paper: { n: 'Paper picture', f: ['text', 'image', 'cut', 'variant', 'fx'], v: { still: 'Stand', walk: 'Walk', wave: 'Sway', sail: 'Sail', haul: 'Pull', sink: 'Sink' }, s: { image: '/art/scenes/street.webp', cut: '/art/cutouts/umbrella-young.webp', variant: 'walk', text: 'Write the line here.', seconds: 4.6 } },
  parable: { n: 'Dark village', f: ['text', 'variant'], v: { crowd: 'Crowd', bell: 'Bell tower', speaker: 'Speaker', wall: 'Wall', coins: 'Gold', alone: 'One man' }, s: { variant: 'crowd', text: 'Everybody ran. Nobody asked why.', seconds: 4.6 } },
  gentle: { n: 'Quiet sky', f: ['text', 'variant'], v: { kite: 'Kite', balloon: 'Balloon', boat: 'Boat', tree: 'Tree' }, s: { variant: 'balloon', text: 'Some days you just drift.', seconds: 4.8 } },
  outro: { n: 'Ending', f: ['title', ['label', 'Button'], 'act', 'bg'], s: { title: 'More tomorrow?', label: 'Follow along', seconds: 2.6 } }
};
export const BG = { '': 'Auto', rays: 'Rays', dots: 'Dots', waves: 'Waves', blobs: 'Blobs' }, FX = { '': 'None', rain: 'Rain', snow: 'Snow', dust: 'Dust', embers: 'Embers', bubbles: 'Bubbles' };
export const CUT = { slide: 'Slide up', left: 'Slide in', drop: 'Drop', fade: 'Fade', zoom: 'Zoom', circle: 'Circle', cut: 'Straight cut' }, CAM = { '': 'Still', in: 'Push in', out: 'Pull back', left: 'Pan left', right: 'Pan right', up: 'Tilt up', hand: 'Handheld' }, LOOK = { '': 'None', warm: 'Warm', cold: 'Cold', mono: 'Black and white', faded: 'Faded', vivid: 'Vivid', dark: 'Dark' };
export const ENTER = { pop: 'Pop', fade: 'Fade', up: 'Rise', drop: 'Drop', left: 'From left', right: 'From right', spin: 'Spin', zoom: 'Zoom', letters: 'Type out', words: 'Word by word', none: 'Just there' }, LEAVE = { none: 'Just goes', fade: 'Fade', pop: 'Shrink', down: 'Fall', left: 'To left', right: 'To right' }, LOOP = { none: 'Still', float: 'Float', wiggle: 'Wiggle', pulse: 'Pulse', bounce: 'Bounce', shake: 'Shake', spin: 'Spin' };
/* Ready camera moves for a 3D scene. */
export const CAM3 = { still: ['Still', () => [{ at: 0, x: 540, y: 960, zoom: 1 }]], swing: ['Swing around', (d) => [{ at: 0, x: 540, y: 1060, zoom: 1.12, turn: -24, tilt: 8 }, { at: d * 0.12, x: 540, y: 1060, zoom: 1.12, turn: 20, tilt: 8 }]], close: ['Move in', (d) => [{ at: 0, x: 540, y: 960, zoom: 1 }, { at: d * 0.25, x: 540, y: 1000, zoom: 1.6, turn: 6, tilt: 2 }]], top: ['From above', (d) => [{ at: 0, x: 540, y: 1200, zoom: 1.05, turn: -16, tilt: 42 }, { at: d * 0.2, x: 540, y: 1080, zoom: 1.1, turn: 6, tilt: 14 }]], low: ['From below', () => [{ at: 0, x: 540, y: 980, zoom: 1.15, turn: -8, tilt: -8 }]], side: ['From the side', () => [{ at: 0, x: 540, y: 1060, zoom: 1.15, turn: 34, tilt: 6 }]] };
export const FONTS = { round: ['Round', 'Jelly Display'], plain: ['Plain', 'Jelly Plain'], comic: ['Comic', 'Jelly Comic'], tall: ['Tall', 'Jelly Tall'], hand: ['Handwritten', 'Jelly Hand'], soft: ['Soft', 'Jelly Serif'] }, TSTYLE = { outline: 'Outline', plain: 'Plain', box: 'Box', shadow: 'Shadow', pop: '3D', mark: 'Marker' };
export const COLORS = ['#FFFFFF', '#232046', '#E5305A', '#FF8A5C', '#FFD84D', '#2FAE79', '#2F7BE8', '#8E63E8', '#FF9DB0', '#A6E3CB'];
export const PRESETS = [
  { n: 'Big title', l: { text: 'Big title', font: 'round', style: 'outline', size: 150, color: '#FFFFFF', edge: '#232046', enter: 'pop' } },
  { n: 'Comic shout', l: { text: 'BOOM!', font: 'comic', style: 'pop', size: 190, color: '#FFD84D', edge: '#E5305A', r: -8, enter: 'zoom', loop: 'wiggle' } },
  { n: 'Label', l: { text: 'New today', font: 'round', style: 'box', size: 84, color: '#FFFFFF', edge: '#E5305A', enter: 'left' } },
  { n: 'Marker note', l: { text: 'read this bit', font: 'hand', style: 'mark', size: 120, color: '#232046', edge: '#FFD84D', enter: 'words' } },
  { n: 'Poster', l: { text: 'Louder', font: 'tall', style: 'plain', size: 260, color: '#232046', edge: '#FFFFFF', caps: true, enter: 'up' } },
  { n: 'Soft quote', l: { text: 'Some days floating is enough.', font: 'soft', style: 'shadow', size: 92, color: '#FFFFFF', edge: '#232046', enter: 'fade' } },
  { n: 'Typed out', l: { text: 'It was 3 a.m.', font: 'plain', style: 'shadow', size: 92, color: '#FFFFFF', edge: '#232046', enter: 'letters' } },
  { n: 'Caption', l: { text: 'A small line of text', font: 'plain', style: 'box', size: 58, color: '#232046', edge: '#FFFFFF', enter: 'up' } }
];
export const PART = { caption: 'Caption', counter: 'Counter', label: 'Small label', title: 'Big words', chat: 'Messages', picture: 'Picture', character: 'Character', object: 'Object', part: 'Extra' };
export const partName = (n) => { const m = /^([a-z]+)(\d*)$/.exec(n); return (PART[m[1]] || 'Item') + (m[2] ? ` ${m[2]}` : ''); };
export const titleOf = (s) => s.title?.replace(/\*/g, '') || s.text || s.says?.[0]?.text || K[s.kind].n;
export const uid = () => Math.random().toString(36).slice(2, 10);
export const r2 = (n) => Math.round(n * 100) / 100;
