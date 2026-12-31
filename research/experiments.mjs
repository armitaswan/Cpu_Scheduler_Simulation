import {mkdirSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {simulate,workload,POLICIES} from './engine.mjs';
const out=new URL('./results/',import.meta.url);mkdirSync(out,{recursive:true});
const records=[];
function run(study,profile,count,seed,policy,quantum,switchCost){
 const x=workload(seed,count,profile),r=simulate(x,{policy,quantum,switchCost});
 records.push({study,profile,count,seed,policy,quantum,switchCost,...r.metrics});
}
for(const profile of ['mixed','cpu','io','convoy','staggered'])
 for(let seed=0;seed<30;seed++)for(const p of POLICIES)run('baseline',profile,30,seed,p,4,1);
for(let seed=0;seed<30;seed++)for(const quantum of [1,2,4,8,16,32])for(const cost of [0,1,3])run('sensitivity','mixed',30,seed,'RR',quantum,cost);
for(let seed=0;seed<10;seed++)for(const count of [10,50,100,250,500])for(const p of POLICIES)run('scale','mixed',count,seed,p,4,1);
const keys=Object.keys(records[0]);writeFileSync(new URL('runs.csv',out),keys.join(',')+'\n'+records.map(r=>keys.map(k=>r[k]).join(',')).join('\n')+'\n');
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
const groups={};for(const r of records){const k=[r.study,r.profile,r.count,r.policy,r.quantum,r.switchCost].join('|');(groups[k]??=[]).push(r);}
const metricKeys=['meanWaiting','meanResponse','meanTurnaround','p95Waiting','meanSlowdown','fairness','utilization','throughput','events','overhead'];
const summary=Object.values(groups).map(rows=>{
 const {study,profile,count,policy,quantum,switchCost}=rows[0];
 const result={study,profile,count,policy,quantum,switchCost,n:rows.length};
 for(const k of metricKeys){const a=rows.map(r=>r[k]),m=avg(a);const sd=Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1));result[k]=m;result[k+'SD']=sd;}
 return result;
});
const paired=[];
for(const profile of ['mixed','cpu','io','convoy','staggered']){
 const base=records.filter(r=>r.study==='baseline'&&r.profile===profile&&r.policy==='FCFS');
 for(const policy of POLICIES.slice(1)){
  const compare=records.filter(r=>r.study==='baseline'&&r.profile===profile&&r.policy===policy);
  const d=compare.map(r=>r.meanWaiting-base.find(b=>b.seed===r.seed).meanWaiting);
  const delta=avg(d),sd=Math.sqrt(d.reduce((s,x)=>s+(x-delta)**2,0)/(d.length-1)),half=2.045*sd/Math.sqrt(d.length);
  paired.push({profile,policy,delta,ciLow:delta-half,ciHigh:delta+half,n:d.length});
 }
}
writeFileSync(new URL('summary.json',out),JSON.stringify({runs:records.length,seedRange:'0–29 (scale: 0–9)',summary,paired},null,2));
console.log('Completed',records.length,'runs;',summary.length,'groups');
console.table(summary.filter(r=>r.study==='baseline'&&r.profile==='mixed').map(r=>({policy:r.policy,wait:r.meanWaiting.toFixed(2),response:r.meanResponse.toFixed(2),fairness:r.fairness.toFixed(3),util:r.utilization.toFixed(3)})));
