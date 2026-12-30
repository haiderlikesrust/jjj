import { stage, still, info, placeId } from './scene.js'; import { figure } from './figure.js'; import { PEOPLE, PLACE, THINGS, WEAR } from './library.mjs';
window.Jelly3D = { stage, still, info, placeId, people: Object.keys(PEOPLE), places: Object.keys(PLACE), things: Object.keys(THINGS), wear: Object.keys(WEAR), PEOPLE, debug: figure };
