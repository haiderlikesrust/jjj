// The words of the newer 3D films, and their voices. node --env-file=.env.local scripts/film3d/scripts.mjs [name ...]   (run from the project folder)
// Lines that did not change are not recorded again.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'; import { addVoices } from '../../lib/speech.mjs';
/* scene(seconds, narrator's words, ...[who, words, second]) */
const scene = (seconds, text, ...says) => { const names = [...new Set(says.map((s) => s[0]))]; return { kind: 'stage', seconds, text, cast: names.map((name) => ({ name, act: 'stands' })), says: says.map(([who, t, at], i) => ({ by: names.indexOf(who), text: t, at, until: says[i + 1]?.[2] ?? seconds })) }; };
export const FILMS = {
  'egg-hot-tub': { cast: { sunny: ['Pippa', 'excited naive young woman, bubbly, high energy'], benny: ['Freddie', 'eager gossip, fast, always impressed'], gary: ['Theodore', 'tiny sweet innocent voice, delighted'], 'old egg': ['Harold', 'ancient gloomy old man, slow, ominous'], gareth: ['Malcolm', 'extremely deep, smooth, tough and proud'] }, scenes: [
    scene(4, '', ['sunny', 'Gary got picked! Where is he going?', 0.5], ['benny', 'The hot tub! Lucky Gary!', 2.4]),
    scene(4, '', ['gary', 'Ooh, bubbles! It is a little bit warm.', 0.6]),
    scene(5.4, '', ['old egg', 'Nobody comes back from the hot tub.', 0.4], ['benny', 'Because it is so nice?', 2.8], ['old egg', 'No.', 4.5]),
    scene(5, '', ['sunny', 'Gary! You came back!', 0.7], ['gareth', 'Gary was soft. I am Gareth.', 2.4]),
    scene(3.6, '', ['sunny', 'My turn! Pick me! Pick me!', 0.2], ['benny', 'Ooh, she got the tanning bed!', 2.2]),
    scene(3.2, '', ['sunny', 'Totally worth it.', 1.2])] },
  'knuckle-crack': { cast: { narrator: ['Olivia', 'warm, quick, amused science narrator'], gran: ['Loretta', 'bossy loving grandmother, scandalised'], doctor: ['Edward', 'proud stubborn old doctor, triumphant'] }, scenes: [
    scene(3.4, '', ['gran', 'Stop cracking your knuckles! You will ruin your hands!', 0.8]),
    scene(4.6, 'Will you? Let us look inside. A knuckle is two bones sliding on slippery fluid.'),
    scene(4.4, 'Pull them apart, and a bubble of gas pops into the gap.'),
    scene(2.6, 'That is the crack. Not your bones.'),
    scene(5.4, 'One doctor cracked only his left hand for sixty years, just to prove his mother wrong.'),
    scene(5.6, 'Both hands were fine. He won an Ig Nobel Prize for it.', ['doctor', 'Sorry, Mum!', 4]),
    scene(3.2, '', ['gran', 'Ooh. That is actually lovely.', 1.1])] },
  'how-deep': { cast: { narrator: ['Dennis', 'dry, curious documentary narrator, quick and a little ominous'], pilot: ['Chip', 'overconfident cheerful submarine pilot, cartoonish'] }, scenes: [
    scene(2.8, '', ['pilot', 'How deep can it be?', 0.4]),
    scene(3.4, 'At forty metres, holiday divers have to turn back.'),
    scene(3.6, 'At two hundred, the sunlight starts to run out.'),
    scene(4.4, 'At one thousand, it is completely black.', ['pilot', 'Ooh, a little lamp!', 2.8]),
    scene(2.6, '', ['pilot', 'Not a lamp! Not a lamp!', 0.5]),
    scene(3.6, 'At three thousand eight hundred lies the Titanic.'),
    scene(5.6, 'The bottom is almost eleven thousand. Mount Everest would fit in here and still be underwater.'),
    scene(5, 'And something of ours got here first.', ['pilot', 'Is that a plastic bag?', 2.8])] },
  'moon-golf': { cast: { narrator: ['Clive', 'charming storyteller, dry humour, quick'], astronaut: ['Blake', 'cocky cheerful astronaut talking over a radio'], 'mission control': ['Eleanor', 'deadpan mission control woman, unimpressed, radio'], alien: ['Snik', 'tiny polite alien, slightly annoyed'] }, scenes: [
    scene(4.6, 'In 1971, an astronaut flew to the Moon with something strange in a sock.'),
    scene(2.6, 'It was a golf club.', ['astronaut', 'Watch this!', 1.6]),
    scene(5.4, 'His suit was so stiff, he had to swing with one hand.', ['mission control', 'You hit more Moon than ball.', 3.6]),
    scene(4.4, '', ['astronaut', 'There it goes! Miles and miles and miles!', 1.3]),
    scene(5.2, 'Fifty years later, somebody measured it on the old photos. Forty yards.'),
    scene(2.8, 'Low gravity. Very high confidence.'),
    scene(3.4, '', ['alien', 'Excuse me. Is this yours?', 0.9])] },
};
if (process.argv[1]?.endsWith('scripts.mjs')) for (const [name, f] of Object.entries(FILMS)) {
  if (process.argv.length > 2 && !process.argv.includes(name)) continue; const out = `scripts/film3d/${name}.json`, old = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null;
  const { project, recorded } = await addVoices({ voices: { on: true, vol: 1, cast: Object.fromEntries(Object.entries(f.cast).map(([w, [voice, how]]) => [w, { voice, how }])) }, scenes: f.scenes }, { old, dir: `scripts/film3d/v-${name}`, url: `v-${name}` });
  writeFileSync(out, JSON.stringify(project)); let at = 0; console.log(`\n${name}: recorded ${recorded}`); for (const s of project.scenes) { console.log(at.toFixed(2), `(${s.seconds})`, s.voice.map((v) => `${v.who}@${(at + v.at).toFixed(2)}+${v.dur} "${v.text}"`).join(' | ')); at += s.seconds; } console.log('total', at.toFixed(1));
}
