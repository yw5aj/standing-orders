// m6 Still Light. No fighting. You walk through the city that lives on her light and ask old captains to help you put it out.
import { MAPS } from './maps.js';
import { book, at, near, anyNear, go, dead, flag, done, not, P, sec, truce, STILL, timer, longDay } from './kit.js';
const { triggers, say, T, talk, nag, after, cards } = book('m6');
const you = (x, y, r) => near('you', x, y, r), any = (...a) => ({ any: a.map(done) });
const CAPTAINS = any('ada', 'tom', 'nadia', 'luo');

talk('start', { at: 20 }, [[0.1, truce(0), truce(1), say('city', 'morning')], [3, 'city', 'reply'], [3.5, '', 'tWalk', { vars: { point: 'squad:you' } }], [8, 'tom', 'order']]);
T('street', you(22, 21, 6), [say('kid', 'dark')]);
T('street2', { all: [done('start'), any('ada', 'tom'), you(34, 23, 14)] }, [say('city', 'shop')]);
talk('ada', you(21, 12.5, 3), [[0.5, 'ada', 'ada1'], [4, 'ada', 'ada2'], [3.5, { give: ['gun', 0] }, say('ada', 'ada3')]]);
talk('tom', you(21, 35.5, 3), [[0.5, 'tom', 'tom1'], [4, 'tom', 'tom2'], [3.5, { give: ['dock', 0] }, say('tom', 'tom3')]]);
talk('luo', you(48, 36.5, 3), [[0.5, 'luo', 'luo1'], [4, 'luo', 'luo2'], [3.5, 'luo', 'luo3']]);
talk('nadia', you(51, 14.5, 3), [[0.5, 'nadia', 'nadia1'], [4, 'nadia', 'nadia2'], [3.5, { give: ['relief', 0] }, say('nadia', 'nadia3')]]);
T('came', { any: [['ada', 'tom'], ['ada', 'nadia'], ['tom', 'nadia']].map((q) => ({ all: q.map(done) })) }, [{ goal: 'captain' }]);
// Harrow is in the wheat. Who hears it first is up to the player, and Harrow notices.
T('field', you(34, 23, 4), [say('harrow', 'h1')]);
T('told', { all: [{ flag: '_field' }, not(CAPTAINS)] }, [flag('told')]);
talk('harrow', done('field'), [[4, 'harrow', 'h2'], [4.5, 'harrow', 'h3'], [4, 'harrow', 'h4'], [4, (q) => (q.flags.told ? say('harrow', 'told') : say('harrow', 'hid'))], [3.5, { goal: 'harrow' }, say('harrow', 'clock'), timer('port', 150, 'story.m6.timer')]]);
after('minute', done('harrow'), 90, [say('harrow', 'minute')]);
after('shut', done('harrow'), 150, []);
T('late', { all: [{ any: [done('shut'), longDay(25)] }, not(done('mouth'))] }, [{ win: 1, reason: 'shut' }]);
nag('nagField', { all: [any('ada', 'tom', 'nadia'), not(done('field')), { at: sec(150) }] }, 40, 'tom', 'goField');
after('lead', done('harrow'), 6, [say('', 'tLead', { vars: { point: 'pt' }, ...P(57, 21) })]);
T('empty', { all: [done('harrow'), not(done('came')), you(60, 21, 5)] }, [say('harrow', 'nobody')]);
T('mouth', { all: [done('harrow'), done('came'), you(58, 21, 5), ...[['ada', 'gun'], ['tom', 'dock'], ['nadia', 'relief']].map(([who, ship]) => ({ any: [not(done(who)), near(ship, 57, 21, 9)] }))] }, [
  { spawn: [at(1, 'hulk', 64, 12, { level: 3, stance: 'hold' }), at(1, 'thrower', 66, 16, { level: 3, stance: 'hold' }), at(1, 'thrower', 66, 26, { level: 3, stance: 'hold' }), at(1, 'hulk', 64, 30, { level: 3, stance: 'hold' })] }, { goal: 'out' }]);
talk('end', done('mouth'), [[1, '', 'line2'], [4, 'harrow', 'pass'], [4, 'harrow', 'fire'], [4.5, { win: 0, reason: 'out' }]]);

export default {
  id: 'm6', map: MAPS.city, teach: true, peace: true, hud: ['flag'], six: 'grey',
  players: [{ faction: 'wane', controller: 'human', team: 0 }, { faction: 'wane', controller: 'bot', team: 1, passive: true }],
  options: { link: false, tech: false, strike: false, endgame: false, units5: false },
  start: { tide: STILL, players: [{ money: 0 }, { money: 0 }], flag: 'you', squads: [at(0, 'hulk', 10, 23, { level: 1, n: 1, tag: 'you' }), ...[['thrower', 24, 13, 2, 'gun'], ['furnace', 24, 35, 1, 'dock'], ['hulk', 44, 36, 3, 'luoShip'], ['hulk', 48, 16, 2, 'relief']].map(([u, x, y, level, tag]) => at(1, u, x, y, { level, stance: 'hold', tag }))] },
  goals: [{ id: 'captain', key: 'story.m6.gCaptain' }, { id: 'harrow', key: 'story.m6.gHarrow' }, { id: 'out', key: 'story.m6.gOut' }],
  triggers, open: cards('open', [['city'], ['wheat'], ['disc']]), close: cards('close', [['fleet'], ['wheat'], ['river']]),
};
