// Everything a customer can choose from: characters, styles, music and drawn objects.
import { PUPPETS } from './puppets.mjs';
const poses = (id) => Object.fromEntries(['idle', 'happy', 'point', 'shock'].map((p) => [p, `/art/characters/${id}/${p}.webp`]));
export const CHARACTERS = [
  { id: 'gorilla', name: 'Bongo', about: 'Tired gym coach' },
  { id: 'cat', name: 'Miso', about: 'Fed-up cat' },
  { id: 'skeleton', name: 'Mr. Bones', about: 'Dead honest teacher' },
  { id: 'gran', name: 'Gran', about: 'New to the internet' },
  { id: 'robot', name: 'Crumb', about: 'Toaster with opinions' },
  { id: 'kid', name: 'Pip', about: 'Asks too many questions' },
  { id: 'fox', name: 'Rusty', about: 'Postman, mostly on time' },
  { id: 'monster', name: 'Blink', about: 'One eye, big opinions' },
  { id: 'badger', name: 'Crumpet', about: 'Baker who hugs too long' },
  { id: 'knight', name: 'Sir Pots', about: 'Brave, until dinner' },
  { id: 'heron', name: 'Mr. Stilts', about: 'Librarian who has seen things' }
].map((c) => ({ ...c, poses: poses(c.id), src: `/art/characters/${c.id}/body.webp`, rig: PUPPETS[c.id] }));
/* Outfits and side characters that can join any scene. */
export const EXTRAS = [{ id: 'doctor', name: 'Dr. Bones', of: 'skeleton' }, { id: 'sugar', name: 'King Sugar' }, { id: 'tooth', name: 'Molly the tooth' }, { id: 'liver', name: 'Olly the liver' }].map((c) => ({ ...c, src: `/art/characters/${c.id}/body.webp`, rig: PUPPETS[c.id] }));
export const PLACES = ['clinic', 'kitchen', 'mouth', 'belly', 'park', 'gym', 'classroom', 'beach', 'space', 'forest', 'living', 'city', 'castle', 'office', 'underwater', 'night', 'theatre'];

export const STYLES = [
  { id: 'free', name: 'Anything you describe', group: 'Free', about: 'Say who, where and what happens. Your words become the scenes', palette: 'sky', captions: 'pop', music: 'bounce', transition: 'left', example: 'library-rules' },
  { id: '3d', dim: '3d', name: '3D cartoon', group: '3D', about: 'Toy-like characters, real light and a camera that moves around them', palette: 'sky', captions: 'pop', music: 'bounce', transition: 'cut', example: 'the-last-slice' },
  { id: 'facts', name: 'Cartoon facts', group: 'Teach', about: 'A character reacts while each fact lands', palette: 'peach', captions: 'pop', music: 'bounce', character: 'skeleton', example: 'dr-bones-on-sugar' },
  { id: 'lesson', skin: 'chalk', name: 'Chalkboard lesson', group: 'Teach', about: 'A strange teacher, a board and one good reason', palette: 'mint', captions: 'pop', music: 'curious', character: 'skeleton', example: 'why-the-sky-is-blue' },
  { id: 'comic', skin: 'comic', name: 'Comic page', group: 'Funny', about: 'Loud letters, ink dots and a hero nobody asked for', palette: 'sky', captions: 'pop', music: 'bounce', character: 'robot', example: 'captain-crumb' },
  { id: 'coach', skin: 'poster', name: 'Workout coach', group: 'Teach', about: 'Rep counter, progress bar and a sweaty friend', palette: 'mint', captions: 'pop', music: 'bounce', character: 'gorilla', example: 'three-move-morning' },
  { id: 'parable', name: 'Dark parable', group: 'Stories', about: 'Thin lines, tiny people, a point to make', palette: 'night', captions: 'one', music: 'deep', transition: 'fade', example: 'the-bell' },
  { id: 'story', name: 'Paper story', group: 'Stories', about: 'Hand-drawn cut-outs for an emotional story', palette: 'night', captions: 'soft', music: 'warm', transition: 'fade', example: 'one-umbrella' },
  { id: 'history', name: 'History sketch', group: 'Stories', about: 'Ink drawings and one word at a time', palette: 'night', captions: 'one', music: 'deep', transition: 'fade', example: 'eiffel-tower-for-sale' },
  { id: 'gentle', name: 'Quiet thoughts', group: 'Stories', about: 'Slow skies and a soft line of text', palette: 'night', captions: 'soft', music: 'warm', transition: 'fade', example: 'not-every-day' },
  { id: 'chat', name: 'Text messages', group: 'Funny', about: 'A chat that goes wrong, bubble by bubble', palette: 'butter', captions: 'pop', music: 'curious', character: 'robot', example: 'toaster-boundaries' },
  { id: 'versus', skin: 'comic', name: 'This vs that', group: 'Funny', about: 'Two sides, one winner', palette: 'sky', captions: 'pop', music: 'bounce', example: 'octopus-vs-you' },
  { id: 'quiz', skin: 'notebook', name: 'Quick quiz', group: 'Teach', about: 'Question, timer, reveal', palette: 'sky', captions: 'pop', music: 'curious', character: 'skeleton', example: 'hottest-planet' },
  { id: 'rank', skin: 'arcade', name: 'Countdown', group: 'Teach', about: 'Top three, saving the best for last', palette: 'lilac', captions: 'pop', music: 'curious', example: 'biggest-planets' },
  { id: 'numbers', name: 'Big numbers', group: 'Teach', about: 'Figures that count up and stick', palette: 'blush', captions: 'pop', music: 'bounce', example: 'body-in-numbers' },
  { id: 'type', skin: 'poster', name: 'Moving words', group: 'Bold', about: 'Just words, hitting hard', palette: 'peach', captions: 'pop', music: 'deep', example: 'start-before-ready' }
];
/* Looks change the lettering, paper and boxes of a whole video. */
export const SKINS = [{ id: 'pop', name: 'Cartoon' }, { id: 'chalk', name: 'Chalkboard' }, { id: 'notebook', name: 'Notebook' }, { id: 'comic', name: 'Comic book' }, { id: 'poster', name: 'Poster' }, { id: 'arcade', name: 'Arcade' }];
export const MUSIC = [
  { id: 'bounce', name: 'Bounce', src: '/music/bounce.mp3' }, { id: 'warm', name: 'Warm', src: '/music/warm.mp3' },
  { id: 'curious', name: 'Curious', src: '/music/curious.mp3' }, { id: 'deep', name: 'Deep', src: '/music/deep.mp3' }
];
export const SOUNDS = ['pop', 'whoosh', 'ding', 'boing', 'click', 'thud', 'sparkle', 'buzzer', 'riser', 'tada'];
export const SHAPES = ['circle', 'ring', 'box', 'arrow', 'burst', 'bubble', 'line', 'cross', 'tick'];
export const PROPS = ['carrot', 'heart', 'brain', 'bone', 'water', 'sun', 'moon', 'planet', 'rocket', 'dumbbell', 'coffee', 'coin', 'bulb', 'book', 'milk', 'walnut', 'oats', 'octopus', 'bolt', 'star', 'phone', 'clock', 'fire', 'plant'];
export const PALETTE_IDS = ['peach', 'blush', 'butter', 'mint', 'sky', 'lilac', 'grape', 'night'];
export const SCENES = ['street', 'bedroom', 'platform', 'street-late', 'sea', 'ice-night', 'ice-plain', 'sea-bed'];
export const CUTOUTS = ['umbrella-young', 'sewing', 'leaving', 'umbrella-old', 'ship', 'ship-stuck', 'hauling', 'wreck'];
export const character = (id) => CHARACTERS.find((c) => c.id === id) || null;
/* Videos remember who is in them. The drawing and its joints are added when they are shown. */
export const actorOf = (id) => character(id) || EXTRAS.find((c) => c.id === id) || null;
const dressed = (k) => { const c = k?.base && actorOf(k.base); return c ? { ...k, src: c.src, rig: c.rig } : k && !k.src && k.poses?.idle ? { ...k, src: k.poses.idle } : k; };
export const hydrate = (p) => ({ ...p, character: p?.character ? dressed(p.character) : p?.character, scenes: (p?.scenes || []).map((s) => (s.cast ? { ...s, cast: s.cast.map((k) => ({ ...dressed(k), ...(k.wear ? { wear: k.wear.map(dressed) } : {}) })) } : s)) });
export const style = (id) => STYLES.find((s) => s.id === id) || STYLES[0];
/* Drawing styles and personalities for characters people make themselves. */
