#!/usr/bin/env python3
"""Mixed range session (js/range-mix.js) and practice mode's matching of files sorted by club (js/practice-mode.js).

Run from the repo root: python3 -I tests/test_range_mix.py   (needs node). Synthetic data only.
"""
import os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app/js')
T = r"""
const fs=require('fs'),A=require('assert'),D=process.argv[1]+'/';
(0,eval)(fs.readFileSync(D+'course-game.js','utf8'));(0,eval)(fs.readFileSync(D+'range-mix.js','utf8'));const M=globalThis.__ccMixCalc;
const c=(id,carry,roll=10)=>({id,name:id,carry,total:carry+roll});
const B=[c('Driver',215,20),c('3Wood',195,15),c('4Hybrid',180),c('5Iron',165),c('6Iron',155),c('7Iron',145),c('8Iron',133),c('9Iron',121),c('PitchingWedge',108,5),c('54Wedge',85,3),c('60Wedge',68,2)];
const W=[...B.slice(8),{id:'60Wedge',name:'60 half',carry:45},{id:'54Wedge',name:'54 3q',carry:72}];
const H=[[1,4,372],[2,4,401],[3,3,160],[4,5,510],[5,4,345],[6,4,330],[7,3,140],[8,4,420],[9,5,480]].map(([n,par,y])=>({n,par,y}));
for(let seed=1;seed<=300;seed++)for(const n of[5,8,10]){const S=M.build(B,W,H,n,seed),b=S.flatMap(s=>s.b);
  A.equal(S.length,n);A.equal(b.length,n*3);
  for(let i=1;i<b.length;i++)A.notEqual(b[i].club,b[i-1].club,'same club twice, seed '+seed+' ball '+i);
  for(const s of S){A.ok(s.par>3);A.equal(s.b[0].k,'tee');A.equal(s.b[2].k,'wedge');A.ok(s.b[2].y>=40&&s.b[2].y<=100);for(const x of s.b)A.ok(x.y>0&&x.lo<=x.y&&(x.hi==null||x.hi>=x.y))}}
A.deepEqual(M.build(B,W,H,5,7),M.build(B,W,H,5,7));
A.deepEqual(M.build(B,[],H,5,1),[]);A.deepEqual(M.build(B,W,H.filter(h=>h.par===3),5,1),[]);
// one ball
const b={lo:135,hi:155,side:12};A.deepEqual([[145,0],[130,0],[160,0],[145,-13],[145,13],[145,null]].map(x=>M.rate(b,...x)),['ok','S','G','L','R','ok']);
A.equal(M.rate({lo:180,hi:null,side:15},260,3),'ok');
// TrackMan file sorted by club, with warm-up balls in front of each club: same result as the file in hit order
const S=M.build(B,W,H,8,3),balls=S.flatMap(s=>s.b),hit=balls.map((x,i)=>[x.club,i%4===1?x.lo-9:x.y,x.y+5,0,0]);
const want=balls.map((x,i)=>i%4===1?'S':'ok'),res=r=>r.sets.flatMap(s=>s.b.map(x=>x.r));
A.deepEqual(res(M.fromTM(S,hit)),want);
const warm=['7Iron','54Wedge','Driver'].map(k=>[k,10,10,0,0]),sorted=[...warm,...hit].map((r,i)=>[r,i]).sort((p,q)=>p[0][0]<q[0][0]?-1:p[0][0]>q[0][0]?1:p[1]-q[1]).map(x=>x[0]);
const F=M.fromTM(S,sorted);A.deepEqual(res(F),want);A.equal(F.found,24);
A.ok(S.every(s=>s.b.every(x=>x.r===undefined)),'planned sets are not changed');
const t=M.total({src:'tm',sets:F.sets});A.equal(t.v,18);A.equal(t.of,24);
const one=M.fromTM(S,hit.map(r=>['7Iron',...r.slice(1)]));A.ok(one.found/one.of<M.NEED);
// taps: skipped sets don't count
const tap=M.total({src:'tap',sets:S.map((s,i)=>({...s,v:i?2:null}))});A.equal(tap.v,14);A.equal(tap.of,21);
// practice mode: planned ladder order 8i, 7i, 5i; the file has them as 5i, 7i, 8i with two warm-up 7 irons
const src=fs.readFileSync(D+'practice-mode.js','utf8'),i=src.indexOf('const byClub='),j=src.indexOf('function sessList()');A.ok(i>0&&j>i);
const match=new Function(src.slice(i,j)+';return match')();const run=(k,n)=>Array.from({length:n},()=>[k]),BL=[['8Iron',5],['7Iron',5],['5Iron',5]].map(([club,n])=>({club,n}));
let m=match(BL,[...run('5Iron',5),...run('7Iron',7),...run('8Iron',5)]);A.deepEqual(m.got.map(g=>g[0]),[12,7,0]);A.deepEqual(m.got.map(g=>g.length),[5,5,5]);A.equal(m.warm,2);A.equal(m.n,15);A.equal(m.other,0);
// hit order still works as before
m=match(BL,[...run('9Iron',4),...run('8Iron',5),...run('7Iron',5),...run('9Iron',1),...run('5Iron',5),...run('9Iron',2)]);A.deepEqual(m.got.map(g=>g.length),[5,5,5]);A.equal(m.warm,4);A.equal(m.other,1);A.equal(m.cool,2);
console.log('ok');
"""
r = subprocess.run(['node', '-e', T, JS], capture_output=True, text=True)
print(r.stdout + r.stderr)
sys.exit(r.returncode)
