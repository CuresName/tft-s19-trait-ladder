// 找出開到 target 個非唯一特性所需的最少人口。
// 做法：由少到多試每個人口數，用固定亂數種子的多起點交換搜尋。
// kda：啟動 K/DA 需要的人數（1 星 3 人、2 星 2 人、3 星 1 人），solve、fit、active、place 都用同一個值。
const SOLVER=(D=>{
  const nT=D.T.length,ti=Object.fromEntries(D.T.map((t,i)=>[t,i])),tr=D.C.map(c=>c[3].map(t=>ti[t])),KD=ti['K/DA'],CAP=3;
  const slot=c=>c[0]==='DA_BaronNashor19'?2:1;
  const ak=D.C.map((c,i)=>c[1].startsWith('阿卡莉')?i:-1).filter(i=>i>=0);
  const needs=kda=>D.N.map((n,t)=>t===KD?(kda||n):n);
  function counts(team){const c=new Int8Array(nT);for(const u of team)for(const t of tr[u])c[t]++;return c}
  // 把 list 裡每個特性缺的徽章放到沒有該特性的英雄身上，每人最多 CAP 件（擴充路徑，找得到就一定放得下）
  function assign(team,c,need,list){
    const hold=new Map(team.map(u=>[u,[]]));
    const order=t=>team.filter(u=>!tr[u].includes(t)).sort((a,b)=>hold.get(a).length-hold.get(b).length||D.C[b][2]-D.C[a][2]);
    const push=(t,seen)=>{
      for(const u of order(t)){
        const h=hold.get(u);if(seen.has(u)||h.includes(t))continue;seen.add(u);
        if(h.length<CAP){h.push(t);return true}
        for(const o of [...h]){if(push(o,seen)){h.splice(h.indexOf(o),1,t);return true}}
      }
      return false};
    for(const t of list)for(let k=c[t];k<need[t];k++)if(!push(t,new Set()))return null;
    return team.flatMap(u=>hold.get(u).map(t=>[t,u]));
  }
  // 徽章真的放得下時，最多能啟動哪些特性；回傳 {act:[特性], put:[[特性, 英雄]]}
  function fit(team,emb,kda){
    const need=needs(kda),c=counts(team),n=team.length,nat=[],cand=[];
    for(let t=0;t<nT;t++){const d=need[t]-c[t];if(d<=0)nat.push(t);else if(d<=emb[t]&&d<=n-c[t])cand.push(t)}
    const done=(list,put)=>({act:[...nat,...list].sort((a,b)=>a-b),put});
    const all=assign(team,c,need,cand);if(all)return done(cand,all);
    const df=t=>need[t]-c[t];cand.sort((a,b)=>df(a)-df(b));
    let best=[],bp=[];
    const go=(i,list,room)=>{
      let m=list.length,r=room;for(let j=i;j<cand.length&&df(cand[j])<=r;j++){r-=df(cand[j]);m++}
      if(m<=best.length||i===cand.length)return;
      if(df(cand[i])<=room){const l=[...list,cand[i]],p=assign(team,c,need,l);if(p){if(l.length>best.length){best=l;bp=p}go(i+1,l,room-df(cand[i]))}}
      go(i+1,list,room)};
    go(0,[],n*CAP);
    return done(best,bp);
  }
  const active=(team,emb,kda)=>fit(team,emb,kda).act;
  const place=(team,emb,kda)=>fit(team,emb,kda).put;
  const cost=t=>t.reduce((a,u)=>a+D.C[u][2],0),locks=t=>t.reduce((a,u)=>a+D.C[u][4],0);
  // opt: {emb:[每特性徽章數], kda, inc:[必帶], exc:[排除], lock:可用需解鎖英雄, maxCost, target, maxSlots, tries}
  function solve(opt){
    let s;const rnd=n=>{s=(Math.imul(s,1103515245)+12345)&0x7fffffff;return(s>>8)%n};
    const {emb,inc,target}=opt,need=needs(opt.kda),sumE=emb.reduce((a,b)=>a+b,0);
    const base=inc.reduce((a,u)=>a+slot(D.C[u]),0),incAk=ak.some(a=>inc.includes(a));
    const pool=D.C.map((c,i)=>i).filter(i=>tr[i].length&&!inc.includes(i)&&!opt.exc.includes(i)&&D.C[i][2]<=opt.maxCost&&(opt.lock||!D.C[i][4])&&!(incAk&&ak.includes(i)));
    let best={n:0,act:0};
    for(let sl=Math.max(base,1);sl<=opt.maxSlots;sl++){
      s=12345+sl*7919;
      const free=sl-base,n=inc.length+free,found=new Map(),tight=sumE>n*CAP;
      if(free>pool.length)break;
      // 每個特性在目前人數下的分數；接近啟動也給一點分
      const V=[];for(let t=0;t<nT;t++){V[t]=[];for(let c=0;c<=n+1;c++){const k=Math.min(c+emb[t],n);V[t][c]=k>=need[t]?100:k*k*18/(need[t]*need[t])}}
      // 啟動數上限：只看徽章總量，不看持有者是否重複
      const lack=new Int8Array(9);
      const upper=c=>{lack.fill(0);let a=0;for(let t=0;t<nT;t++){const d=need[t]-c[t];if(d<=0)a++;else if(d<=emb[t]&&d<=n-c[t])lack[d]++}
        let room=n*CAP;for(let d=1;d<9;d++){const k=Math.min(lack[d],Math.floor(room/d));a+=k;room-=k*d}return a};
      const score=c=>{let v=upper(c)*100;for(let t=0;t<nT;t++)if(V[t][c[t]]<100)v+=V[t][c[t]];return v};
      const note=(team,c)=>{const up=upper(c);if(up<target&&up<=best.act)return;
        const k=[...team].sort((x,y)=>x-y).join();if(found.has(k))return;
        const a=fit(team,emb,opt.kda).act.length;
        if(a>best.act)best={act:a,n:sl,team:[...team]};
        if(a>=target)found.set(k,[...team].sort((x,y)=>x-y))};
      if(!free)note(inc,counts(inc));
      else for(let r=0;r<opt.tries;r++){
        const team=[...inc],inT=new Uint8Array(D.C.length);
        while(team.length<n){const u=pool[rnd(pool.length)];if(!inT[u]&&!(ak.includes(u)&&ak.some(a=>inT[a]))){inT[u]=1;team.push(u)}}
        const c=counts(team),tabu=new Int32Array(D.C.length);note(team,c);
        for(let step=1;step<=40;step++){
          let bi=-1,bu=-1,bd=-1e9;
          for(let i=inc.length;i<n;i++){
            const o=team[i];let d0=D.C[o][2]*.4; // 移除英雄，加回他的費用分數
            for(const t of tr[o]){if(!tight)d0+=V[t][c[t]-1]-V[t][c[t]];c[t]--}
            for(const u of pool){
              if(inT[u]||tabu[u]>step||ak.includes(u)&&ak.some(a=>inT[a]&&a!==o))continue;
              let d=d0-D.C[u][2]*.4;
              if(tight){for(const t of tr[u])c[t]++;d+=score(c);for(const t of tr[u])c[t]--}
              else for(const t of tr[u])d+=V[t][c[t]+1]-V[t][c[t]];
              d+=rnd(100)/200;if(d>bd){bd=d;bi=i;bu=u}
            }
            for(const t of tr[o])c[t]++;
          }
          if(bi<0)break;
          const o=team[bi];for(const t of tr[o])c[t]--;for(const t of tr[bu])c[t]++;
          inT[o]=0;inT[bu]=1;tabu[o]=step+4+rnd(4);team[bi]=bu;note(team,c);
        }
      }
      // 找到後，再從每套換一名英雄往外找同人口的其他陣容（最多 3000 套）
      if(free)for(const team of found.values()){
        if(found.size>=3000)break;
        const c=counts(team),mine=team.filter(u=>!inc.includes(u));
        for(const o of mine){
          for(const t of tr[o])c[t]--;
          const rest=team.filter(u=>u!==o);
          for(const u of pool){
            if(team.includes(u)||ak.includes(u)&&rest.some(a=>ak.includes(a)))continue;
            for(const t of tr[u])c[t]++;note([...rest,u],c);for(const t of tr[u])c[t]--;
          }
          for(const t of tr[o])c[t]++;
        }
      }
      if(found.size)return{ok:true,slots:sl,teams:[...found.values()].sort((a,b)=>cost(a)-cost(b)||locks(a)-locks(b))};
    }
    return{ok:false,best};
  }
  return{solve,fit,active,place,counts};
})(typeof DATA!=='undefined'?DATA:require('./data.js'));
if(typeof module!=='undefined')module.exports=SOLVER;
