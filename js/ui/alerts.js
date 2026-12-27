// One alert at a time. A more urgent one replaces it; repeats of the same thing stay quiet.
import { t } from './i18n.js';
const HOLD = 4500;
export class Alerts {
  constructor(session, squadNo) { this.s = session; this.no = squadNo; this.cur = null; this.quiet = new Map(); this.onChange = null; }
  push(a, now = performance.now()) {
    if (this.hold && this.hold()) { if (!this.wait || a.sev >= this.wait.a.sev) this.wait = { a, at: now }; return; }
    const k = a.key + ':' + (a.tag ?? '');
    if ((this.quiet.get(k) || 0) > now) return;
    if (this.cur && this.cur.until > now && this.cur.sev > a.sev) return;
    this.quiet.set(k, now + (a.gap ?? 7000));
    this.cur = { ...a, until: now + (a.hold ?? HOLD) }; this.onChange && this.onChange(this.cur);
  }
  clear() { this.cur = null; this.onChange && this.onChange(null); }
  frame(now) { if (this.wait && !(this.hold && this.hold())) { const w = this.wait; this.wait = null; if (now - w.at < (w.a.sev >= 4 ? 7000 : 3000)) this.push(w.a, now); } if (this.cur && this.cur.until < now) this.clear(); }
  feed(view) {
    const me = this.s.me, A = (key, sev, e, vars, o) => this.push({ key, sev, text: t('alert.' + key, vars).trim(), x: e && e.x, y: e && e.y, tag: e && (e.squad ?? e.id), ...o });
    for (const e of view.events || []) {
      const who = e.owner ?? e.p, mine = who === undefined || who === me, n = e.squad !== undefined ? this.name ? this.name(e.squad) : this.no(e.squad) : '', now = e.squad !== undefined && view.squads.find(q => q.id === e.squad);
      if (this.s.renamed && ['minersAttacked', 'minersKilled', 'claimed', 'wellLost', 'wellBack', 'structHit', 'structLost'].includes(e.type)) continue; // there they are towers, and nobody trades
      switch (e.type) {
        case 'claimWaits': if (mine) A('claimWaits', 3, e, { n, w: t('reason.' + e.reason) }); break;
        case 'minersAttacked': if (mine) A('minersAttacked', 4, e, null, { bad: true }); break;
        case 'minersKilled': mine ? A('minersKilled', 5, e, null, { bad: true }) : A(e.stolen === 0 ? 'killedMiners0' : 'killedMiners', 3, e); break;
        case 'squadLost': if (mine && !(now && !now.linked)) A('squadLost', 5, e, { n }, { bad: true }); break;
        case 'linkLost': if (mine) A('linkLost', 2, e, { n }); break;
        case 'linkBack': if (mine) { const s = Math.round((e.lostTicks ?? e.ticks ?? 0) / 20), q = now; if (s >= 5 && q) A('linkBack', 2, e, { n, a: q.n, b: q.max, h: Math.round(q.hp / Math.max(1, q.hpMax) * 100) }); } break;
        case 'rout': if (mine) A('rout', 4, e, { n }, { bad: true, why: e.reason }); break;
        case 'shaken': case 'wavering': if (mine) A('shaken', 4, e, { n }, { bad: true, why: e.reason, steady: e.squad }); break;
        case 'strikeWarning': if ((e.p ?? e.owner) !== me) A('strikeWarning', 6, e, null, { bad: true, hold: 3500, gap: 1000 }); break;
        case 'tideTurn': A((e.phase || view.tide.phase) === 'flood' ? 'flood' : 'ebb', 1, null); break;
        case 'claimed': if (mine) A('claimed', 1, e); break;
        case 'wellLost': if (mine) A('wellLost', 4, e, null, { bad: true }); break;
        case 'techDone': if (mine) A('techDone', 2, e); break;
        case 'seenTech': A('seenTech', 2, e); break;
        case 'gate': if (who >= 0) A((e.kind === 'centre' ? 'centre' : 'gate') + (mine ? 'Mine' : ''), mine ? 2 : 3, e, null, { bad: !mine }); break;
        case 'coreHit': if (mine) A('coreHit', 5, e, null, { bad: true }); break;
        case 'courierLost': if (mine) A('courierLost', 3, e, { n }); break;
        case 'relayLost': if (mine) A('relayLost', 4, e, null, { bad: true }); break;
        case 'structLost': if (mine && e.how !== 'burned') A({ well: 'wellLost', relay: 'relayLost', tech: 'techLost' }[e.kind] || 'wellLost', 4, e, null, { bad: true }); break;
        case 'structHit': if (mine && e.kind !== 'core') A('structHit', 3, e, { x: t('struct.' + e.kind) }, { bad: true }); break;
        case 'lineCut': if (mine && e.how !== 'self') A('lineCut', 4, e, null, { bad: true }); break;
        case 'slingCut': if (mine) A('slingCut', 4, e, { n }, { bad: true }); break;
        case 'trained': A('trained', 1, e, { n: n || '' }); break;
        case 'wellBack': A('wellBack', 1, e); break;
        case 'flagLost': A('flagLost', 6, e, null, { bad: true, hold: 6000 }); break;
        case 'scoutLost': if (mine) A('scoutLost', 1, e); break;
        case 'queueRun': A('queueRun', 1, null, { x: t('queue.' + e.what) }); break;
      }
    }
    const E = (this.s.data.END) || { notice: 8400, start: 9600 };
    if (!this.s.cfg.mission) { if (view.tick === E.notice) { A('endSoon', 5, null, null, { hold: 9000 }); this.explain && this.explain(t('tip.gates')); } if (view.tick === E.start) A('endNow', 5, null, null, { hold: 6000 }); }
  }
}
