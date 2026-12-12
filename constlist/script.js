const REMOTE="https://raw.githubusercontent.com/zvuc/otoge-db/main/maimai/";
const DIFFS=[["bas","BASIC","#6fe163"],["adv","ADVANCED","#f3ab2a"],["exp","EXPERT","#f35a5a"],["mas","MASTER","#9f50f3"],["remas","Re:MASTER","#fab7e7"]];
const GENRE_COLOR={"maimai":"#ff4a4a","POPS＆アニメ":"#ffce30","niconico＆ボーカロイド":"#00d2ff","東方Project":"#9f50f3","ゲーム＆バラエティ":"#6fe163","オンゲキ＆CHUNITHM":"#305eff"};
const paint=(e,d)=>{const color=DIFFS.find(x=>x[0]===d)[2];e.style.setProperty("--c",color);e.style.setProperty("--fg",d==="remas"?"#4a004a":"#fff");};
const $=s=>document.querySelector(s);
const on=new Set(["mas","remas"]);
let charts=[],shown=[],limit=200,showLevel=false;   // 標準は定数だけを表示

const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e;};
const rank=lv=>parseInt(lv)*2+(String(lv).endsWith("+")?1:0);   // 14 < 14+ < 15
const rankName=r=>Math.floor(r/2)+(r%2?"+":"");
const levelOf=c=>{const t=Math.round(c*10);return Math.floor(t/10)+(t%10>=6?"+":"");};
const num=v=>v==null||v===""||isNaN(v)?null:Number(v);

async function getJSON(url){const r=await fetch(url,{cache:"no-cache"});if(!r.ok)throw new Error(url+" "+r.status);return r.json();}

async function load(){
  // otoge-db は全難易度の元データ。songs フォルダに置いてあればそれを使う
  const source=await getJSON("songs/music-ex.json").catch(()=>getJSON(REMOTE+"data/music-ex.json"));
  // 手元の2つがあれば、MASTER と Re:MASTER はそちらの値を優先する
  const [songs,info]=await Promise.all([getJSON("songs/songs.json").catch(()=>[]),getJSON("songs/songinfo.json").catch(()=>({}))]);
  const mine=new Map(songs.map(s=>[s.name+"|"+s.type,s])), vers={};
  for(const m of source)for(const [p,t] of [["dx_","DX"],["","ST"]]){
    const s=mine.get(m.title+"|"+t);
    if(s&&m[p+"lev_mas"])vers[m.version.slice(0,3)]=s.ver;
  }
  for(const m of source)for(const [p,type] of [["dx_","DX"],["","ST"]]){
    const key=m.title+"|"+type, s=mine.get(key), i=info[key]||{};
    const song={title:m.title,kana:m.title_kana||m.title,type,artist:i.a||m.artist,genre:m.catcode,bpm:i.b??m.bpm,
      img:m.image_url,date:m.date_added,ver:s?.ver||vers[m.version.slice(0,3)],charts:[]};
    for(const [d] of DIFFS){
      const k=p+"lev_"+d; if(!m[k])continue;
      const short={mas:"mas",remas:"rem"}[d], local=(i.s||{})[short]||{};
      const c=(d==="mas"?s?.c:d==="remas"?s?.rc:null)??num(m[k+"_i"]);
      const notes=["tap","hold","slide","touch","break",""].map((n,x)=>local.n?.[x]??num(m[k+"_notes"+(n&&"_"+n)]));
      const chart={song,d,c,lv:c==null?m[k]:levelOf(c),designer:local.d||m[k+"_designer"],notes};
      song.charts.push(chart);charts.push(chart);
    }
  }
  const ranks=[...new Set(charts.map(c=>rank(c.lv)))].sort((a,b)=>a-b);
  for(const r of ranks){$("#min").add(new Option(rankName(r),r));$("#max").add(new Option(rankName(r),r));}
  $("#max").value=ranks.at(-1);
  const cs=[...new Set(charts.map(c=>c.c).filter(v=>v!=null))].sort((a,b)=>a-b);
  for(const v of cs){$("#cmin").add(new Option(v.toFixed(1),v));$("#cmax").add(new Option(v.toFixed(1),v));}
  $("#cmax").value=cs.at(-1);
  update();
}

function update(){
  const q=$("#q").value.toLowerCase(), lo=+$("#min").value, hi=+$("#max").value, clo=Math.min($("#cmin").value,$("#cmax").value), chi=Math.max($("#cmin").value,$("#cmax").value);
  const [by,dir]=$("#sort").value.split(",");
  const byName=(a,b)=>a.song.kana.localeCompare(b.song.kana,"ja",{numeric:true});
  const value=c=>c.c??parseInt(c.lv)+(c.lv.endsWith("+")?0.6:0);
  shown=charts.filter(c=>on.has(c.d)&&rank(c.lv)>=Math.min(lo,hi)&&rank(c.lv)<=Math.max(lo,hi)
    &&(c.c==null||(c.c>=clo-1e-9&&c.c<=chi+1e-9))
    &&(!q||[c.song.title,c.song.artist,c.designer].join("\n").toLowerCase().includes(q)));
  shown.sort((a,b)=>by==="name"?dir*byName(a,b):dir*(value(a)-value(b))||byName(a,b));
  limit=200;draw();
}
const jacket=song=>el("img",{src:REMOTE+"jacket/"+song.img,alt:song.title,loading:"lazy"});
function draw(){
  $("#count").textContent=shown.length+"譜面";
  const grouped=$("#sort").value.startsWith("c,"), total={};
  const gk=c=>showLevel||c.c==null?c.lv:c.c.toFixed(1);   // 見出しも表示に合わせる
  for(const c of shown)total[gk(c)]=(total[gk(c)]||0)+1;
  let last;
  $("#list").replaceChildren(...shown.slice(0,limit).flatMap(c=>{
    const head=grouped&&gk(c)!==last?[el("h2",{className:"head"},(showLevel?"Lv ":"")+gk(c),el("small",{textContent:total[gk(c)]+"譜面"}))]:[];
    last=gk(c);
    const label=DIFFS.find(x=>x[0]===c.d)[1], s=c.song;
    const type=()=>el("span",{className:"type "+s.type.toLowerCase(),textContent:s.type==="DX"?"DX":"STD"});
    const b=el("button",{className:"card",title:s.title+" "+label,onclick:()=>detail(c)},
      el("span",{className:"jk"},jacket(s),type()),
      el("span",{className:"info"},type(),el("span",{className:"t",textContent:s.title}),el("span",{className:"a",textContent:s.artist||""})));
    paint(b,c.d);
    b.style.setProperty("--bg-img",`url("${REMOTE}jacket/${s.img}")`);
    return [...head,b];
  }));
  $("#more").hidden=shown.length<=limit;
}
function diffButton(d,pressed,onclick){
  const label=DIFFS.find(x=>x[0]===d)[1];
  const b=el("button",{className:"btn",type:"button",textContent:label,onclick});
  paint(b,d);b.setAttribute("aria-pressed",pressed);return b;
}
function detail(c){
  const s=c.song;
  const rows=(list)=>el("table",{},...list.map(([k,v])=>el("tr",{},el("th",{textContent:k}),el("td",{textContent:v??"-"}))));
  const names=["TAP","HOLD","SLIDE","TOUCH","BREAK","合計"];
  $("#dlg").replaceChildren(
    jacket(s),el("h2",{textContent:s.title}),
    el("div",{className:"genre",textContent:s.genre||"-",style:"--g:"+(GENRE_COLOR[s.genre]||"#555")}),
    rows([["アーティスト",s.artist],["種類",s.type],["BPM",s.bpm],["バージョン",s.ver],["追加日",s.date]]),
    el("div",{className:"bar"},...s.charts.map(x=>diffButton(x.d,x===c,()=>detail(x)))),
    rows([["レベル",c.lv],["定数",c.c?.toFixed(1)],["譜面作者",c.designer],...names.map((n,i)=>[n,c.notes[i]])]),
    el("button",{className:"btn",textContent:"閉じる",onclick:()=>$("#dlg").close()}));
  if(!$("#dlg").open)$("#dlg").showModal();
}

for(const [d] of DIFFS){
  $("#diffs").append(diffButton(d,on.has(d),e=>{
    on.has(d)?on.delete(d):on.add(d);
    e.target.setAttribute("aria-pressed",on.has(d));update();
  }));
}
for(const id of ["#q","#sort","#min","#max","#cmin","#cmax"])$(id).oninput=update;
let size=84;
for(const [id,step] of [["#smaller",-12],["#bigger",12]])$(id).onclick=()=>{
  size=Math.max(48,Math.min(200,size+step));
  document.documentElement.style.setProperty("--jacket",size+"px");
};
$("#typeToggle").onclick=e=>{
  const hide=$("#list").classList.toggle("hide-type");
  e.target.setAttribute("aria-pressed",!hide);
};
$("#lvToggle").onclick=e=>{showLevel=!showLevel;e.target.setAttribute("aria-pressed",showLevel);draw();};
for(const b of document.querySelectorAll("#views .btn"))b.onclick=()=>{
  for(const x of document.querySelectorAll("#views .btn"))x.setAttribute("aria-pressed",x===b);
  const hide=$("#list").classList.contains("hide-type");
  $("#list").className=b.dataset.v+"-mode"+(hide?" hide-type":"");draw();
};
$("#top").onclick=()=>scrollTo({top:0,behavior:"smooth"});
$("#more").onclick=()=>{
  const from=limit;limit+=200;
  const y=scrollY;draw();scrollTo(0,y);
  [...document.querySelectorAll(".card")].slice(0,from).forEach(e=>e.style.animation="none");
};
new IntersectionObserver(([e])=>{if(e.isIntersecting&&!$("#more").hidden)$("#more").click();},{rootMargin:"400px"}).observe($("#more"));
const showTop=()=>$("#top").hidden=scrollY<400;
addEventListener("scroll",showTop,{passive:true});showTop();
$("#dlg").onclick=e=>{if(e.target===$("#dlg"))$("#dlg").close();};
load().catch(e=>$("#count").textContent="読み込めませんでした："+e.message);
