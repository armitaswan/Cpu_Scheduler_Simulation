import {simulate,workload,POLICIES} from './engine.mjs';
const $=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
const colors=['#68e5ce','#85aaff','#f8bb73','#ceabff','#f18caa','#8de19a','#7bd1ec','#c9da73'];
const color=(id,jobs)=>colors[jobs.findIndex(x=>x.id===id)%colors.length]||'#7790a7';
const num=(n,d=1)=>n.toFixed(d);
let jobs,results=[],current;
for(const p of POLICIES){const o=el('option','',p);o.value=p;$('policy').append(o);}
$('policy').value='RR';
const opts=()=>({quantum:Number($('quantum').value),switchCost:Number($('cost').value),boost:Number($('boost').value)});
function validateControls(){for(const id of ['quantum','cost','boost','count','seed'])if(!$(id).checkValidity()||$(id).value==='')throw Error('Check numeric settings and allowed ranges.');}
function run(x){validateControls();if(x.length>100||x.some(p=>p.bursts?.length>31||p.bursts?.some(b=>b>1000)||p.arrival>10000))throw Error('Demo limit: 100 processes, 31 bursts, 1,000 ms per burst, arrival ≤ 10,000.');const r=POLICIES.map(policy=>simulate(x,{...opts(),policy}));jobs=x;results=r;$('custom').value=JSON.stringify(jobs,null,2);render();$('error').textContent='';}
function action(fn){try{fn();}catch(e){$('error').textContent=e.message;}}
function generate(){validateControls();run(workload(Number($('seed').value),Number($('count').value),$('profile').value));}
function render(){current=results.find(r=>r.policy===$('policy').value);const m=current.metrics;
$('metrics').replaceChildren(...[['Mean wait',num(m.meanWaiting)+' ms'],['Mean response',num(m.meanResponse)+' ms'],['CPU utilization',num(m.utilization*100)+'%'],['Jain fairness',num(m.fairness,3)]].map(([a,b])=>{const e=el('div','metric');e.append(el('span','',a),el('strong','',b));return e;}));
const segments=current.timeline.map(s=>{const e=el('div','segment',s.kind==='cpu'&&((s.end-s.start)/m.makespan)>.035?s.id:'');e.style.flex=(s.end-s.start)+' 0 0';e.style.background=s.kind==='cpu'?color(s.id,jobs):s.kind==='idle'?'#29364a':'#f5d376';e.title=(s.id??s.kind)+': '+s.start+'–'+s.end+' ms';return e;});$('timeline').replaceChildren(...segments);$('timeline').setAttribute('aria-label',current.policy+' timeline, '+m.makespan+' ms');
const axis=el('div','axis');axis.append(el('span','','0 ms'),el('span','',m.makespan+' ms'));
const items=[['Idle','#29364a'],['Dispatch','#f5d376'],...jobs.slice(0,16).map(j=>[j.id,color(j.id,jobs)])];$('legend').replaceChildren(...items.map(([name,c])=>{const e=el('span');const dot=el('i','dot');dot.style.background=c;e.append(dot,document.createTextNode(name));return e;}));$('legend').before(axis);document.querySelectorAll('.axis').forEach((a,i,all)=>{if(i<all.length-1)a.remove();});
$('processes').replaceChildren(...current.processes.map(p=>{const tr=el('tr');[p.id,p.arrival,p.finish,p.waiting,p.response,p.turnaround].forEach(v=>tr.append(el('td','',String(v))));return tr;}));compare();}
function barChart(target, rows, key, high=false){let max=Math.max(...rows.map(r=>r[key]),.000001),best=high?max:Math.min(...rows.map(r=>r[key]));target.replaceChildren(...rows.map(r=>{const row=el('div','bar-row'+(r[key]===best?' best':'')),track=el('div','bar-track'),fill=el('div','bar-fill');fill.style.width=(r[key]/max*100)+'%';track.append(fill);row.append(el('span','',r.policy),track,el('span','bar-value',key==='utilization'?num(r[key]*100)+'%':num(r[key],key==='fairness'?3:1)));return row;}));}
function compare(){const k=$('metric').value,high=['fairness','utilization'].includes(k);barChart($('bars'),results.map(r=>({policy:r.policy,...r.metrics})),k,high);$('direction').textContent=(high?'Higher':'Lower')+' is better for this metric. Highlighted policy is best in this run; no policy dominates every metric.';}
$('generate').onclick=()=>action(generate);$('apply').onclick=()=>action(()=>run(JSON.parse($('custom').value)));$('policy').onchange=render;$('metric').onchange=compare;
$('export').onclick=()=>{const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({workload:jobs,result:current},null,2)],{type:'application/json'}));a.download='schedlab-'+current.policy+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);};
action(generate);
fetch('summary.json').then(r=>{if(!r.ok)throw Error('Could not load study');return r.json();}).then(data=>{
 const show=()=>barChart($('study-bars'),data.summary.filter(r=>r.study==='baseline'&&r.profile===$('study-profile').value),'meanWaiting');$('study-profile').onchange=show;show();
 const s=data.summary.filter(r=>r.study==='sensitivity');const table=el('table'),head=el('thead'),tr=el('tr');['Quantum','Cost 0','Cost 1','Cost 3'].forEach(t=>tr.append(el('th','',t)));head.append(tr);table.append(head);const body=el('tbody');for(const q of [1,2,4,8,16,32]){const row=el('tr');row.append(el('td','',q+' ms'));for(const cost of [0,1,3])row.append(el('td','',num(s.find(r=>r.quantum===q&&r.switchCost===cost).meanResponse)));body.append(row);}table.append(body);$('sensitivity').append(table);
}).catch(e=>{$('study-bars').textContent=e.message;});
fetch('trace_summary.json').then(r=>{if(!r.ok)throw Error('Could not load trace study');return r.json();}).then(data=>{
 const show=()=>{
  const key=$('trace-metric').value;
  const rows=data.summary.filter(r=>r.study==='baseline'&&r.switchCost===1&&r.dataset===$('trace-source').value);
  const values=rows.map(r=>({...r,[key]:key==='utilization'?r[key]:r[key]/3600}));
  barChart($('trace-bars'),values,key,key==='utilization');
 };
 $('trace-source').onchange=show;$('trace-metric').onchange=show;show();
}).catch(e=>{$('trace-bars').textContent=e.message;});
