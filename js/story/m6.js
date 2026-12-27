// m6 Still Light. No fighting. You walk through the city that lives on her light and ask old captains to help you put it out.
import { MAPS } from './maps.js';
import { book, at, near, anyNear, go, dead, flag, done, not, P, sec, truce, STILL, timer, longDay, show } from './kit.js';
const { triggers, say, T, talk, nag, after, cards } = book('m6');
const you = (x, y, r) => near('you', x, y, r), any = (...a) => ({ any: a.map(done) });
const CAPTAINS = any('ada', 'tom', 'nadia', 'luo');

const talking = { any: ['ada', 'tom', 'luo', 'nadia', 'harrow', 'intro'].map((t) => ({ all: [done(t + '~'), not(done(t + '.'))] })) };
talk('start', { at: 20 }, [[0.1, truce(0), truce(1), show(36, 22, 45, 3000), say('city', 'morning')], [3, 'city', 'reply'], [3.5, '', 'tWalk', { vars: { point: 'squad:you' } }]]);
T('street', you(22, 21, 6), [say('kid', 'dark')]);
T('street2', { all: [done('start'), any('ada', 'tom'), done('intro'), not(talking), you(34, 23, 14)] }, [say('city', 'shop')]);
talk('ada', { all: [you(23, 13, 6), not(talking)] }, [[0.5, 'ada', 'ada1'], [4, 'ada', 'ada2'], [3.5, { give: ['gun', 0] }, say('ada', 'ada3')]]);
talk('tom', { all: [you(23, 35, 6), not(talking)] }, [[0.5, 'tom', 'tom1'], [4, 'tom', 'tom2'], [3.5, { give: ['dock', 0] }, say('tom', 'tom3')]]);
talk('luo', { all: [you(45, 36, 6), not(talking)] }, [[0.5, 'luo', 'luo1'], [4, 'luo', 'luo2'], [3.5, 'luo', 'luo3']]);
talk('nadia', { all: [you(49, 16, 6), not(talking)] }, [[0.5, 'nadia', 'nadia1'], [4, 'nadia', 'nadia2'], [3.5, { give: ['relief', 0] }, say('nadia', 'nadia3')]]);
// whoever wanders for 25 seconds without meeting anybody is told where to go next
talk('intro', { all: [done('start'), not(talking), not({ flag: '_field' }), { any: [CAPTAINS, { at: sec(22) }] }] }, [[0.3, 'tom', 'who'], [4, 'tom', 'order']]);
const lost = (name, cond, who, key, x, y) => nag(name, { all: [done('start'), cond, not(talking)] }, 25, who, key, { vars: { point: 'pt' }, ...P(x, y) });
lost('lost1', not(any('ada~')), 'tom', 'whereAda', 24, 13);
lost('lost2', { all: [done('ada'), not(any('tom~', 'nadia~'))] }, 'ada', 'whereTom', 24, 35);
lost('lost3', { all: [any('tom', 'nadia'), done('ada'), not({ flag: '_field' })] }, '', 'whereHarrow', 34, 23);
T('came', { any: [['ada', 'tom'], ['ada', 'nadia'], ['tom', 'nadia']].map((q) => ({ all: q.map(done) })) }, [{ goal: 'captain' }]);
// Harrow is in the wheat. Who hears it first is up to the player, and Harrow notices.
T('field', { all: [you(34, 23, 5), not(talking)] }, [say('harrow', 'h1')]);
T('told', { all: [{ flag: '_field' }, not(CAPTAINS)] }, [flag('told')]);
talk('harrow', done('field'), [[4, 'harrow', 'h2'], [4.5, 'harrow', 'h3'], [4, 'harrow', 'never'], [4, 'harrow', 'h4'], [4, (q) => (q.flags.told ? say('harrow', 'told') : say('harrow', 'hid'))], [3.5, { goal: 'harrow' }, (q) => (q.flags._came ? say('harrow', 'clock1') : [say('harrow', 'clock'), flag('long')])]]);
T('port1', { all: [done('harrow'), not({ flag: 'long' })] }, [timer('port', 90, 'story.m6.timer')]);
T('port2', { all: [done('harrow'), { flag: 'long' }] }, [timer('port', 150, 'story.m6.timer')]);
// an old captain cannot say it for you
nag('notYou', { all: [done('start'), not(done('field')), not(talking), anyNear(0, 34, 23, 5), not(you(34, 23, 5))] }, 3, '', 'tSelf', { vars: { point: 'squad:you' } });
after('minute', { all: [done('harrow'), { flag: 'long' }] }, 90, [say('harrow', 'minute')]);
T('shut', { timer: 'port' }, []);
T('late', { all: [{ any: [done('shut'), longDay(25)] }, not(done('mouth'))] }, [{ win: 1, reason: 'shut' }]);
T('lead', { all: [{ since: ['harrow~', 1] }, done('harrow'), not(talking), { any: [done('came'), { since: ['harrow~', sec(40)] }] }] }, [say('', 'tLead', { vars: { point: 'pt' }, ...P(57, 21) })]);
T('empty', { all: [done('harrow'), not(done('came')), you(60, 21, 5)] }, [say('harrow', 'nobody')]);
T('atMouth', { all: [done('harrow'), done('came'), you(58, 21, 5)] }, []);
T('mouth', { all: [done('harrow'), done('came'), you(58, 21, 5), ...[['ada', 'gun'], ['tom', 'dock'], ['nadia', 'relief']].map(([who, ship]) => ({ any: [not(done(who)), near(ship, 57, 21, 9)] }))] }, [{ timerOff: 'port' },
  { spawn: [at(1, 'hulk', 63, 13, { level: 3, stance: 'hold' }), at(1, 'thrower', 66, 16, { level: 3, stance: 'hold' }), at(1, 'thrower', 66, 26, { level: 3, stance: 'hold' }), at(1, 'hulk', 64, 30, { level: 3, stance: 'hold' })] }], { or: [['atMouth', 10]] });
// and then you sail between them yourself
talk('pass', done('mouth'), [[1, '', 'line2'], [4, 'harrow', 'pass', { ...P(68, 21) }]]);
T('through', { all: [done('pass'), { any: [you(68, 21, 2.5), { since: ['mouth', sec(90)] }] }] }, [{ goal: 'out' }]);
talk('end', done('through'), [[0.5, 'harrow', 'fire'], [4.5, { win: 0, reason: 'out' }]]);

export default {
  id: 'm6', map: MAPS.city, teach: true, peace: true, hud: [], hide: ['res', 'time', 'retreat'], six: 'grey',
  players: [{ faction: 'wane', controller: 'human', team: 0 }, { faction: 'wane', controller: 'bot', team: 1, passive: true }],
  options: { link: false, tech: false, strike: false, endgame: false, units5: false },
  start: { tide: STILL, players: [{ money: 0 }, { money: 0 }], flag: 'you', squads: [at(0, 'hulk', 10, 23, { tag: 'you' }), ...[['thrower', 24, 13, 2, 'gun'], ['furnace', 24, 35, 1, 'dock'], ['hulk', 44, 36, 3, 'luoShip'], ['hulk', 48, 16, 2, 'relief']].map(([u, x, y, level, tag]) => at(1, u, x, y, { level, stance: 'hold', tag }))] },
  goals: [{ id: 'captain', key: 'story.m6.gCaptain', at: [{ ...P(24, 13), off: '_ada' }, { ...P(24, 35), off: '_tom' }, { ...P(48, 16), off: '_nadia' }, { ...P(44, 36), off: '_luo' }] }, { id: 'harrow', key: 'story.m6.gHarrow', at: P(34, 23) }, { id: 'out', key: 'story.m6.gOut', at: [{ ...P(58, 21), off: '_mouth' }, P(68, 21)], from: '_harrow' }],
  names: { you: 'you', gun: 'ada', dock: 'tom', luoShip: 'luo', relief: 'nadia' }, foe: 'harrow',
  triggers, open: cards('open', [['city'], ['wheat'], ['disc']]), close: cards('close', [['fleet'], ['wheat'], ['river']]),
};
