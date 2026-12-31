import {copyFileSync} from 'node:fs';
for(const name of ['engine.mjs','results/runs.csv','results/summary.json','results/trace_summary.json','results/trace_runs.csv','data/trace_jobs.csv','data/provenance.json']){
 copyFileSync(new URL(name,import.meta.url),new URL('../demo/'+name.split('/').at(-1),import.meta.url));
}
