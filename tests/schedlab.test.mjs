import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,workload,POLICIES} from '../research/engine.mjs';
const j=(id,arrival,bursts,priority=0)=>({id,arrival,bursts,priority});
const finish=r=>r.processes.map(p=>p.finish);
const w=[j('A',0,[8],2),j('B',1,[2],0),j('C',2,[1],1)];
test('FCFS hand trace',()=>assert.deepEqual(finish(simulate(w)),[8,10,11]));
test('SJF non-preemptive hand trace',()=>assert.deepEqual(finish(simulate(w,{policy:'SJF'})),[8,11,9]));
test('SRTF hand trace, ties retain current',()=>assert.deepEqual(finish(simulate(w,{policy:'SRTF'})),[11,3,4]));
test('priority preemptive hand trace',()=>assert.deepEqual(finish(simulate(w,{policy:'Priority-P'})),[11,3,4]));
test('priority non-preemptive hand trace',()=>assert.deepEqual(finish(simulate(w,{policy:'Priority'})),[8,10,11]));
test('RR arrivals precede quantum requeue',()=>assert.deepEqual(finish(simulate([j('A',0,[5]),j('B',2,[2])],{policy:'RR',quantum:2})),[7,4]));
test('I/O overlaps CPU; then idle',()=>{const r=simulate([j('A',0,[2,5,2]),j('B',1,[3])]);assert.deepEqual(finish(r),[9,5]);assert.equal(r.metrics.idle,2);assert.equal(r.processes[0].waiting,0);});
test('dispatch overhead counts first dispatch and after idle',()=>{const r=simulate([j('A',3,[2,4,1])],{switchCost:2});assert.equal(r.metrics.overhead,4);assert.equal(r.metrics.idle,7);assert.equal(r.processes[0].waiting,4);});
test('arrival during switch affects selection',()=>assert.deepEqual(finish(simulate([j('A',0,[6]),j('B',1,[1])],{policy:'SJF',switchCost:2})),[11,3]));
test('MLFQ boost actually fires',()=>{const x=[j('A',0,[22]),j('B',0,[22])];const a=simulate(x,{policy:'MLFQ',boost:100,levels:[2,4,8]});const b=simulate(x,{policy:'MLFQ',boost:5,levels:[2,4,8]});assert.notDeepEqual(a.timeline,b.timeline);assert.equal(b.metrics.cpuTime,44);});
test('idle jump does not step through elapsed time',()=>{const r=simulate([j('A',1000000,[1])],{policy:'MLFQ'});assert.ok(r.metrics.events<5);assert.equal(r.metrics.idle,1000000);});
test('invalid inputs',()=>{for(const x of [[],[j('A',-1,[2])],[j('A',0,[0])],[j('A',0,[1,2])],[j('A',0,[1]),j('A',0,[2])]])assert.throws(()=>simulate(x));assert.throws(()=>simulate(w,{quantum:0}));});
test('reproducibility and immutability',()=>{const a=workload(777,10);const before=JSON.stringify(a);assert.deepEqual(simulate(a),simulate(workload(777,10)));assert.equal(JSON.stringify(a),before);});
// Independent unit-tick oracle (CPU-only, zero overhead, no MLFQ).
function tick(input,policy,q){
  const jobs=input.map(x=>({...x,left:x.bursts[0],finish:null}));let t=0,ready=[],run=null,budget=0;
  const k=x=>policy==='SJF'||policy==='SRTF'?x.left:policy.startsWith('Priority')?x.priority:0;
  while(jobs.some(x=>x.finish===null)){
    ready.push(...jobs.filter(x=>x.arrival===t));
    if(run&&run.left===0){run.finish=t;run=null;}
    else if(run&&(policy==='RR'&&budget===0||['SRTF','Priority-P'].includes(policy)&&ready.some(x=>k(x)<k(run)))){ready.push(run);run=null;}
    if(!run&&ready.length){let idx=0;for(let i=1;i<ready.length;i++)if(k(ready[i])<k(ready[idx]))idx=i;run=ready.splice(idx,1)[0];budget=q;}
    if(run){run.left--;budget--;}
    t++;
  }
  return jobs.map(x=>x.finish);
}
for(const policy of POLICIES.filter(x=>x!=='MLFQ')) test('tick oracle: '+policy,()=>{
  for(let seed=0;seed<45;seed++){let x=workload(seed,10,'cpu');assert.deepEqual(finish(simulate(x,{policy,quantum:3})),tick(x,policy,3));}
});
for(const policy of POLICIES) test('conservation & invariants across 100 workloads: '+policy,()=>{
  for(let seed=0;seed<100;seed++){
    const x=workload(seed,15,['mixed','cpu','io','convoy','staggered'][seed%5]);
    const r=simulate(x,{policy,switchCost:seed%3,quantum:1+seed%7,boost:13+seed%41});
    assert.equal(r.metrics.cpuTime+r.metrics.overhead+r.metrics.idle,r.metrics.makespan);
    assert.equal(r.metrics.cpuTime,x.reduce((s,p)=>s+p.bursts.filter((_,i)=>i%2===0).reduce((a,b)=>a+b),0));
    assert.equal(r.metrics.overhead,r.metrics.switches*(seed%3));
    assert.ok(r.metrics.fairness>0&&r.metrics.fairness<=1.0000000001);
    for(const p of r.processes){assert.equal(p.turnaround,p.cpu+p.io+p.waiting);assert.ok(p.response>=0&&p.response<=p.waiting);}
    assert.equal(r.timeline[0].start,0);
    for(let i=1;i<r.timeline.length;i++)assert.equal(r.timeline[i-1].end,r.timeline[i].start);
    assert.equal(r.timeline.at(-1).end,r.metrics.makespan);
  }
});
