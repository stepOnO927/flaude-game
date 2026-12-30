// Chrome, isolated storage. Run after installing Playwright.
const {chromium}=require("playwright"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
(async()=>{
 const browser=await chromium.launch({channel:process.env.PW_CHANNEL||"chrome"});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
 p.on("pageerror",e=>errors.push(String(e)));
 await p.goto(pathToFileURL(path.join(__dirname,"../play.html")).href);
 await p.locator('[data-act="skip"]').click();
 const stats=await p.evaluate(()=>{
  const check=(v,s)=>{if(!v)throw new Error(s)};
  F.P.set.sound=false;
  const start=()=>{F.S=F.newRun(127);F.startDay();F.S.ev=[];F.V.scr="work";F.V.hold=1};
  start();
  const base={id:"test",name:"Sample",cc:"US",plan:"P",msgs:["Hello."],ev:{},hits:[],truth:"ok",note:["",""]};
  for(const x of [{msgs:["Hello。"]},{cc:"CN"},{cc:"TW"},{cc:"HK"},{ev:{3:["Pinyin","h"]}},{ev:{3:["拼音输入法","c"]}},{ev:{2:["zh-CN","h"]}},{ev:{5:["Thanks。","h"]}}]){
   const d=F.assess({...base,...x});check(d.truth==="manual"&&d.hits.includes("region"),JSON.stringify(x))
  }
  for(const x of [{msgs:["3.14."]},{msgs:["您好，您好！"]},{ev:{13:["饺子","h"]}},{ev:{3:["QWERTY","h"]}},{eq:[1,.5]}])check(F.derive({...base,...x})==="ok","false alarm");
  const combo=F.assess({...base,hits:["emperor"],msgs:["A。"],ev:{9:["fraud","v"]}});
  check(combo.truth==="real"&&combo.hits.join()==="emperor,abuse,region","precedence");
  let count=0;
  for(const cid of F.CASE_ORDER){
   const d=F.CASES[cid],actual=F.def({cid,kind:"chat",m:[]});
   check(actual.truth===d.truth,"case "+cid+" "+actual.truth+" vs "+d.truth);
   check(actual.truth==="ok"?!actual.hits.length:actual.hits.length,cid);count++
  }
  let hits=0;
  for(let n=0;n<10000;n++){
   const d=F.gen(String(n)),v=F.def({def:d,kind:"chat",m:[]});
   if(d.msgs.some(x=>x.includes("。"))||["CN","TW","HK"].includes(d.cc)||Object.values(d.ev).some(e=>e[1]==="r")){
    hits++;check(v.truth!=="ok"&&d.hits.includes("region"),"random "+n)
   }
   check(d.truth===v.truth&&v.truth===F.derive(d),"inconsistent "+n)
  }
  check(hits>1000,"bad sample");
  const open=(cid,opt={})=>{
   let i=F.mk("check"+Object.keys(F.S.cases).length,{cid,...opt});
   i.st="open";F.S.sel=i.id;F.S.open.push(i.id);i.m=F.def(i).msgs.map(t=>({w:"u",t}));return i
  };
  let i=open("hello");
  i.m.push({w:"a",t:"OK。"},{w:"s",t:"系统。"});check(F.def(i).truth==="ok","agent text");
  i.m.push({w:"u",t:"再见。"});F.close(i.id,"hold");
  let j=open("hello",{kind:"hold",orig:i.id});j.m=[];
  check(F.close(j.id,"ban").truth==="manual","review");check(F.S.hist.right===1&&!F.S.hist.wrong,"wrong counter");
  let k=open("hello",{kind:"appeal",orig:j.id});k.m=[];check(F.appeal(k.id,"rejS").truth==="manual","appeal");
  start();i=open("steam1");i.rs=["none"];i.jd[3]="ok";F.close(i.id,"ban");
  check(i.sum.truth==="manual"&&!F.S.hist.wrong&&F.S.hist.right===1&&!F.S.ds.wrongPaid,"manual counted wrong");
  check(!F.close(i.id,"ban")&&F.S.hist.right===1,"duplicate");
  i=open("control");check(F.close(i.id,"ban").truth==="ok"&&F.S.hist.wrong===1,"decoy");
  i=open("share1");check(F.close(i.id,"release").truth==="real"&&F.S.hist.missReal===1,"abuse");
  start();F.openGame("013","event");let g=F.V.g;g.q[0]={n:"Old",real:false,t:["句末有一个「。」","One 「。」 at the end"]};F.act.gstart();F.act.gq("1");check(!g.bad,"legacy queue");
  F.V.mod=null;F.V.g=null;
  for(const [cid,act] of [["director","ban"],["michael","ban"],["jp1","release"],["essay","ban"],["control","release"],["emp3","ban"],["equity1","ban"]]){
   start();const j=open(cid);F.close(j.id,act);F.S.sel=j.id;F.render();
   const t=document.querySelector(".sum")?.innerText||"";
   check(t.includes("手册裁定："+(cid==="control"?"未违规":"违规"))&&!t.includes("无辜"),cid+" "+t);
   if(cid==="jp1")check(t.includes("例外放行"),"exception");
   if(cid==="director")check(t.includes("U+3002"),"director proof")
  }
  return {count,hits}
 });
 console.log("PASS",stats,"/ 10000 random cases, verdicts, appeals, UI, queue");assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
