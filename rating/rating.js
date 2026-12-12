const REMOTE="https://raw.githubusercontent.com/zvuc/otoge-db/main/maimai/";
const $=s=>document.querySelector(s);
const DIFFS=[["bas","BASIC","#6fe163"],["adv","ADVANCED","#f3ab2a"],["exp","EXPERT","#f35a5a"],["mas","MASTER","#9f50f3"],["remas","Re:MASTER","#fab7e7"]];
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e;};
const getJSON=async u=>{const r=await fetch(u,{cache:"no-cache"});if(!r.ok)throw new Error(u+" "+r.status);return r.json();};

// 連絡先（ポップアップとREADMEに表示される）。変えるときは、ここだけ直してください
const CONTACT={label:"@aidvrks"};
// 枠の曲数
const SLOTS={new:15,old:35};

// ---- レートの計算 ----
// 達成率の下限 → 係数（×10 の整数）。上から順に見て、最初に当てはまったもの
const FACTORS=[[1005000,224],[1004999,222],[1000000,216],[999999,214],[995000,211],[990000,208],[989999,206],
  [980000,203],[970000,200],[969999,176],[940000,168],[900000,152],[800000,136],[799999,128],[750000,120],
  [700000,112],[600000,96],[500000,80],[400000,64],[300000,48],[200000,32],[100000,16],[0,0]];
// 1曲のレート = 定数 × 達成率(100.5%まで) × 係数、小数切り捨て。小数の誤差を避けるため整数で計算する
function singleRating(constant,ach){
  const a=Math.min(Math.round(ach*10000),1005000);
  const f=FACTORS.find(([min])=>a>=min)[1];
  return Math.floor(Math.round(constant*10)*a*f/1e8);
}
// 「border より高いレート」にするのに必要な、いちばん低い達成率。100.5% でも届かないときは null
function needAch(c,border){
  if(singleRating(c,100.5)<=border)return null;
  let lo=0,hi=1005000;
  while(lo<hi){const mid=(lo+hi)>>1;if(singleRating(c,mid/10000)>border)hi=mid;else lo=mid+1;}
  return lo/10000;
}
const fmtNeed=n=>n.toFixed(4)+"%";
const fmtNeedShort=n=>Math.min(100.5,Math.ceil(n*100)/100).toFixed(2)+"%";   // 切り上げて、表示の値で必ず届くようにする
const when=iso=>new Date(iso).toLocaleString("ja-JP",{year:"numeric",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});

// ---- 楽曲データ ----
let scores=[],consts=new Map(),verOf=new Map(),versions=[];
async function loadMaster(){
  const [source,mine]=await Promise.all([
    getJSON("../constlist/songs/music-ex.json").catch(()=>getJSON(REMOTE+"data/music-ex.json")),
    getJSON("../constlist/songs/songs.json").catch(()=>[])]);
  const local=new Map(mine.map(s=>[s.name+"|"+s.type,s]));
  for(const m of source)for(const [p,type] of [["dx_","DX"],["","ST"]]){
    const key=m.title+"|"+type,s=local.get(key);
    ["bas","adv","exp","mas","remas"].forEach((d,i)=>{
      if(!m[p+"lev_"+d])return;
      const c=(d==="mas"?s?.c:d==="remas"?s?.rc:null)??parseFloat(m[p+"lev_"+d+"_i"]);
      if(isFinite(c))consts.set(key+"|"+i,{name:m.title,type,diff:i,c,img:m.image_url});
    });
    verOf.set(key,s?.ver||"不明");
  }
  // 追加日の新しい順にバージョンを並べる（songs.json がある場合）
  const latest={};
  for(const s of mine)latest[s.ver]=Math.max(latest[s.ver]||0,s.d);
  versions=Object.keys(latest).sort((a,b)=>latest[b]-latest[a]);
}
let newVersions=new Set();
function pickVersions(){
  // gamerch の定義: 新曲枠 = 最新バージョンと、その1つ前のバージョンに追加された譜面
  newVersions=new Set(versions.slice(0,2));
  $("#newvers").textContent=versions.length
    ?[...newVersions].map(v=>v.replace("maimai でらっくす ","")).join("・")
    :"songs/songs.json がないため、新曲を判定できません（すべて旧曲として計算します）";
}

// ---- 設定（このブラウザに覚えておく） ----
const SKEY="maitool_rating_settings_v1";
const settings={mode:"both",showCands:true,cmode:"near",ccount:10,unplayed:true,pname:""};
try{Object.assign(settings,JSON.parse(localStorage.getItem(SKEY))||{});}catch{}
if(!["both","jacket","title"].includes(settings.mode))settings.mode="both";
if(!["near","random"].includes(settings.cmode))settings.cmode="near";
const saveSettings=()=>{try{localStorage.setItem(SKEY,JSON.stringify(settings));}catch{}};

// プレイヤー情報（アイコン・ネームプレート・フレーム）。画像出力に使うので、最新のものを覚えておく
const PKEY="maitool_player_v1";
let player=null;
try{player=JSON.parse(localStorage.getItem(PKEY));}catch{}
function cleanPlayer(p){
  if(!p||typeof p!=="object")return null;
  const img=v=>typeof v==="string"&&/^data:image\/(png|jpeg|gif|webp);base64,/.test(v)&&v.length<4e6?v:null;
  const str=(v,n)=>typeof v==="string"?v.slice(0,n):"";
  const out={name:str(p.name,40),title:str(p.title,80),icon:img(p.icon),plate:img(p.plate),frame:img(p.frame)};
  return out.name||out.icon||out.plate||out.frame?out:null;
}
function storePlayer(p){
  player=p;
  try{localStorage.setItem(PKEY,JSON.stringify(p));}
  catch{try{localStorage.setItem(PKEY,JSON.stringify({...p,plate:null,frame:null}));}catch{}}
}

// ---- 計算 ----
let current=null,viewData=null,live=null;
const keyOf=r=>r.name+"|"+r.type+"|"+r.diff;
const slim=l=>l.map(r=>({name:r.name,type:r.type,diff:r.diff,c:r.c,ach:r.ach,value:r.value,img:r.img}));

function calc(){
  const rows=[],missing=[];
  for(const s of scores){
    if(s.name==="")s.name="　";   // 全角スペースだけの曲名の補正
    const key=s.name+"|"+s.type, info=consts.get(key+"|"+s.diff);
    if(!info){missing.push(s);continue;}
    rows.push({...s,...info,value:singleRating(info.c,s.ach),isNew:newVersions.has(verOf.get(key))});
  }
  const part=isNew=>{
    const all=rows.filter(r=>r.isNew===isNew).sort((a,b)=>b.value-a.value||b.c-a.c);
    const k=isNew?SLOTS.new:SLOTS.old, list=all.slice(0,k);
    return {list,border:list.length>=k?list[k-1].value:0,inSlot:new Set(list.map(keyOf))};
  };
  const N=part(true),O=part(false);
  const sum=l=>l.reduce((t,r)=>t+r.value,0);
  live={N,O,played:new Map(rows.map(r=>[keyOf(r),r]))};
  current={date:new Date().toISOString(),total:sum(N.list)+sum(O.list),sumNew:sum(N.list),sumOld:sum(O.list),
    news:slim(N.list),olds:slim(O.list),newCands:[],oldCands:[]};
  pickCands();
  render(current,true);
  $("#howto").open=false;
  $("#status").textContent=`maimai NET から${scores.length}譜面を取り込みました`+(missing.length?`（定数が見つからない譜面: ${missing.length}）`:"");
  $("#missing").hidden=!missing.length;
  $("#missing").replaceChildren(...(missing.length?[el("h2",{className:"head",textContent:"定数が見つからなかった譜面"}),
    ...missing.map(m=>el("div",{className:"s",textContent:`${m.name}（${m.type} ${DIFFS[m.diff][1]} Lv${m.lv} ${m.ach.toFixed(4)}%）`}))]:[]));
}

// ---- 候補曲：今の枠の最下位より、レートを上げられる譜面 ----
function candidatePool(P,isNew){
  const pool=[];
  for(const [k,info] of consts){
    if(newVersions.has(verOf.get(info.name+"|"+info.type))!==isNew)continue;
    if(P.inSlot.has(k))continue;
    const mine=live.played.get(k);
    if(!mine&&!settings.unplayed)continue;
    const need=needAch(info.c,P.border);
    if(need==null)continue;
    pool.push({name:info.name,type:info.type,diff:info.diff,c:info.c,img:info.img,cur:mine?mine.ach:null,need});
  }
  return pool;
}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function pickFrom(pool,n){
  if(settings.cmode==="random")return shuffle(pool).slice(0,n);
  // 惜しい順: いまの記録から、必要な達成率までの差が小さい順
  const gap=r=>r.need-(r.cur??0);
  return pool.slice().sort((a,b)=>gap(a)-gap(b)||b.c-a.c).slice(0,n);
}
function pickCands(){
  if(!live||!current)return;
  current.newCands=pickFrom(candidatePool(live.N,true),settings.ccount);
  current.oldCands=pickFrom(candidatePool(live.O,false),settings.ccount);
  current.candBorder={new:live.N.border,old:live.O.border};
}

// ---- 表示（ジャケット+曲名 / ジャケットのみ / 曲名のみ） ----
function listView(list,opt={}){
  if(!list||!list.length)return el("p",{className:"empty",textContent:opt.cand?"該当する曲はありません。":"該当する曲はありません。"});
  return settings.mode==="jacket"?jacketGrid(list,opt):table(list,opt);
}
function table(list,opt){
  const showJ=settings.mode==="both";
  const head=["#",...(showJ?[""]:[]),"曲名","難易度","定数",...(opt.cand?["現在","必要な達成率","あと"]:["達成率","レート"])];
  return el("table",{className:"rtable"},
    el("thead",{},el("tr",{},...head.map(t=>el("th",{textContent:t})))),
    el("tbody",{},...list.map((r,i)=>{
      const [,label,color]=DIFFS[r.diff];
      const chip=el("span",{className:"chip",textContent:label});chip.style.setProperty("--c",color);
      const cells=[el("td",{className:"n",textContent:i+1})];
      if(showJ)cells.push(el("td",{},el("img",{src:REMOTE+"jacket/"+r.img,alt:"",loading:"lazy"})));
      cells.push(el("td",{className:"t",textContent:r.name},el("small",{textContent:r.type})),el("td",{},chip),
        el("td",{className:"num",textContent:r.c.toFixed(1)}));
      if(opt.cand)cells.push(
        el("td",{className:"num",textContent:r.cur==null?"未プレイ":r.cur.toFixed(4)+"%"}),
        el("td",{className:"num v",textContent:fmtNeed(r.need)}),
        el("td",{className:"num",textContent:r.cur==null?"-":"+"+(r.need-r.cur).toFixed(4)}));
      else cells.push(el("td",{className:"num",textContent:r.ach.toFixed(4)+"%"}),el("td",{className:"num v",textContent:r.value}));
      return el("tr",{},...cells);
    })));
}
function jacketGrid(list,opt){
  return el("div",{className:"jgrid"},...list.map((r,i)=>{
    const [,label,color]=DIFFS[r.diff];
    const tip=opt.cand
      ?`${r.name}\n${r.type} ${label} ${r.c.toFixed(1)}\n現在 ${r.cur==null?"未プレイ":r.cur.toFixed(4)+"%"}　必要 ${fmtNeed(r.need)}`
      :`${r.name}\n${r.type} ${label} ${r.c.toFixed(1)}\n${r.ach.toFixed(4)}%　レート ${r.value}`;
    const t=el("div",{className:"jtile",title:tip},
      el("img",{src:REMOTE+"jacket/"+r.img,alt:r.name,loading:"lazy"}),
      el("span",{className:"jn",textContent:i+1}),el("span",{className:"jt",textContent:r.type}),
      el("span",{className:"jv",textContent:opt.cand?fmtNeedShort(r.need):r.value}));
    t.style.setProperty("--c",color);return t;
  }));
}
function drawLists(d){
  const showC=settings.showCands&&(d.newCands||d.oldCands);
  $("#listNew").replaceChildren(listView(d.news));$("#listOld").replaceChildren(listView(d.olds));
  $("#candNew").replaceChildren(listView(d.newCands,{cand:true}));$("#candOld").replaceChildren(listView(d.oldCands,{cand:true}));
  for(const n of document.querySelectorAll("[data-cand]"))n.hidden=!showC;
  const b=d.candBorder;
  for(const x of document.querySelectorAll("[data-mode]"))x.setAttribute("aria-pressed",x.dataset.mode===settings.mode);
}
function syncControls(liveView){
  $("#showCands").checked=settings.showCands;
  $("#unplayed").checked=settings.unplayed;
  $("#candCount").value=String(settings.ccount);
  for(const x of document.querySelectorAll("[data-cmode]"))x.setAttribute("aria-pressed",x.dataset.cmode===settings.cmode);
  $("#candBar").classList.toggle("off",!settings.showCands);
  for(const n of document.querySelectorAll(".candopts button,.candopts select,.candopts input"))n.disabled=!settings.showCands||!liveView;
  $("#reroll").hidden=settings.cmode!=="random";
}
function render(d,isLive){
  viewData=d;
  $("#result").hidden=false;
  $("#total").textContent=d.total;$("#sumNew").textContent=d.sumNew;$("#sumOld").textContent=d.sumOld;
  drawLists(d);syncControls(isLive);
  const v=$("#viewing");v.hidden=isLive;
  if(!isLive){
    v.replaceChildren(`保存した記録（${when(d.date)}）を表示中です。`,el("button",{className:"btn",type:"button",textContent:"最新の取り込みに戻る",
      onclick:()=>current?render(current,true):($("#result").hidden=true)}));
  }
  $("#save").hidden=!isLive;$("#save").disabled=false;
  $("#saveNote").textContent=isLive?"":"";
}
for(const b of document.querySelectorAll("[data-mode]"))b.onclick=()=>{
  settings.mode=b.dataset.mode;saveSettings();if(viewData)drawLists(viewData);
};
for(const b of document.querySelectorAll("[data-cmode]"))b.onclick=()=>{
  settings.cmode=b.dataset.cmode;saveSettings();pickCands();if(viewData===current)render(current,true);else syncControls(false);
};
$("#showCands").onchange=e=>{settings.showCands=e.target.checked;saveSettings();if(viewData)drawLists(viewData);syncControls(viewData===current);};
$("#unplayed").onchange=e=>{settings.unplayed=e.target.checked;saveSettings();pickCands();if(viewData===current)render(current,true);};
$("#candCount").onchange=e=>{settings.ccount=+e.target.value;saveSettings();pickCands();if(viewData===current)render(current,true);};
$("#reroll").onclick=()=>{pickCands();if(viewData===current)render(current,true);};
$("#pname").value=settings.pname||player?.name||"";
$("#pname").oninput=e=>{settings.pname=e.target.value;saveSettings();};
syncControls(true);
for(const x of document.querySelectorAll("[data-mode]"))x.setAttribute("aria-pressed",x.dataset.mode===settings.mode);

// ---- 画像として出力（グリッド） ----
let imgUrl=null;
$("#makeImg").onclick=async()=>{
  if(!viewData)return;
  const note=$("#imgNote");note.textContent="画像を作成中…";$("#makeImg").disabled=true;
  try{
    const cv=await makeImage({d:viewData,mode:settings.mode,showCands:settings.showCands,player,pname:$("#pname").value.trim(),candMode:settings.cmode});
    const blob=await new Promise((res,rej)=>cv.toBlob(b=>b?res(b):rej(new Error("画像を作れませんでした")),"image/png"));
    if(imgUrl)URL.revokeObjectURL(imgUrl);
    imgUrl=URL.createObjectURL(blob);
    $("#imgPreview").src=imgUrl;
    $("#imgDownload").href=imgUrl;
    $("#imgDownload").download=`maimai-rating-${new Date(viewData.date).toISOString().slice(0,10)}.png`;
    $("#imgdlg").showModal();note.textContent="";
  }catch(e){note.textContent="画像を作れませんでした："+e.message;}
  $("#makeImg").disabled=false;
};
$("#imgClose").onclick=()=>$("#imgdlg").close();
$("#imgdlg").onclick=e=>{if(e.target===$("#imgdlg"))$("#imgdlg").close();};

// ---- 履歴（このブラウザの localStorage に保存） ----
const KEY="maitool_rating_history_v1";
function loadHistory(){try{return JSON.parse(localStorage.getItem(KEY))||[];}catch{return [];}}
function saveHistory(list){try{localStorage.setItem(KEY,JSON.stringify(list));return true;}catch{return false;}}
function drawHistory(){
  const list=loadHistory().sort((a,b)=>b.date.localeCompare(a.date));
  if(!list.length){$("#history").replaceChildren(el("p",{className:"empty",textContent:"まだ保存した記録はありません。"}));return;}
  $("#history").replaceChildren(el("table",{className:"rtable"},
    el("thead",{},el("tr",{},...["日時","RATING","前回比","新曲枠","旧曲枠",""].map(t=>el("th",{textContent:t})))),
    el("tbody",{},...list.map((d,i)=>{
      const prev=list[i+1],diff=prev?d.total-prev.total:null;
      return el("tr",{},el("td",{textContent:when(d.date)}),
        el("td",{className:"num v",textContent:d.total}),
        el("td",{className:"num "+(diff>0?"up":diff<0?"down":""),textContent:diff==null?"-":(diff>0?"+":"")+diff}),
        el("td",{className:"num",textContent:d.sumNew}),el("td",{className:"num",textContent:d.sumOld}),
        el("td",{className:"acts"},
          el("button",{className:"btn",type:"button",textContent:"表示",onclick:()=>{render(d,false);scrollTo({top:0,behavior:"smooth"});}}),
          el("button",{className:"btn",type:"button",textContent:"削除",onclick:()=>{
            if(!confirm(when(d.date)+" の記録を削除しますか？"))return;
            saveHistory(loadHistory().filter(x=>x.date!==d.date));drawHistory();}})));
    }))));
}
$("#save").onclick=()=>{
  if(!current)return;
  const list=loadHistory();list.push({...current,date:new Date().toISOString()});   // 保存した日時を記録（候補曲も、表示のまま残す）
  if(saveHistory(list)){$("#saveNote").textContent="保存しました。";$("#save").disabled=true;drawHistory();}
  else $("#saveNote").textContent="保存できませんでした（ブラウザの設定で保存が禁止されている可能性があります）。";
};
drawHistory();

// ---- 取り込めなかったときのポップアップ（ブックマークレット側にも同じ内容を渡します） ----
const ERRORS={
  site:{title:"maimai NET のページで押してください",
    steps:["ブラウザで maimai NET（https://maimaidx.jp/）を開き、SEGA ID でログインする","ログインしたあと、そのページで、もう一度このブックマークを押す"],
    note:"別のサイトで押すと、スコアを読み取れません。"},
  popup:{title:"ポップアップがブロックされました",
    steps:["アドレスバーの近くに出ているブロックの表示から、maimai NET のポップアップを許可する","許可したあと、もう一度ブックマークを押す"]},
  timeout:{title:"計算ページと通信できませんでした",
    steps:["「レート計算」のページが開いているか確認する（閉じたときは、もう一度ブックマークを押す）","しばらくしてから、もう一度ブックマークを押す"]},
  login:{title:"maimai NET にログインできていません",
    steps:["https://maimaidx.jp/ を開き、SEGA ID でログインする","ログイン後、「楽曲スコア」のページが表示されることを確認する","もう一度、maimai NET のページでブックマークを押す"],
    note:"メンテナンス中は、ログインできないことがあります。時間をおいて試してください。"},
  network:{title:"maimai NET と通信できませんでした",
    steps:["ネットの接続を確認する","しばらくしてから、もう一度ブックマークを押す","maimai NET が、メンテナンス中でないか確認する"]},
  empty:{title:"スコアが見つかりませんでした",
    steps:["maimai NET の「楽曲スコア」のページで、スコアが表示されるか確認する","表示されるのに取り込めないときは、maimai NET のページの作りが変わった可能性があります。下の連絡先までお知らせください"]},
  format:{title:"受け取ったデータの形が正しくありません",
    steps:["ページを再読み込みして、もう一度ブックマークを押す","それでも直らないときは、下の連絡先までお知らせください"]},
  data:{title:"楽曲データを読み込めませんでした",
    steps:["ネットの接続を確認する","ページを再読み込みする","このサイトを自分で公開しているときは、constlist/songs フォルダのファイルの場所を確認する"]},
  unknown:{title:"取り込めませんでした",
    steps:["maimai NET（maimaidx.jp）にログインしたページで、もう一度ブックマークを押す","それでも直らないときは、下の連絡先までお知らせください"]}
};
function showError(code,message){
  const e=ERRORS[code]||ERRORS.unknown, dlg=$("#errdlg");
  dlg.replaceChildren(
    el("h2",{id:"errttl",textContent:e.title}),
    ...(message&&message!==e.title?[el("p",{className:"errmsg",textContent:message})]:[]),
    el("h3",{className:"sub",textContent:"解消方法"}),
    el("ol",{},...e.steps.map(s=>el("li",{textContent:s}))),
    ...(e.note?[el("p",{className:"subnote",textContent:e.note})]:[]),
    el("p",{className:"contact"},"解決しないときは、 ",el("b",{textContent:CONTACT.label})," までご連絡ください。"),
    el("button",{className:"btn",type:"button",textContent:"閉じる",onclick:()=>dlg.close()}));
  if(!dlg.open)dlg.showModal();
  $("#status").textContent="取り込めませんでした："+e.title;
}
$("#errdlg").onclick=e=>{if(e.target===$("#errdlg"))$("#errdlg").close();};

// ---- maimai NET から直接受け取る（ファイルは使わない） ----
const NET_ORIGIN="https://maimaidx.jp";
addEventListener("message",e=>{
  if(e.origin!==NET_ORIGIN||!e.data)return;
  const m=e.data;
  if(m.type==="maitool-progress")$("#status").textContent=`maimai NET から取り込み中… (${Math.min(m.done+1,m.total)}/${m.total})`;
  if(m.type==="maitool-error")showError(m.code,m.message);
  if(m.type==="maitool-scores"){
    if(!Array.isArray(m.scores)||m.scores.some(s=>typeof s?.name!=="string"||!isFinite(s.ach)||!(s.diff>=0&&s.diff<=4))){
      showError("format");return;
    }
    scores=m.scores;
    const p=cleanPlayer(m.player);
    if(p){storePlayer(p);if(p.name){settings.pname=p.name;$("#pname").value=p.name;saveSettings();}}
    ready.then(calc);
  }
});
const ready=loadMaster().then(pickVersions).catch(e=>{showError("data",e.message);throw e;});
// 楽曲データの準備ができたら、取り込み元（maimai NET のタブ）に知らせる
ready.then(()=>{if(opener)opener.postMessage({type:"maitool-ready"},NET_ORIGIN);}).catch(()=>{});

// ---- ブックマークレットの作成とコピー ----
{
  const url=location.origin+location.pathname.replace(/[^/]*$/,"rating.html");
  const body=maitoolBookmarklet.toString().replace(/\s*\n\s*/g," ").trim();
  const code="javascript:("+body+")("+JSON.stringify({url,contact:CONTACT,errors:ERRORS})+");";
  $("#codebox").value=code;
  // 同期のまま選択してコピーする方法を先に試す（スマホでは、タップした直後でないとコピーできないため）。だめなら clipboard を使う
  async function copyText(t){
    const ta=el("textarea",{value:t,readOnly:true});
    ta.style.cssText="position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
    document.body.append(ta);ta.focus();ta.select();ta.setSelectionRange(0,t.length);
    let ok=false;try{ok=document.execCommand("copy");}catch{}
    ta.remove();
    if(ok)return true;
    try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(t);return true;}}catch{}
    return false;
  }
  const btn=$("#copy");let timer;
  async function doCopy(){
    const ok=await copyText(code);
    btn.textContent=ok?"コピーしました ✓":"コピーできませんでした";
    $("#copyNote").textContent=ok?"コピーしました。次は、ブックマークのURL欄に貼り付けてください。"
      :"自動でコピーできませんでした。下に表示したコードをタップして、コピーしてください。";
    if(!ok){$("#codeDetails").open=true;$("#codebox").setSelectionRange(0,code.length);}
    clearTimeout(timer);timer=setTimeout(()=>{btn.textContent="コードをコピー";},2500);
    return ok;
  }
  btn.onclick=doCopy;
  const box=$("#codebox");
  box.onclick=box.onfocus=async()=>{box.setSelectionRange(0,box.value.length);};
  box.addEventListener("click",()=>doCopy());
}
