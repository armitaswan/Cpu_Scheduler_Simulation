import {copyFileSync} from 'node:fs';
for(const name of ['engine.mjs','results/runs.csv','results/summary.json']){
 copyFileSync(new URL(name,import.meta.url),new URL('../demo/'+name.split('/').at(-1),import.meta.url));
}
