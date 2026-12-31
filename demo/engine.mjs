// SchedLab: deterministic, single-core, integer-time event simulation.
export const POLICIES = ['FCFS','SJF','SRTF','RR','Priority','Priority-P','MLFQ'];
export function simulate(workload, options = {}) {
  const {policy='FCFS', quantum=4, switchCost=0, boost=40, levels=[4,8,16]} = options;
  const int = (x,min=0) => Number.isSafeInteger(x) && x>=min;
  if (!POLICIES.includes(policy) || !int(quantum,1) || !int(switchCost) || !int(boost,1) ||
      !Array.isArray(levels) || !levels.length || !levels.every(x=>int(x,1))) throw Error('Invalid policy settings');
  if (!Array.isArray(workload)||!workload.length||workload.length>10000) throw Error('Provide 1–10,000 processes');
  const ids=new Set();
  const jobs=workload.map((x,i)=>{
    if (typeof x.id!=='string'||!x.id.trim()||ids.has(x.id)||!int(x.arrival)||!int(x.priority??0)||
        !Array.isArray(x.bursts)||!x.bursts.length||x.bursts.length%2!==1||!x.bursts.every(v=>int(v,1)))
      throw Error('Invalid process at row '+(i+1));
    ids.add(x.id);
    return {id:x.id,arrival:x.arrival,priority:x.priority??0,bursts:[...x.bursts],index:0,
      remaining:x.bursts[0],level:0,budget:levels[0],readySince:0,seq:0,wait:0,first:null,finish:null,
      cpu:x.bursts.filter((_,k)=>k%2===0).reduce((a,b)=>a+b,0),
      io:x.bursts.filter((_,k)=>k%2===1).reduce((a,b)=>a+b,0),dispatches:0};
  });
  let clock=0, seq=0, running=null, ready=[], done=0, nextBoost=boost, switchEnd=null,
      switches=0, preemptions=0, cpuTime=0, overhead=0, idle=0, events=0;
  const external=jobs.map(j=>({at:j.arrival,j,order:seq++})).sort((a,b)=>a.at-b.at||a.order-b.order);
  const timeline=[];
  function append(kind,start,end,id=null) {
    if(end<=start)return;
    const last=timeline.at(-1);
    if(last&&last.kind===kind&&last.id===id&&last.end===start)last.end=end;
    else timeline.push({kind,id,start,end});
  }
  function enqueue(j,reset=false) {
    if(reset){j.level=0;j.budget=levels[0];}
    j.readySince=clock;j.seq=seq++;ready.push(j);
  }
  function event(at,j){external.push({at,j,order:seq++});external.sort((a,b)=>a.at-b.at||a.order-b.order);}
  function key(j){return policy==='SJF'||policy==='SRTF'?j.remaining:
    policy.startsWith('Priority')?j.priority:policy==='MLFQ'?j.level:0;}
  function choose(){ready.sort((a,b)=>key(a)-key(b)||a.seq-b.seq);return ready.shift();}
  function admit(){while(external.length&&external[0].at===clock)enqueue(external.shift().j,true);}
  function dispatch(){
    const j=choose(); if(!j)return;
    j.wait+=clock-j.readySince;j.dispatches++;if(j.first===null)j.first=clock;
    if(policy==='RR')j.budget=quantum;
    running=j;
  }
  function release(requeue=false){const j=running;running=null;if(requeue){enqueue(j);preemptions++;}}
  const nextExternal=()=>external[0]?.at??Infinity;
  while(done<jobs.length){
    if(++events>2_000_000)throw Error('Simulation event limit exceeded');
    admit();
    // Completion wins over quantum expiration at the same instant; arrivals/I/O
    // are admitted before requeued jobs. Global boosts follow both.
    if(running&&running.remaining===0){
      const j=running;release();
      if(j.index===j.bursts.length-1){j.finish=clock;done++;}
      else {const delay=j.bursts[j.index+1];j.index+=2;j.remaining=j.bursts[j.index];event(clock+delay,j);}
    }else if(running&&(policy==='RR'||policy==='MLFQ')&&running.budget===0){
      if(policy==='MLFQ'){running.level=Math.min(levels.length-1,running.level+1);running.budget=levels[running.level];}
      release(true);
    }
    if(done===jobs.length)break;
    if(policy==='MLFQ'&&clock>=nextBoost){
      if(running)release(true);
      for(const j of ready){j.level=0;j.budget=levels[0];}
      nextBoost=(Math.floor(clock/boost)+1)*boost;
    }
    if(running&&['SRTF','Priority-P','MLFQ'].includes(policy)&&ready.some(j=>key(j)<key(running)))release(true);
    if(switchEnd!==null&&clock===switchEnd){switchEnd=null;dispatch();}
    if(!running&&switchEnd===null&&ready.length){
      switches++;
      if(switchCost)switchEnd=clock+switchCost;else dispatch();
    }
    if(!running&&switchEnd===null&&!ready.length){
      const to=nextExternal();if(!Number.isFinite(to))throw Error('No future event');
      append('idle',clock,to);idle+=to-clock;clock=to;continue;
    }
    let to=Math.min(nextExternal(),switchEnd??Infinity,
      policy==='MLFQ'?nextBoost:Infinity);
    if(running)to=Math.min(to,clock+running.remaining,
      (policy==='RR'||policy==='MLFQ')?clock+running.budget:Infinity);
    if(!(to>clock&&Number.isSafeInteger(to)))throw Error('Invalid event advance');
    const dt=to-clock;
    if(running){
      append('cpu',clock,to,running.id);running.remaining-=dt;cpuTime+=dt;
      if(policy==='RR'||policy==='MLFQ')running.budget-=dt;
    }else{append('switch',clock,to);overhead+=dt;}
    clock=to;
  }
  const processes=jobs.map(j=>({id:j.id,arrival:j.arrival,finish:j.finish,cpu:j.cpu,io:j.io,waiting:j.wait,
    turnaround:j.finish-j.arrival,response:j.first-j.arrival,slowdown:(j.finish-j.arrival)/(j.cpu+j.io),dispatches:j.dispatches}));
  const avg=k=>processes.reduce((s,j)=>s+j[k],0)/processes.length;
  const p95=k=>processes.map(j=>j[k]).sort((a,b)=>a-b)[Math.ceil(.95*processes.length)-1];
  // Jain index of normalized service efficiency (ideal service / turnaround).
  const eff=processes.map(j=>1/j.slowdown), sum=eff.reduce((a,b)=>a+b,0);
  const fairness=sum*sum/(eff.length*eff.reduce((a,b)=>a+b*b,0));
  return {policy,options:{quantum,switchCost,boost,levels},processes,timeline,metrics:{
    makespan:clock,meanWaiting:avg('waiting'),meanTurnaround:avg('turnaround'),meanResponse:avg('response'),
    p95Waiting:p95('waiting'),maxWaiting:Math.max(...processes.map(j=>j.waiting)),
    meanSlowdown:avg('slowdown'),fairness,utilization:cpuTime/clock,throughput:jobs.length/clock,
    cpuTime,overhead,idle,switches,preemptions,events}};
}
export function workload(seed=42,count=12,profile='mixed'){
  if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(count)||count<1||count>10000||
    !['mixed','cpu','io','convoy','staggered'].includes(profile))throw Error('Invalid workload settings');
  let state=seed>>>0;
  function random(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;}
  const range=(a,b)=>a+Math.floor(random()*(b-a+1));
  let arrival=0;
  return Array.from({length:count},(_,i)=>{
    arrival+=i?range(0,profile==='staggered'?18:5):0;
    const io=profile==='io'||(profile==='mixed'&&random()<.5);
    let bursts=io?[range(1,5),range(5,18),range(1,5),range(4,12),range(1,5)]:[range(8,36)];
    if(profile==='convoy'){arrival=i?1:0;bursts=[i?range(1,4):60];}
    return {id:'P'+(i+1),arrival,priority:range(0,4),bursts};
  });
}
