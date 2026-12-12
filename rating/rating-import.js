/*
 * maimai NET で実行するブックマークレットの本体です（rating.js が、この関数をコードに変換します）。
 *
 * 守ること（ブックマークとして貼り付けるときに壊れないように）
 *  - 関数の中に、「//」で始まる行コメントを書かない
 *  - 「%」の文字を使わない（ブラウザが URL の文字コードとして読み替えてしまうため）
 *  - 外側の変数は使わず、必要なものは cfg で受け取る
 *
 * cfg = { url: 計算ページのアドレス, contact: {label}, errors: {コード: {title, steps, note}} }
 */
function maitoolBookmarklet(cfg){
  var RO=new URL(cfg.url).origin;
  var ERR=cfg.errors||{};

  function modal(code,detail,action){
    var e=ERR[code]||ERR.unknown||{title:"取り込めませんでした",steps:[]};
    var old=document.getElementById("maitool-modal");
    if(old)old.remove();
    var bg=document.createElement("div");
    bg.id="maitool-modal";
    bg.style.cssText="position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;font-family:'Noto Sans JP','Hiragino Sans','Yu Gothic UI',sans-serif";
    var box=document.createElement("div");
    box.style.cssText="background:#161925;color:#e8eaf2;border:1px solid #4cc9f0;border-radius:16px;max-width:440px;width:100vw;max-height:90vh;overflow:auto;padding:22px;box-sizing:border-box;line-height:1.6;font-size:14px;text-align:left;box-shadow:0 20px 60px #000";
    function add(tag,text,css){
      var n=document.createElement(tag);
      n.textContent=text;
      n.style.cssText=css||"margin:8px 0";
      box.appendChild(n);
      return n;
    }
    add("h2",e.title,"margin:0 0 10px;font-size:18px;color:#fff;line-height:1.4");
    if(detail&&detail!==e.title)add("p",detail,"margin:6px 0;color:#f5a3a3;font-size:13px");
    add("h3","解消方法","margin:14px 0 4px;font-size:13px;color:#4cc9f0");
    var ol=document.createElement("ol");
    ol.style.cssText="margin:0;padding-left:1.4em";
    (e.steps||[]).forEach(function(s){
      var li=document.createElement("li");
      li.textContent=s;
      li.style.cssText="margin:4px 0";
      ol.appendChild(li);
    });
    box.appendChild(ol);
    if(e.note)add("p",e.note,"margin:10px 0 0;color:#a9aec4;font-size:12px");
    var p=document.createElement("p");
    p.style.cssText="margin:14px 0 0;font-size:13px";
    p.appendChild(document.createTextNode("解決しないときは、 "));
    var a=document.createElement("b");
    a.textContent=cfg.contact.label;
    a.style.cssText="color:#4cc9f0";
    p.appendChild(a);
    p.appendChild(document.createTextNode(" までご連絡ください。"));
    box.appendChild(p);
    var row=document.createElement("div");
    row.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px";
    function button(label,primary,fn){
      var b=document.createElement("button");
      b.type="button";
      b.textContent=label;
      b.style.cssText="cursor:pointer;border:0;border-radius:999px;padding:9px 18px;font:700 13px inherit;font-family:inherit;"+(primary?"background:#4cc9f0;color:#06222c":"background:#2a2f45;color:#e8eaf2");
      b.onclick=fn;
      row.appendChild(b);
    }
    if(action)button(action.label,true,function(){window.open(action.url,"_blank","noopener");});
    button("閉じる",false,function(){bg.remove();});
    box.appendChild(row);
    bg.appendChild(box);
    bg.onclick=function(ev){if(ev.target===bg)bg.remove();};
    document.body.appendChild(bg);
  }

  if(location.hostname!=="maimaidx.jp"){
    modal("site",null,{label:"maimai NET を開く",url:"https://maimaidx.jp/maimai-mobile/"});
    return;
  }
  var w=window.open(cfg.url,"maitool_rating");
  if(!w){
    modal("popup");
    return;
  }
  var started=false;
  function send(m){w.postMessage(m,RO);}
  function fail(code,msg){var e=new Error(msg);e.code=code;return e;}

  function icon(box,re){
    var imgs=box.querySelectorAll("img");
    for(var i=0;i<imgs.length;i++){
      var m=(imgs[i].getAttribute("src")||"").match(re);
      if(m)return m[1];
    }
    return null;
  }
  function parse(doc,diff){
    var out=[];
    var backs=doc.querySelectorAll('[class*="_score_back"]');
    for(var i=0;i<backs.length;i++){
      var back=backs[i];
      var box=back.closest(".m_15")||back.parentElement;
      var score=back.querySelector(".music_score_block");
      var name=back.querySelector(".music_name_block");
      if(!name||!score)continue;
      var ach=parseFloat(score.textContent);
      if(!isFinite(ach))continue;
      var kind=icon(box,/music_(dx|standard|utage)[_.]/);
      if(kind==="utage")continue;
      var marks=[].map.call(back.querySelectorAll("img"),function(im){
        var m=(im.getAttribute("src")||"").match(/music_icon_([a-z]+)_/);
        return m?m[1]:null;
      }).filter(Boolean);
      var lvEl=back.querySelector(".music_lv_block");
      out.push({
        name:name.textContent.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,""),
        type:kind==="dx"?"DX":"ST",
        diff:diff,
        lv:lvEl?lvEl.textContent.trim():"",
        ach:ach,
        fc:marks.filter(function(m){return /^(fc|fcp|ap|app)$/.test(m);})[0]||null,
        fs:marks.filter(function(m){return /^(fs|fsp|fdx|fdxp)$/.test(m);})[0]||null,
        rank:marks.filter(function(m){return /^(sssp|sss|ssp|ss|sp|s|aaa|aa|a|bbb|bb|b|c|d)$/.test(m);})[0]||null
      });
    }
    return out;
  }

  function imageData(url){
    return fetch(url,{credentials:"include"}).then(function(r){
      return r.ok?r.blob():null;
    }).then(function(b){
      if(!b||b.size>3000000)return null;
      return new Promise(function(res){
        var f=new FileReader();
        f.onload=function(){res(f.result);};
        f.onerror=function(){res(null);};
        f.readAsDataURL(b);
      });
    }).catch(function(){return null;});
  }
  async function getPlayer(){
    try{
      var res=await fetch("/maimai-mobile/home/",{credentials:"include"});
      if(!res.ok)return null;
      var doc=new DOMParser().parseFromString(await res.text(),"text/html");
      var text=function(sel){
        var n=doc.querySelector(sel);
        return n?n.textContent.replace(/\s+/g," ").trim():"";
      };
      var found={icon:null,plate:null,frame:null};
      var consider=function(src){
        if(!src)return;
        var m=src.match(/\/(icon|plate|frame)\//i);
        if(m&&!found[m[1].toLowerCase()])found[m[1].toLowerCase()]=new URL(src,res.url).href;
      };
      var imgs=doc.querySelectorAll("img[src]");
      for(var i=0;i<imgs.length;i++)consider(imgs[i].getAttribute("src"));
      var styled=doc.querySelectorAll('[style*="url("]');
      for(var j=0;j<styled.length;j++){
        var m=(styled[j].getAttribute("style")||"").match(/url\(["']?([^"')]+)["']?\)/);
        if(m)consider(m[1]);
      }
      var out={
        name:text(".name_block"),
        rating:parseInt(text(".rating_block").replace(/\D/g,""),10)||null,
        title:text(".trophy_block")
      };
      out.icon=found.icon?await imageData(found.icon):null;
      out.plate=found.plate?await imageData(found.plate):null;
      out.frame=found.frame?await imageData(found.frame):null;
      return out;
    }catch(e){
      return null;
    }
  }

  async function run(){
    var all=[];
    for(var d=0;d<=4;d++){
      send({type:"maitool-progress",done:d,total:6});
      var res;
      try{
        res=await fetch("/maimai-mobile/record/musicGenre/search/?genre=99&diff="+d,{credentials:"include"});
      }catch(err){
        throw fail("network","通信に失敗しました");
      }
      if(!res.ok)throw fail("network","取得に失敗しました（"+res.status+"）");
      if(res.url.indexOf("/musicGenre/search")<0)throw fail("login","ログイン画面に移動しました");
      var doc=new DOMParser().parseFromString(await res.text(),"text/html");
      if(doc.querySelector('input[name="segaId"],input[name="password"]'))throw fail("login","ログインが必要です");
      all=all.concat(parse(doc,d));
      await new Promise(function(r){setTimeout(r,800);});
    }
    if(!all.length)throw fail("empty","スコアが1件も見つかりませんでした");
    send({type:"maitool-progress",done:5,total:6});
    var player=await getPlayer();
    send({type:"maitool-scores",scores:all,player:player});
  }

  function onMessage(e){
    if(e.origin!==RO||!e.data||e.data.type!=="maitool-ready"||started)return;
    started=true;
    window.removeEventListener("message",onMessage);
    run().catch(function(err){
      send({type:"maitool-error",code:err.code||"unknown",message:err.message});
      modal(err.code||"unknown",err.message);
    });
  }
  window.addEventListener("message",onMessage);
  setTimeout(function(){
    if(!started)modal("timeout");
  },30000);
}
