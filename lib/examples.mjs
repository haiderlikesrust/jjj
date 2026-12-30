// The example videos on the landing page. Every one is a normal project a customer could open and edit.
// Facts used here were kept to well-established ones.
import ready from './films/ready.json' with { type: 'json' };
const P = (n) => `/art/scenes/${n}.webp`;
const C = (n) => `/art/cutouts/${n}.webp`;

/* 3D films. Made with code in scripts/film3d, not in the studio, so they can be watched but not opened. */
export const FILMS3D = [
  { slug: 'egg-hot-tub', name: 'Nobody comes back from the hot tub', tag: '3D', film: true, seconds: 32, script: [{"who":"sunny","text":"Gary got picked! Where is he going?"},{"who":"benny","text":"The hot tub! Lucky Gary!"},{"who":"gary","text":"Ooh, bubbles! It is a little bit warm."},{"who":"old egg","text":"Nobody comes back from the hot tub."},{"who":"benny","text":"Because it is so nice?"},{"who":"old egg","text":"No."},{"who":"sunny","text":"Gary! You came back!"},{"who":"gareth","text":"Gary was soft. I am Gareth."},{"who":"sunny","text":"My turn! Pick me! Pick me!"},{"who":"benny","text":"Ooh, she got the tanning bed!"},{"who":"sunny","text":"Totally worth it."}], about: 'Three eggs in a fridge, one kitchen mitt and a very soft goodbye' },
  { slug: 'how-deep', name: 'How deep is the ocean?', tag: '3D', film: true, seconds: 33, script: [{"who":"pilot","text":"How deep can it be?"},{"who":"narrator","text":"At forty metres, holiday divers have to turn back."},{"who":"narrator","text":"At two hundred, the sunlight starts to run out."},{"who":"narrator","text":"At one thousand, it is completely black."},{"who":"pilot","text":"Ooh, a little lamp!"},{"who":"pilot","text":"Not a lamp! Not a lamp!"},{"who":"narrator","text":"At three thousand eight hundred lies the Titanic."},{"who":"narrator","text":"The bottom is almost eleven thousand. Mount Everest would fit in here and still be underwater."},{"who":"narrator","text":"And something of ours got here first."},{"who":"pilot","text":"Is that a plastic bag?"}], about: 'A tiny submarine falls eleven kilometres and finds something of ours' },
  { slug: 'knuckle-crack', name: 'Is cracking your knuckles bad?', tag: '3D', film: true, seconds: 35, script: [{"who":"gran","text":"Stop cracking your knuckles! You will ruin your hands!"},{"who":"narrator","text":"Will you? Let us look inside. A knuckle is two bones sliding on slippery fluid."},{"who":"narrator","text":"Pull them apart, and a bubble of gas pops into the gap."},{"who":"narrator","text":"That is the crack. Not your bones."},{"who":"narrator","text":"One doctor cracked only his left hand for sixty years, just to prove his mother wrong."},{"who":"narrator","text":"Both hands were fine. He won an Ig Nobel Prize for it."},{"who":"doctor","text":"Sorry, Mum!"},{"who":"gran","text":"Ooh. That is actually lovely."}], about: 'A trip inside a finger, and a doctor who spent sixty years proving his mother wrong' },
  { slug: 'moon-golf', name: 'The man who played golf on the Moon', tag: '3D', film: true, seconds: 32, script: [{"who":"narrator","text":"In 1971, an astronaut flew to the Moon with something strange in a sock."},{"who":"narrator","text":"It was a golf club."},{"who":"astronaut","text":"Watch this!"},{"who":"narrator","text":"His suit was so stiff, he had to swing with one hand."},{"who":"mission control","text":"You hit more Moon than ball."},{"who":"astronaut","text":"There it goes! Miles and miles and miles!"},{"who":"narrator","text":"Fifty years later, somebody measured it on the old photos. Forty yards."},{"who":"narrator","text":"Low gravity. Very high confidence."},{"who":"alien","text":"Excuse me. Is this yours?"}], about: 'A true story with one sock, one stiff suit and forty yards of glory' },
  { slug: 'elevator-button', name: 'The elevator button that does nothing', tag: '3D', film: true, seconds: 30, script: [{"who":"man","text":"Come on, come on, come on!"},{"who":"narrator","text":"You have pressed this button a thousand times. In most American elevators, it does nothing."},{"who":"narrator","text":"It has a wire. The elevator just isn't listening."},{"who":"narrator","text":"Since 1990, US law makes the doors wait, so everybody has time to get in."},{"who":"lady","text":"Thank you!"},{"who":"narrator","text":"Then they close by themselves. You pressed, they closed, and you took the credit."},{"who":"man","text":"I did that."},{"who":"narrator","text":"It does still work in fire service mode."},{"who":"firefighter","text":"Excuse me, sir."},{"who":"narrator","text":"Everyone else is just exercising one finger."}], about: 'Real 3D characters, a camera that moves and six spoken lines, all written as code' },
  { slug: 'never-dig-down', name: 'Never dig straight down', tag: '3D', film: true, seconds: 26, script: [{"who":"voice from the sky","text":"Never dig straight down!"},{"who":"miner","text":"Huh? Who said that?"},{"who":"miner","text":"Whatever. I am digging straight down."},{"who":"miner","text":"Dirt. Stone. Ooh, gold!"},{"who":"miner","text":"Aaaaaaaaah!"},{"who":"miner","text":"Oh. Soft."},{"who":"miner","text":"Not agaaaain!"},{"who":"miner","text":"Nice view. Wait. Is that me?"},{"who":"miner","text":"Never dig straight down!"}], about: 'A block world story that ends exactly where it starts, so it loops forever' },
];

const PLAIN = [
  /* sugar:start */
  { slug: 'dr-bones-on-sugar', name: 'Dr. Bones explains sugar', style: 'facts', tag: 'Health', character: 'skeleton', project: { skin: 'pop', palette: 'mint', captions: 'pop', music: 'bounce', volume: 0.35, transition: 'left', scenes: [
    { kind: 'stage', seconds: 4.6, image: '/art/places/clinic.webp', cast: [{ base: 'skeleton', x: 540, size: 1000, wear: [{ at: 2.35, base: 'doctor' }], act: [['walks in', 1.3], ['has an idea', 0.6], ['spins', 0.9], ['flexes', 1.8]] }], says: [{ text: 'The doctor is in!', at: 3, until: 4.6 }], shots: [{ at: 3.1, x: 540, y: 1000, zoom: 1.25 }] },
    { kind: 'stage', seconds: 5.2, image: '/art/places/kitchen.webp', title: 'One can of soda', cast: [{ base: 'kid', x: 290, size: 620, act: [['drinks a soda', 3], ['gasps', 2.2]], quiet: true }, { base: 'doctor', x: 790, size: 860, act: [['walks in from the left', 0.01], ['points to the left and talks', 3], ['shakes his head', 2.2]] }], things: [{ what: 'sugarspoon', x: 170, y: 520, w: 200, at: 0.9 }, { what: 'sugarspoon', x: 355, y: 520, w: 200, at: 1.1 }, { what: 'sugarspoon', x: 540, y: 520, w: 200, at: 1.3 }, { what: 'sugarspoon', x: 725, y: 520, w: 200, at: 1.5 }, { what: 'sugarspoon', x: 910, y: 520, w: 200, at: 1.7 }, { what: 'sugarspoon', x: 170, y: 715, w: 200, at: 1.9 }, { what: 'sugarspoon', x: 355, y: 715, w: 200, at: 2.1 }, { what: 'sugarspoon', x: 540, y: 715, w: 200, at: 2.3 }, { what: 'sugarspoon', x: 725, y: 715, w: 200, at: 2.5 }, { what: 'sugarspoon', x: 910, y: 715, w: 200, at: 2.7 }], text: 'More than ten teaspoons of sugar. In one can.' },
    { kind: 'stage', seconds: 4.2, image: '/art/places/mouth.webp', floor: 1560, cast: [{ base: 'tooth', x: 790, size: 600, act: [['waves', 1.5], ['gasps', 0.8], ['shivers', 1.9]], quiet: true }, { base: 'sugar', x: 300, size: 620, act: [['stands', 0.6], ['sneaks in', 1.7], ['laughs', 1.9]] }], text: 'Germs on your teeth love sugar.', shots: [{ at: 2.6, x: 540, y: 1200, zoom: 1.2 }] },
    { kind: 'stage', seconds: 4.2, image: '/art/places/mouth.webp', floor: 1560, enter: 'cut', cast: [{ base: 'tooth', x: 760, size: 600, act: [['panics', 1.1], ['falls over', 0.8], ['cries', 2.3]], quiet: true }, { base: 'sugar', x: 330, size: 620, act: [['3 punches', 1.35], ['laughs', 1.2], ['flexes', 1.65]] }], text: 'They turn it into acid, and acid eats holes.', shakes: [0.25, 0.7, 1.15] },
    { kind: 'stage', seconds: 5.6, image: '/art/places/kitchen.webp', title: 'Sugar rush!', cast: [{ base: 'kid', x: 540, size: 800, act: [['runs around', 1.7], ['3 star jumps', 1.2], ['yawns', 0.8], ['faints', 1.9]], quiet: true }], text: 'Your energy shoots up fast. Then it crashes.', shakes: [4.6] },
    { kind: 'stage', seconds: 4.6, image: '/art/places/belly.webp', title: 'Poor liver', cast: [{ base: 'liver', x: 540, size: 840, act: [['2 reps lifts the barbell', 3], ['faints', 1.6]] }], text: 'Your liver turns the extra into fat.', shakes: [4.2] },
    { kind: 'stage', seconds: 5.6, image: '/art/places/clinic.webp', cast: [{ base: 'doctor', x: 400, size: 1000, act: [['walks in', 1.1], ['shakes his head', 1.4], ['points and talks', 3.1]] }], things: [{ what: 'meter', x: 800, y: 560, w: 330, at: 1.2, enter: 'right', loop: 'float' }, { what: 'love', x: 850, y: 1010, w: 320, at: 3, enter: 'pop', loop: 'pulse' }], label: 'Too much, for years', text: 'Higher risk of type 2 diabetes and heart disease.' },
    { kind: 'stage', seconds: 5, image: '/art/places/kitchen.webp', title: 'Easy swap', cast: [{ base: 'doctor', x: 300, size: 860, act: [['stands holding a soda', 0.6], ['throws the soda', 1.2], ['claps', 1], ['points and talks', 2.2]] }, { base: 'kid', x: 800, size: 620, act: [['stands', 1.6], ['drinks a glass of water', 1.8], ['cheers', 1.6]], quiet: true }], text: 'Drink water. Keep sweets for sometimes.' },
    { kind: 'stage', seconds: 4.2, bg: 'rays', palette: 'mint', title: 'Your body says thanks', label: 'Follow Dr. Bones', cast: [{ base: 'tooth', x: 210, size: 480, act: 'dances' }, { base: 'liver', x: 870, size: 480, act: 'dances' }, { base: 'doctor', x: 540, size: 860, act: 'dances' }] }],
    audio: [['whoosh', 1.9], ['tada', 2.4], ...[...Array(10)].map((_, i) => ['pop', 5.5 + i * 0.2]), ['boing', 10.6], ['riser', 12.2], ['thud', 14.25], ['thud', 14.7], ['thud', 15.15], ['whoosh', 18.4], ['thud', 22.8], ['thud', 28], ['ding', 29.6], ['buzzer', 31.4], ['whoosh', 35.1], ['sparkle', 37.4], ['tada', 39.2]].map(([n, at], i) => ({ id: 'fx' + i, src: `/sfx/${n}.mp3`, name: n, at, dur: 2, len: 2, vol: n === 'pop' ? 0.45 : 0.6 })) } },
  /* sugar:end */
  { slug: 'three-move-morning', name: "Bongo's three-move morning", style: 'coach', tag: 'Fitness', character: 'gorilla', project: { skin: 'poster', palette: 'mint', captions: 'pop', music: 'bounce', scenes: [
    { kind: 'hook', title: 'No gym? No excuse', seconds: 2.2, palette: 'mint' },
    { kind: 'coach', title: 'Squats', value: 6, variant: 'squat', text: 'Sit back like there is a chair behind you.', seconds: 5.4, palette: 'mint' },
    { kind: 'coach', title: 'Star jumps', value: 6, variant: 'jump', text: 'Land softly. Your neighbours will thank you.', seconds: 4.8, palette: 'sky' },
    { kind: 'coach', title: 'Side bends', value: 4, variant: 'side', text: 'Slow and tall. Keep on breathing.', seconds: 4.8, palette: 'butter' },
    { kind: 'outro', title: 'Same time tomorrow', label: 'Save this workout', seconds: 2.6, palette: 'peach' }] } },

  { slug: 'one-umbrella', name: 'One umbrella', style: 'story', tag: 'Story', project: { palette: 'night', captions: 'soft', transition: 'fade', music: 'warm', scenes: [
    { kind: 'paper', image: P('street'), cut: C('umbrella-young'), fx: 'rain', variant: 'walk', size: 860, text: 'She always tilted the umbrella my way.', seconds: 4.6 },
    { kind: 'paper', image: P('bedroom'), cut: C('sewing'), variant: 'still', size: 820, text: 'I never noticed her wet shoulder.', seconds: 4.4 },
    { kind: 'paper', image: P('platform'), cut: C('leaving'), variant: 'wave', size: 820, text: 'Then one day I left for the city.', seconds: 4.4 },
    { kind: 'paper', image: P('street-late'), cut: C('umbrella-old'), fx: 'rain', variant: 'walk', size: 860, text: 'Now I hold it. And I tilt it her way.', seconds: 5.2 }] } },

  { slug: 'ships-in-the-ice', name: 'The ships that vanished in the ice', style: 'history', tag: 'History', project: { palette: 'night', captions: 'one', transition: 'fade', music: 'deep', scenes: [
    { kind: 'paper', image: P('sea'), cut: C('ship'), fx: 'snow', variant: 'sail', size: 900, y: 1400, text: 'In 1845 two ships sailed into the Arctic with 129 men.', seconds: 5 },
    { kind: 'paper', image: P('ice-night'), cut: C('ship-stuck'), fx: 'snow', variant: 'still', size: 900, y: 1440, text: 'A year later the sea froze around them. It never let go.', seconds: 5 },
    { kind: 'paper', image: P('ice-plain'), cut: C('hauling'), fx: 'snow', variant: 'haul', size: 900, y: 1560, text: 'The survivors tried to walk out. None of them made it.', seconds: 5 },
    { kind: 'paper', image: P('sea-bed'), cut: C('wreck'), fx: 'bubbles', variant: 'sink', size: 900, y: 1740, text: 'The first wreck was found in 2014. The second in 2016.', seconds: 5.2 }] } },

  { slug: 'the-bell', name: 'The man who rang the bell', style: 'parable', tag: 'Story', project: { palette: 'night', captions: 'one', transition: 'fade', music: 'deep', scenes: [
    { kind: 'parable', variant: 'bell', text: 'Every night a man rang the bell and shouted wolf.', seconds: 5 },
    { kind: 'parable', variant: 'crowd', text: 'Nobody ever saw a wolf. But everybody ran.', seconds: 4.6 },
    { kind: 'parable', variant: 'wall', text: 'So they built a wall. And they paid him to watch it.', seconds: 5 },
    { kind: 'parable', variant: 'coins', text: 'He bought the biggest house in town.', seconds: 4.4 },
    { kind: 'parable', variant: 'alone', text: 'There was never a wolf. There was only a bell.', seconds: 5 }] } },

  { slug: 'not-every-day', name: "You don't have to fly every day", style: 'gentle', tag: 'Story', project: { palette: 'night', captions: 'soft', transition: 'fade', music: 'warm', scenes: [
    { kind: 'gentle', variant: 'kite', text: "You don't have to fly high every day.", seconds: 5 },
    { kind: 'gentle', variant: 'balloon', text: 'Some days you just drift a little.', seconds: 4.6 },
    { kind: 'gentle', variant: 'boat', text: 'Some days floating is enough.', seconds: 5 }] } },

  { slug: 'toaster-boundaries', name: 'My toaster has boundaries', style: 'chat', tag: 'Funny', character: 'robot', project: { palette: 'butter', captions: 'pop', music: 'curious', scenes: [
    { kind: 'chat', variant: 'phone', title: 'Toaster', lines: 'me: hey can you do 2 slices\nthem: good morning to you too\nme: sorry. good morning\nthem: better\nthem: what setting\nme: 4\nthem: we both know you mean 3\nme: ...how did you get my number', seconds: 11, palette: 'butter' },
    { kind: 'outro', title: 'He was right about the 3', label: 'Follow for more toast', seconds: 2.6, palette: 'sky' }] } },

  { slug: 'gran-discovers-dictation', name: 'Gran discovers voice typing', style: 'chat', tag: 'Funny', character: 'gran', project: { palette: 'lilac', captions: 'pop', music: 'bounce', scenes: [
    { kind: 'chat', title: 'Gran', lines: 'them: hello love full stop\nme: gran are you using voice typing\nthem: yes comma it is marvellous\nme: you can just talk normally\nthem: SEND. no. send. Harold how do I\nthem: who is Harold question mark\nme: grandad??', seconds: 10.5, palette: 'lilac' },
    { kind: 'outro', title: 'Harold is fine', label: 'Tag your gran', seconds: 2.6, palette: 'blush' }] } },

  { slug: 'biggest-planets', name: 'Three biggest planets', style: 'rank', tag: 'Teaching', project: { skin: 'arcade', palette: 'night', captions: 'pop', music: 'curious', scenes: [
    { kind: 'hook', title: 'Top 3 biggest planets', prop: 'rocket', seconds: 2.4, palette: 'lilac' },
    { kind: 'rank', count: '3', title: 'Uranus', prop: 'planet', label: '51,000 km wide', text: 'It spins lying on its side.', seconds: 3.6, palette: 'mint' },
    { kind: 'rank', count: '2', title: 'Saturn', prop: 'planet', label: '116,000 km wide', text: 'Its rings are mostly made of ice.', seconds: 3.6, palette: 'butter' },
    { kind: 'rank', count: '1', title: 'Jupiter', prop: 'planet', label: '140,000 km wide', text: 'Eleven Earths would fit across it.', seconds: 3.8, palette: 'peach' }] } },

  { slug: 'hottest-planet', name: 'Which planet is hottest?', style: 'quiz', tag: 'Quiz', character: 'skeleton', project: { skin: 'notebook', palette: 'sky', captions: 'pop', music: 'curious', scenes: [
    { kind: 'quiz', title: 'Which planet is the hottest?', lines: 'Mercury\nVenus\nMars', value: 2, text: 'Thick clouds trap the heat.', seconds: 8, palette: 'sky' },
    { kind: 'quiz', title: 'How many hearts has an octopus?', lines: 'One\nTwo\nThree', value: 3, text: 'Two for the gills, one for the body.', seconds: 8, palette: 'blush' },
    { kind: 'outro', title: 'Got both right?', label: 'Comment your score', seconds: 2.6, palette: 'mint' }] } },

  { slug: 'body-in-numbers', name: 'Your body in numbers', style: 'numbers', tag: 'Teaching', project: { palette: 'blush', captions: 'pop', music: 'bounce', scenes: [
    { kind: 'stat', value: 100000, title: 'heartbeats a day', prop: 'heart', text: 'And you never have to think about it.', seconds: 4, palette: 'blush' },
    { kind: 'stat', value: 206, title: 'bones in an adult', prop: 'bone', text: 'Babies are born with even more.', seconds: 4, palette: 'lilac' },
    { kind: 'stat', value: 60, unit: '%', title: 'of you is water', prop: 'water', text: 'So go and drink a glass of it.', seconds: 4, palette: 'sky' }] } },

  { slug: 'five-dollar-coffee', name: 'The five-dollar coffee', style: 'numbers', tag: 'Money', character: 'skeleton', project: { skin: 'notebook', palette: 'butter', captions: 'pop', music: 'curious', scenes: [
    { kind: 'hook', title: 'Your coffee has a secret', seconds: 2.4, palette: 'butter' },
    { kind: 'stat', value: 5, label2: '$', title: 'every morning', prop: 'coffee', text: 'It feels like nothing at all.', seconds: 3.4, palette: 'peach' },
    { kind: 'stat', value: 1825, label2: '$', title: 'every year', prop: 'coin', text: 'That is five dollars times 365 days.', seconds: 4, palette: 'mint' },
    { kind: 'compare', title: 'Same money', label: 'Coffees', value: '365', prop: 'coffee', label2: 'Big holiday', value2: '1', prop2: 'sun', palette: 'peach', palette2: 'sky', text: 'Not judging. Just counting.', seconds: 4 }] } },

  { slug: 'octopus-vs-you', name: 'Octopus vs you', style: 'versus', tag: 'Funny', project: { skin: 'comic', palette: 'sky', captions: 'pop', music: 'bounce', scenes: [
    { kind: 'compare', title: 'Hearts', label: 'Octopus', value: '3', prop: 'octopus', label2: 'You', value2: '1', prop2: 'heart', palette: 'sky', palette2: 'butter', text: 'Already losing. Great start.', seconds: 3.8 },
    { kind: 'compare', title: 'Arms', label: 'Octopus', value: '8', prop: 'octopus', label2: 'You', value2: '2', prop2: 'dumbbell', palette: 'lilac', palette2: 'mint', text: 'It is not even close.', seconds: 3.6 },
    { kind: 'compare', title: 'Bones', label: 'Octopus', value: '0', prop: 'octopus', label2: 'You', value2: '206', prop2: 'bone', palette: 'peach', palette2: 'sky', text: 'Finally. A win for the skeleton.', seconds: 3.8 }] } },

  { slug: 'start-before-ready', name: 'Start before you are ready', style: 'type', tag: 'Motivation', project: { skin: 'poster', palette: 'peach', captions: 'pop', music: 'deep', scenes: [
    { kind: 'type', title: 'Nobody *feels* ready', seconds: 2.6, palette: 'grape' },
    { kind: 'type', title: 'They just start *badly*', seconds: 2.8, palette: 'peach', prop: 'bolt' },
    { kind: 'type', title: 'and get *better* in public', seconds: 3, palette: 'night' },
    { kind: 'type', title: 'Post *it.*', seconds: 2.4, palette: 'mint', prop: 'rocket' }] } },

  { slug: 'spring-comes-back', name: 'Spring always comes back', style: 'gentle', tag: 'Story', project: { palette: 'night', captions: 'soft', transition: 'fade', music: 'warm', scenes: [
    { kind: 'gentle', variant: 'tree', text: 'The tree was not dead. It was resting.', seconds: 5 },
    { kind: 'gentle', variant: 'balloon', text: 'You are allowed a winter too.', seconds: 4.6 }] } }
];

/* Films drawn for this gallery and stories with recorded voices come from lib/films/ready.json (made by scripts/films.mjs). */
export { PLAIN };
export const EXAMPLES = [...Object.values(ready), ...PLAIN.filter((e) => !ready[e.slug])];
