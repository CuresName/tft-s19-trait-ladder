importScripts('data.js','solver.js');
onmessage=e=>{for(const j of e.data.jobs){const r=SOLVER.solve(j.opt);if(r.ok)r.total=r.teams.length,r.teams=r.teams.slice(0,40);postMessage({id:e.data.id,target:j.opt.target,kind:j.kind,r})}postMessage({id:e.data.id,done:1})};
