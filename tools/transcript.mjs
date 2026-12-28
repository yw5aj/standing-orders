// The whole campaign as a reader sees it: every card, line and letter in order. node tools/transcript.mjs [file]
import {play,PLANS,text} from '../tests/story_play.mjs'; import {missions,outside} from '../js/story/index.js'; import zh from '../js/story/text.zh.js'; import fs from 'fs';
const L=[];const T=(k,v={})=>String(typeof k==='string'?(text(k)??k):JSON.stringify(k)).replace(/\{(\w+)\}/g,(m,n)=>n in v?((typeof v[n]==='string'&&text(v[n]))||v[n]):m);
const nm=w=>w?(text('story.names.'+w)||text('story.who.'+w)||w):'';let F={};
const card=c=>{if(c.if&&!F[c.if])return;if(c.ifNot&&F[c.ifNot])return;const opt=c.ask&&c.ask.options.filter(o=>!(o.ifNot&&F[o.ifNot]));if(opt)F[opt[0].id]=1;
 if(c.kind==='report')L.push(`【卡片】第 ${c.day} 天。单程 ${c.oneWay}。一切正常。——丁未`);
 else if(c.kind==='row')L.push('【账页，手写】整页只剩一格：'+T(c.text)+'　〔铅笔圈着〕');
 else if(c.kind==='ledger')L.push('【账页，手写】'+zh.story.ledger.head.map((h,i)=>h+' '+zh.story.ledger[c.page][i]).join('　')+'　页脚：'+zh.story.ledger.foot[c.page]+(c.edge?'　夹着一张小条：'+zh.story.ledger.edge.replace(/\n/g,' / '):'')+(c.sign?'　〔屏幕要你长按签字：已阅〕':'　〔你签过的那道铅笔线还在〕'));
 else L.push(`【${c.kind==='letter'?'来信':c.kind==='table'?'表':'卡片'}】`+T(c.text,c.vars||{}).replace(/\n/g,' / ')+(opt?'　'+opt.map(o=>'【'+T(o.key)+'】').join('')+'　〔选了第一个〕':''))};
missions.forEach((m,i)=>{L.push(`\n======== ${T('story.'+m.id+'.title')} ========`);(m.open||[]).forEach(card);const r=play(m,PLANS[m.id](),{flags:F});L.push(`〔战斗开始。屏幕右上角的两个数：单程 / 还来得及问答〕`);
 for(const [s,w,k,v] of r.said)L.push(`(${Math.round(s)}秒) ${/letter|left12|bright(?!er)/.test(k)&&w==='luo'?'【来信】骆英：':w?nm(w)+'：':'提示：'}${T(k,v)}`);for(const k of [...(m.keepFlags||[]),'signed','rest_free','ship','cradle','telegram','order','o_fling','tg_lamp','tg_sum','tg_leave'])if(r.g.mission.flags[k])F[k]=r.g.mission.flags[k];F.signed=1;if(r.winner!==0)console.error('NOT WON: '+m.id);L.push(r.winner===0?'〔这一关打赢了〕':`〔结束 ${r.winner}〕`);(m.close||[]).forEach(card)});
L.push('\n======== 〔画面忽然全黑，声音没了，两秒〕 ========');
for(const o of outside){if(o.if&&!F[o.if])continue;if(o.ifNot&&F[o.ifNot])continue;if(o.log)L.push(T(o.log,o.vars||{}));if(o.wave)L.push('〔一条几乎不动的波形〕');if(o.record)L.push('〔战绩表：前八关各有一行天数和胜负。第九行：'+T(o.last.title)+'　'+T(o.last.day)+'　'+T(o.last.result)+'。点一下它，翻出第三关那页账，和你签的铅笔线〕');if(o.choice)L.push('〔最后一个选择〕'+T(o.key)+'　'+o.options.map(q=>'【'+T(q.key)+'】→ '+T(q.then)).join('　'));if(o.end)L.push(T(o.end))}
fs.writeFileSync(process.argv[2] || '/tmp/transcript.md',L.join('\n'));console.log(L.length,JSON.stringify(F));
