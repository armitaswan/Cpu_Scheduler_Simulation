import {readFileSync,writeFileSync} from 'node:fs';
import {simulate} from './engine.mjs';
const here=new URL('./',import.meta.url),path=n=>new URL(n,here);
const raw=readFileSync(path('data/trace_jobs.csv'),'utf8').trim().split('\n');
const columns=raw.shift().split(',');
const jobs=raw.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[columns[i],i===0?v:Number(v)])));
const groups=Map.groupBy(jobs,j=>j.dataset+'|'+j.window);
const policies=['FCFS','SJF','SRTF','RR','MLFQ'];
const results=[];
for(const [key,rows] of groups){
  const [dataset,window]=key.split('|');
  const origin=Math.min(...rows.map(j=>j.submit));
  const work=rows.map(j=>({id:'J'+j.job,arrival:j.submit-origin,priority:0,bursts:[Math.ceil(dataset==='CTC-SP2'?j.cpu:j.runtime)]}));
  const totalCPU=work.reduce((s,j)=>s+j.bursts[0],0);
  function run(study,policy,quantum,switchCost){
    const result=simulate(work,{policy,quantum,switchCost,boost:600,levels:[60,120,240]});
    const m=result.metrics;
    if(m.cpuTime!==totalCPU||m.makespan!==m.cpuTime+m.overhead+m.idle||
      result.processes.some(j=>j.turnaround!==j.cpu+j.waiting))throw Error('Accounting invariant failed');
    results.push({dataset,window:Number(window),jobs:rows.length,study,policy,quantum,switchCost,...m});
  }
  for(const cost of [0,1,5])for(const policy of policies)run('baseline',policy,60,cost);
  for(const cost of [0,1,5])for(const quantum of [30,120,300])run('sensitivity','RR',quantum,cost);
}
const fields=Object.keys(results[0]);writeFileSync(path('results/trace_runs.csv'),fields.join(',')+'\n'+results.map(r=>fields.map(k=>r[k]).join(',')).join('\n')+'\n');
const stats=['meanWaiting','meanResponse','meanTurnaround','p95Waiting','meanSlowdown','fairness','utilization','throughput','overhead','events'];
const summary=Array.from(Map.groupBy(results,r=>[r.dataset,r.study,r.policy,r.quantum,r.switchCost].join('|')).values(),rs=>{
 const {dataset,study,policy,quantum,switchCost}=rs[0];let s={dataset,study,policy,quantum,switchCost,windows:rs.length,jobs:rs.reduce((a,r)=>a+r.jobs,0)};
 for(const metric of stats){s[metric]=rs.reduce((a,r)=>a+r[metric]*r.jobs,0)/s.jobs;s[metric+'Min']=Math.min(...rs.map(r=>r[metric]));s[metric+'Max']=Math.max(...rs.map(r=>r[metric]));}
 return s;
});
const result={units:'seconds',runs:results.length,jobs:jobs.length,sourceWindows:groups.size,summary};
writeFileSync(path('results/trace_summary.json'),JSON.stringify(result,null,2)+'\n');
console.log('Trace jobs:',jobs.length,'windows:',groups.size,'simulations:',results.length);
console.table(summary.filter(r=>r.study==='baseline'&&r.switchCost===1).map(r=>({dataset:r.dataset,policy:r.policy,jobs:r.jobs,waitSeconds:r.meanWaiting.toFixed(2),responseSeconds:r.meanResponse.toFixed(2),util:r.utilization.toFixed(4)})));
