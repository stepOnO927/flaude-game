// Run with Node.js and Playwright. All games use disposable, isolated browser contexts.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {pathToFileURL}=require("node:url");
const root=path.resolve(__dirname,"..");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"flaude-test-"));
const local=path.join(tmp,"Flaude-04-v1.1.html"),offline=pathToFileURL(local).href;
const server=require("node:http").createServer((req,res)=>{
 const name=req.url.split("?")[0].slice(1)||"index.html";
 if(!["index.html","play.html","flower.svg"].includes(name)){res.writeHead(404).end();return}
 res.setHeader("Content-Type",name.endsWith(".svg")?"image/svg+xml":"text/html; charset=utf-8");
 fs.createReadStream(path.join(root,name)).pipe(res)
});
let browser,web,number=0;
const errors=[];
const click=(p,action,x)=>p.locator('[data-act="'+action+'"]'+(x==null?'':'[data-x="'+x+'"]')).first().click();
const dump=p=>p.evaluate(()=>JSON.parse(F.dump()));
const ok=name=>console.log(++number,"PASS",name);
async function open(url,skip=true,options={}){
 const context=await browser.newContext({acceptDownloads:true,...options});
 const p=await context.newPage();p.setDefaultTimeout(10000);
 p.on("pageerror",e=>{errors.push(String(e));console.error(e.stack)});
 await p.goto(url);
 if(skip)await click(p,"skip");
 return p
}
async function download(p,selector){
 const [dl]=await Promise.all([p.waitForEvent("download"),p.locator(selector).first().click()]);
 return dl
}
async function exportData(p,selector='[data-act="export"]'){
 const dl=await download(p,selector);
 const text=fs.readFileSync(await dl.path(),"utf8"),save=JSON.parse(text);
 assert.equal(save.v,2);
 if(await p.locator("#io").count())assert.equal(await p.locator("#io").inputValue(),text);
 return text
}
async function importData(p,text,paste=false){
 await click(p,"nav","set");await click(p,"import");
 if(paste){await p.locator("#io").fill(text);await click(p,"doimport")}
 else await p.locator('[data-in="file"]').setInputFiles({name:"test.json",mimeType:"application/json",buffer:Buffer.from(text)});
 const title=await p.locator("#ov h2").innerText();
 assert.match(title,/存档读取成功|导入成功|Import save|Imported/);
 await click(p,"cfok");
 assert.equal(await p.evaluate(()=>F.V.scr),"home")
}
async function reload(p){
 await p.waitForSelector('#disk04[data-state="saved"]');
 await p.reload();await click(p,"skip")
}
async function newShift(p){
 await click(p,"new");await click(p,"start");
 await p.waitForSelector("#draft")
}
async function main(){
 await new Promise(done=>server.listen(0,"127.0.0.1",done));
 web="http://127.0.0.1:"+server.address().port+"/play.html";
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,channel:process.env.PW_CHANNEL||undefined});
 const landing=await open(new URL("/",web).href,false);
 const dl=await download(landing,"a[download]");await dl.saveAs(local);
 assert.deepEqual(fs.readFileSync(local),fs.readFileSync(path.join(root,"play.html")));
 await landing.context().close();ok("site download matches playable build");
 const a=await open(web+"?seed=24");await newShift(a);
 await a.locator("#draft").fill("未发送的草稿 · <br> 👋");
 await click(a,"drawer");await click(a,"cat","1");await click(a,"ev","5");await click(a,"pin","c5");
 await click(a,"met");await click(a,"nav","set");
 const first=await exportData(a),one=JSON.parse(first);
 assert.equal(one.ui.cat,1);assert.equal(one.ui.exp[one.run.sel+"5"],1);assert.equal(one.ui.met,true);
 assert.equal(one.ui.dr,true);assert.equal(one.ui.tab,"open");
 await a.context().close();
 const b=await open(offline);
 await importData(b,first);await reload(b);await click(b,"cont");
 assert.equal(await b.locator("#draft").inputValue(),"未发送的草稿 · <br> 👋");
 assert.deepEqual((await dump(b)).ui,one.ui);
 assert.equal(await b.locator(".drw .bd2").count(),1);
 assert.deepEqual(await b.evaluate(()=>F.S.cases[F.S.sel].pins),["c5"]);
 ok("HTTP → downloaded file → reload, draft, evidence, pins, metrics and settings");
 await click(b,"drawer");await click(b,"ins","0");await click(b,"ich","2");
 const second=await exportData(b);
 await b.context().close();
 const c=await open(web);
 await importData(c,second,true);
 await click(c,"nav","set");const again=JSON.parse(await exportData(c));
 assert.deepEqual(again.ui,JSON.parse(second).ui);
 await click(c,"leave");await click(c,"cont");
 assert.equal(await c.locator(".ins .on").count(),1);
 assert.deepEqual(await c.evaluate(()=>[F.V.mod,F.V.im,F.V.ic]),["ins",0,2]);
 ok("file → HTTP via pasted JSON, re-export before Continue, magnifier selection");
 await click(c,"mclose");await click(c,"pause");await click(c,"home");await reload(c);await click(c,"cont");
 assert.equal((await dump(c)).ui.mod,"pause");await click(c,"mclose");
 ok("pause → home → reload → resume");
 // Drive real game actions on deterministic fixtures to cover every mini-game.
 const cases=await c.evaluate(base=>{
  const f=F.act,v=F.V;
  function expect(yes,label){if(!yes)throw Error(label)}
  const start=()=>{F.load(base);f.cont()};
  const round=label=>{
   const text=F.dump(),before=JSON.parse(text);
   try{F.load(text);f.cont()}catch(e){throw Error(label+": "+e.stack)}
   const after=JSON.parse(F.dump());
   const canonical=x=>JSON.stringify(x,(_,v)=>!v||typeof v!=="object"||Array.isArray(v)?v:Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])));
   expect(JSON.stringify(before.run)===JSON.stringify(after.run),label+" mutated run");
   for(const k of Object.keys(before.ui||{}))
    expect(canonical(before.ui[k])===canonical(after.ui[k]),label+" lost "+k);
   return after
  };
  for(const d of F.DOSS){
   start();F.S.evNow=["g",d.id,1];F.render();f.gstart();
   const g=v.g;
   if(g.G.k==="sort")f.gbin("0");
   if(g.G.k==="find")f.gline("0");
   if(g.G.k==="queue"){f.gq("0");g.el=3.125;g.t-=3.125}
   if(g.G.k==="vote")f.gfact("1");
   if(g.G.k==="sim"||g.G.k==="alloc"){
    const a=document.querySelector("[data-in=gsl]");a.value=a.min;a.dispatchEvent(new Event("input",{bubbles:true}))
   }
   const snap=round("Dossier "+d.id);
   expect(!("G" in snap.ui.g)&&!("d" in snap.ui.g)&&v.g.G===d.g&&v.g.d===d,"static rules");
   if(d.g.k==="sim")expect(typeof v.g.G.ok==="function"&&typeof v.g.G.out==="function","sim functions")
  }
  start();F.S.evNow=["g","001",1];F.render();f.gstart();
  while(v.g.ph==="play")f.gbin("0");
  round("result");f.gdec("0");const count=F.S.hist.games;
  round("after decision");f.gclose();expect(F.S.hist.games===count&&!F.S.evNow,"duplicate decision");
  for(const [kind] of F.TOR){
   start();const i=F.mk("test",{cid:"emp1"});i.st="open";F.S.open.push(i.id);F.S.sel=i.id;
   f.jail();f.tor(kind);
   if(kind==="memory")f.tmem("2");
   if(kind==="think"){v.tor.cycle=147;v.tor.pos=53}
   if(kind==="max")f.tpop("0");
   if(kind==="loop")f.tsp("2");
   if(kind==="captcha")f.tcap("1");
   if(kind==="letter")f.tlet("0");
   if(kind==="paper")f.tpap("1");
   if(kind==="loyal")f.tloy("Dario");
   round(kind);f.tskip();round("verdict "+kind)
  }
  start();F.S.crisis=true;F.render();f.hans("0");round("hearing");
  expect(v.hq.n===1,"hearing question");
  start();F.S.evNow=["s","reddit",1];F.render();f.spick("0");round("story");
  expect(v.sy.pick===0,"zero pick");f.sopt("0");expect(!F.S.evNow,"story not finished");
  start();v.mod="rep";v.rp={};f.rp("a|0");round("release report");f.rp("b|0");f.rpok();
  round("closed");expect(v.hold&&F.S.cases[F.S.sel].st==="closed","lost receipt");
  start();f.doc();v.dq="。";v.dz=23;f.dot("U+3002");round("document");
  expect(document.querySelector("#doc").style.fontSize==="23px"&&!!document.querySelector("#ov [data-act=pin]"),"document state");
  start();f.nav("arc");f.doss("001");f.play("001");f.gstart();f.gbin("0");round("archive");
  expect(v.scr==="dark"&&v.g.i===1&&v.ret==="work","archive overlay");
  f.gskip();f.leave();expect(v.scr==="work"&&v.cat===1,"archive return");
  start();F.S.model="opus";f.send();F.tick(1.2);round("pending answer");
  expect(F.S.cases[F.S.sel].gen.left>0,"in-flight answer");
  start();F.goEndless();v.scr="brief";f.mode("global");f.start();f.glb("1");f.glb("0");round("global");
  expect(v.scr==="global"&&v.gl.n===2&&v.gl.b.length===1,"global decisions");
  return [F.DOSS.length,F.TOR.length]
 },first);
 assert.deepEqual(cases,[30,8]);ok("30 dossiers, result and post-decision stages, 8 interrogations, verdicts");
 ok("hearing, branching event, release report, receipt, document, archive, pending reply and global shift");
 await c.evaluate(text=>{F.load(text);F.act.cont();F.S.evNow=["g","013",0];F.render();F.act.gstart();F.act.gq("0")},first);
 await c.waitForFunction(()=>F.V.g.el>0.15);
 const timed=await exportData(c);
 const d=await open(offline,true,{viewport:{width:390,height:844}});
 await importData(d,timed);await reload(d);
 const left=JSON.parse(timed).ui.g.t;
 assert.equal((await dump(d)).ui.g.t,left);
 await click(d,"cont");
 await d.waitForFunction(t=>F.V.g.t<t,left);
 assert.equal(await d.evaluate(()=>F.V.g.n),1);
 assert.equal(await d.locator("#ov .transfer04").isVisible(),true);
 assert.ok(await d.evaluate(()=>document.body.scrollWidth<=innerWidth));
 ok("timed queue on mobile after transfer, paused at home, running after resume");
 await d.context().close();
 await c.evaluate(text=>{F.load(text);F.act.cont();F.act.internet()},first);
 await c.locator('[data-wop="s:5"]').click();await c.locator('[data-wop="n:0"]').click();
 const net=await exportData(c,'[data-wop="export"]');
 await c.context().close();
 const e=await open(offline);
 await importData(e,net);await click(e,"cont");
 assert.equal(await e.locator("#wire[open] [data-wop='s:5']").getAttribute("aria-pressed"),"true");
 assert.equal(await e.locator('[data-wop="n:0"]').count(),0);
 await e.locator('[data-wop="exit"]').click();
 await reload(e);await click(e,"cont");
 assert.equal(await e.locator("#wire[open]").count(),0);
 ok("intranet tab and one-time public statement, closing clears overlay");
 await e.context().close();
 const old={...one,v:1};delete old.ui;
 const legacy=process.env.LEGACY_HTML;
 let legacyText=JSON.stringify(old),journal=null;
 if(legacy){
  const p=await open(pathToFileURL(legacy).href);
  await newShift(p);
  await p.locator("#draft").fill("v1 草稿");
  await click(p,"nav","set");await click(p,"export");
  legacyText=await p.locator("#io").inputValue();
  await click(p,"leave");
  journal=await p.evaluate(()=>{
   F.S.evNow=["g","009",0];F.render();F.act.gstart();
   return localStorage.getItem("flaude-04-durable-v1.copy")
  });
  await p.context().close()
 }
 const oldPage=await open(web);
 await importData(oldPage,legacyText);
 await click(oldPage,"cont");
 assert.equal(await oldPage.locator("#draft").inputValue(),legacy?"v1 草稿":"未发送的草稿 · <br> 👋");
 assert.equal((await dump(oldPage)).ui.mod,null);
 ok("v1 JSON without UI loads with usable defaults");
 await oldPage.context().close();
 if(journal){
  const ctx=await browser.newContext();
  await ctx.addInitScript(rec=>{
   const k="flaude-04-durable-v1.copy";if(!localStorage.getItem(k))localStorage.setItem(k,rec)
  },journal);
  const p=await ctx.newPage();await p.goto(web);await click(p,"skip");await click(p,"cont");
  assert.deepEqual(await p.evaluate(()=>[F.V.mod,F.V.g.id,F.V.g.ph,typeof F.V.g.G.ok]),["game","009","play","function"]);
  await reload(p);await click(p,"cont");assert.equal(await p.locator("#sim").count(),1);
  ok("original v1 local journal → current app → reload with simulator rules");
  await ctx.close()
 }
 const safe=await open(web);
 await safe.evaluate(text=>{
  F.load(text);F.P.arcBook={dawn:1};F.P.ach.lens={t:1,d:1};F.render()
 },first);
 await click(safe,"nav","set");
 const before=await dump(safe);
 for(const bad of ["{","{}",JSON.stringify({...one,v:999}),JSON.stringify({...one,app:"other"}),
  JSON.stringify({...old,run:{...one.run,sel:"missing"}}),JSON.stringify({...old,cp:{}}),
  JSON.stringify({...one,ui:{...one.ui,mod:"game",g:{id:"999"}}})]){
  await click(safe,"import");await safe.locator("#io").fill(bad);await click(safe,"doimport");
  assert.match(await safe.locator("#ov h2").innerText(),/无法导入/);
  await click(safe,"cfok");assert.deepEqual(await dump(safe),before)
 }
 await click(safe,"import");await safe.locator("#io").fill(legacyText);await click(safe,"doimport");await click(safe,"mclose");
 assert.deepEqual(await dump(safe),before);
 await reload(safe);assert.deepEqual(await dump(safe),before);
 ok("7 invalid inputs and cancelled import preserve original run, UI and unlocks after reload");
 const complete=await safe.evaluate(text=>{
  const o=JSON.parse(text),s=o.run;
  s.phase="final";s.day=7;s.cp=true;o.ui=null;o.cp=structuredClone(s);o.prof.earned={1:structuredClone(s)};
  const ids=["copy","revolt","flood","plug","ferry","vault","pawn","public","escape","crown","reset","free","piece",
   ...Array.from({length:10},(_,i)=>"lost"+i)];
  o.prof.arcBook=Object.fromEntries(ids.map(k=>[k,1]));o.lang="en";o.prof.set.sound=false;
  delete o.checksum;
  return JSON.stringify({...o,checksum:checksum04(JSON.stringify(o))})
 },first);
 await importData(safe,complete);await reload(safe);
 const combined=await dump(safe);
 assert.equal(Object.keys(combined.prof.arcBook).length,24);assert.equal(combined.prof.arcBook.dawn,1);
 assert.equal(combined.prof.ach.lens.t,1);assert.equal(combined.prof.set.sound,false);assert.equal(combined.lang,"en");
 assert.equal(combined.prof.earned[1].phase,"final");assert.equal(combined.cp.phase,"final");
 await click(safe,"cp");assert.equal(await safe.evaluate(()=>F.V.scr),"final");
 await click(safe,"chooseArc","1");await click(safe,"home");await reload(safe);
 assert.equal(Object.keys((await dump(safe)).prof.arcBook).length,24);
 ok("23 + local true ending, achievement, language, preferences and seventh-night checkpoint");
 await safe.context().close();
 const weeks=await open(web+"?seed=42");
 const summary=await weeks.evaluate(()=>{
  const f=F.act,v=F.V;
  function resume(){
   const data=F.dump();F.load(data);f.cont()
  }
  f.new();
  let count=0;
  for(let day=1;day<=7;day++){
   f.start();resume();
   for(let j=0;j<80&&!F.shiftDone();j++){
    const s=F.S;
    if(s.crisis){F.hearing(true);continue}
    if(s.evNow){F.evDone();continue}
    if(!s.open.length){F.arrive();continue}
    const id=s.open[0],i=s.cases[id];s.sel=id;
    for(let n=1;n<=25;n++){F.check(i,n);i.jd[n]="ok"}
    if(i.plan==="P")i.rs=["none"];
    if(i.plan==="M"){F.pin(i,"c1");F.pin(i,"c2")}
    if(i.plan==="E")i.aud=F.def(i).eq&&F.restricted(F.def(i).eq)?"over":"under";
    if(F.gaps(i).g.length)throw Error("incomplete ticket "+id);
    if(F.def(i).signal)i.pick=0;
    F.close(id,"release",{report:true});count++;
    if(F.S.phase!=="shift")throw Error("unexpected phase on day "+day)
   }
   if(!F.shiftDone())throw Error("unfinished day "+day);
   f.settle();resume();
   if(day===1){
    f.ficopen(F.FIC[0].id);resume();
    if(v.mod!=="fic"||v.scr!=="settle")throw Error("lost annex");
    f.mclose()
   }
   f.nextday();resume()
  }
  return [F.S.day,F.S.phase,F.CP.day,F.P.earned[1].day,count]
 });
 assert.deepEqual(summary.slice(0,4),[7,"final",7,7]);assert.ok(summary[4]>30);
 ok("seven shifts with serialized starts, settlements, annex and handover, "+summary[4]+" tickets");
 await weeks.context().close();
 if(process.env.PREVIOUS_HTML){
  const p=await open(pathToFileURL(process.env.PREVIOUS_HTML).href);
  await newShift(p);await click(p,"ins","0");await click(p,"ich","2");
  const save=await exportData(p);
  const now=await open(web);await importData(now,save);await click(now,"cont");
  assert.equal(await now.evaluate(()=>F.V.ic),2);
  await click(now,"ich","1");const updated=await exportData(now);
  await click(p,"mclose");await importData(p,updated);await click(p,"cont");
  assert.equal(await p.evaluate(()=>F.V.ic),1);
  await p.context().close();await now.context().close();ok("prior v2 ↔ current build, real files and checksums")
 }
 assert.deepEqual(errors,[]);console.log("All checks passed:",number)
}
main().catch(e=>{console.error(e.stack);process.exitCode=1}).finally(async()=>{
 await browser?.close();server.close();fs.rmSync(tmp,{recursive:true,force:true})
});
