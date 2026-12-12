/*
 * 結果を画像（グリッド）にする。筐体の表示を意識して、上にプレイヤー情報（アイコン・ネームプレート・フレーム・名前・レート）、
 * その下に新曲枠・旧曲枠（と、選んだときは候補曲）をジャケットの並びで描く。
 * rating.js より先に読み込む。DIFFS / REMOTE / when / fmtNeed は rating.js のものを使う。
 */
const IMG_FONT='"Noto Sans JP","Hiragino Sans","Yu Gothic UI",sans-serif';
const IMG_NUM='"Outfit","Noto Sans JP",sans-serif';

const loadImg=src=>new Promise(res=>{
  if(!src)return res(null);
  const i=new Image();
  i.crossOrigin="anonymous";
  i.onload=()=>res(i);
  i.onerror=()=>res(null);
  i.src=src;
});
function rr(c,x,y,w,h,r){
  c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
}
function fitText(c,text,max){
  if(c.measureText(text).width<=max)return text;
  while(text.length>1&&c.measureText(text+"…").width>max)text=text.slice(0,-1);
  return text+"…";
}
function coverDraw(c,img,x,y,w,h){
  const s=Math.max(w/img.width,h/img.height),sw=w/s,sh=h/s;
  c.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,x,y,w,h);
}
function outlined(c,text,x,y,fill,stroke,lw){
  c.lineJoin="round";c.lineWidth=lw;c.strokeStyle=stroke;c.strokeText(text,x,y);c.fillStyle=fill;c.fillText(text,x,y);
}

// RATING の色（15000 以上は虹、のように、値で変わる）
function ratingTier(v){
  const T=[[15000,"rainbow"],[14500,"platinum"],[14000,"gold"],[13000,"silver"],[12000,"bronze"],[10000,"purple"],[7000,"red"],[4000,"yellow"],[2000,"green"],[1000,"blue"],[0,"white"]];
  return T.find(([min])=>v>=min)[1];
}
function tierFill(c,tier,x,y,w,h){
  const S={
    rainbow:["#ff6b6b","#ffd93d","#6bff95","#4cc9f0","#b388ff"],platinum:["#f6fbff","#bcd7f0","#f6fbff"],gold:["#fff1a8","#e0a82e","#fff1a8"],
    silver:["#f2f4f8","#a7b0c0","#f2f4f8"],bronze:["#f0b48a","#a0602e","#f0b48a"],purple:["#c79bff","#7b3fd1"],red:["#ff8a8a","#d62f2f"],
    yellow:["#fff08a","#e6b800"],green:["#9be88a","#2f9f3a"],blue:["#8fd0ff","#2b7fd6"],white:["#ffffff","#d8dde8"]}[tier];
  const g=c.createLinearGradient(x,y,x+w,y+h);
  S.forEach((col,i)=>g.addColorStop(S.length===1?0:i/(S.length-1),col));
  c.fillStyle=g;
}

function drawHeader(c,W,d,pl,name){
  const PAD=32,top=PAD,H=190,pw=W-PAD*2;
  c.save();rr(c,PAD,top,pw,H,22);c.clip();
  const bg=c.createLinearGradient(PAD,top,PAD+pw,top+H);bg.addColorStop(0,"#1c2a55");bg.addColorStop(1,"#3a2468");
  c.fillStyle=bg;c.fillRect(PAD,top,pw,H);
  if(pl.frame)coverDraw(c,pl.frame,PAD,top,pw,H);
  const shade=c.createLinearGradient(PAD,top,PAD,top+H);shade.addColorStop(0,"#0a0d1a55");shade.addColorStop(1,"#0a0d1aaa");
  c.fillStyle=shade;c.fillRect(PAD,top,pw,H);
  c.restore();
  c.lineWidth=2;c.strokeStyle="#ffffff59";rr(c,PAD+1,top+1,pw-2,H-2,22);c.stroke();

  // アイコン
  const ix=PAD+24,iy=top+24,is=142;
  c.save();rr(c,ix,iy,is,is,22);c.clip();
  if(pl.icon)coverDraw(c,pl.icon,ix,iy,is,is);
  else{c.fillStyle="#2a3566";c.fillRect(ix,iy,is,is);c.fillStyle="#ffffffb3";c.font=`800 64px ${IMG_FONT}`;c.textAlign="center";c.fillText((name||"M").slice(0,1),ix+is/2,iy+is/2+22);c.textAlign="left";}
  c.restore();
  c.lineWidth=5;c.strokeStyle="#fff";rr(c,ix,iy,is,is,22);c.stroke();

  // ネームプレート
  const nx=ix+is+22,ny=iy,nw=Math.min(540,pw-is-310),nh=94;
  c.save();rr(c,nx,ny,nw,nh,16);c.clip();
  if(pl.plate)coverDraw(c,pl.plate,nx,ny,nw,nh);
  else{const g=c.createLinearGradient(nx,ny,nx+nw,ny+nh);g.addColorStop(0,"#ffffff");g.addColorStop(1,"#cfe6ff");c.fillStyle=g;c.fillRect(nx,ny,nw,nh);}
  const label=c.createLinearGradient(nx,ny,nx,ny+nh);label.addColorStop(0,"#00000000");label.addColorStop(1,pl.plate?"#000000aa":"#00000000");
  c.fillStyle=label;c.fillRect(nx,ny,nw,nh);
  c.restore();
  c.lineWidth=3;c.strokeStyle=pl.plate?"#ffffffcc":"#ffffff";rr(c,nx,ny,nw,nh,16);c.stroke();
  const dark=!pl.plate;
  if(pl.title){
    c.font=`700 14px ${IMG_FONT}`;
    const t=fitText(c,pl.title,nw-32),tw=c.measureText(t).width+24;
    c.fillStyle=dark?"#1b2a55cc":"#000000a6";rr(c,nx+14,ny+10,tw,24,12);c.fill();
    c.fillStyle="#fff";c.fillText(t,nx+26,ny+27);
  }
  c.font=`900 36px ${IMG_FONT}`;
  const nm=fitText(c,name||"PLAYER",nw-32);
  if(dark)outlined(c,nm,nx+16,ny+76,"#1b2a55","#ffffff",0);
  else outlined(c,nm,nx+16,ny+76,"#fff","#000000cc",6);

  // RATING の箱
  const rx=nx,ry=ny+nh+14,rw=300,rh=50;
  c.save();rr(c,rx,ry,rw,rh,14);c.clip();
  tierFill(c,ratingTier(d.total),rx,ry,rw,rh);c.fillRect(rx,ry,rw,rh);
  c.fillStyle="#ffffff40";c.fillRect(rx,ry,rw,rh/2);
  c.restore();
  c.lineWidth=3;c.strokeStyle="#ffffffd9";rr(c,rx,ry,rw,rh,14);c.stroke();
  c.font=`800 14px ${IMG_NUM}`;outlined(c,"RATING",rx+16,ry+31,"#fff","#00000099",4);
  c.font=`800 38px ${IMG_NUM}`;c.textAlign="right";outlined(c,String(d.total),rx+rw-18,ry+39,"#fff","#000000b3",6);c.textAlign="left";

  // 右側
  const tx=PAD+pw-24;
  c.textAlign="right";
  c.fillStyle="#ffffffd9";c.font=`500 15px ${IMG_FONT}`;c.fillText("maimai でらっくす",tx,top+38);
  c.font=`700 20px ${IMG_FONT}`;c.fillStyle="#fff";
  c.fillText(`新曲枠　${d.sumNew}`,tx,top+92);c.fillText(`旧曲枠　${d.sumOld}`,tx,top+124);
  c.fillStyle="#ffffffb3";c.font=`500 14px ${IMG_FONT}`;c.fillText(when(d.date),tx,top+160);
  c.textAlign="left";
  return top+H;
}

async function makeImage({d,mode,showCands,player,pname,candMode}){
  try{await Promise.all([document.fonts.load(`700 16px ${IMG_FONT}`),document.fonts.load(`800 16px ${IMG_NUM}`)]);}catch{}
  const sections=[
    {label:`新曲枠（${d.news.length}曲）`,list:d.news},
    ...(showCands&&d.newCands?.length?[{label:"新曲候補枠",list:d.newCands,cand:true}]:[]),
    {label:`旧曲枠（${d.olds.length}曲）`,list:d.olds},
    ...(showCands&&d.oldCands?.length?[{label:"旧曲候補枠",list:d.oldCands,cand:true}]:[])];

  const G=12,PAD=32;
  const L=mode==="title"?{cols:3,w:384,h:66}:mode==="jacket"?{cols:6,w:160,h:160}:{cols:5,w:204,h:284};
  const W=PAD*2+L.cols*L.w+(L.cols-1)*G;
  const HEAD=PAD+190+30,SEC=58;
  const H=HEAD+sections.reduce((t,s)=>t+SEC+Math.ceil(s.list.length/L.cols)*(L.h+G)+18,0)+PAD-8;

  const [icon,plate,frame]=await Promise.all([loadImg(player?.icon),loadImg(player?.plate),loadImg(player?.frame)]);
  const jackets=mode==="title"?[]:await Promise.all(sections.flatMap(s=>s.list).map(r=>loadImg(REMOTE+"jacket/"+r.img)));

  const cv=document.createElement("canvas");cv.width=W;cv.height=H;
  const c=cv.getContext("2d");
  const bg=c.createLinearGradient(0,0,W,H);bg.addColorStop(0,"#0b0d14");bg.addColorStop(1,"#171b33");
  c.fillStyle=bg;c.fillRect(0,0,W,H);
  c.textBaseline="alphabetic";
  drawHeader(c,W,d,{icon,plate,frame,title:player?.title},pname||player?.name||"");

  let y=HEAD,k=0;
  for(const s of sections){
    c.fillStyle="#fff";c.font=`800 22px ${IMG_FONT}`;c.fillText(s.label,PAD,y+28);
    c.fillStyle="#ffffff29";c.fillRect(PAD,y+40,W-PAD*2,1);
    y+=SEC;
    s.list.forEach((r,i)=>{
      const x=PAD+(i%L.cols)*(L.w+G),ty=y+Math.floor(i/L.cols)*(L.h+G);
      const [,label,color]=DIFFS[r.diff];
      const big=s.cand?`必要 ${fmtNeedShort(r.need)}`:String(r.value);
      const sub1=`${r.type} ${label} ${r.c.toFixed(1)}`;
      const sub2=s.cand?(r.cur==null?"未プレイ":`現在 ${r.cur.toFixed(4)}%`):`${r.ach.toFixed(4)}%`;
      const img=mode==="title"?null:jackets[k++];
      const badge=(text,bx,by,size)=>{
        c.font=`800 ${size}px ${IMG_NUM}`;const tw=c.measureText(text).width+16;
        c.fillStyle="#000000c8";rr(c,bx-tw,by,tw,size+10,8);c.fill();
        c.fillStyle="#fff";c.textAlign="right";c.fillText(text,bx-8,by+size+1);c.textAlign="left";
      };
      const numTag=()=>{
        c.font=`800 14px ${IMG_NUM}`;c.fillStyle="#000000b8";rr(c,x+6,ty+6,30,22,6);c.fill();
        c.fillStyle="#fff";c.textAlign="center";c.fillText(String(i+1),x+21,ty+22);c.textAlign="left";
      };
      if(mode==="jacket"){
        c.save();rr(c,x,ty,L.w,L.h,10);c.clip();
        if(img)coverDraw(c,img,x,ty,L.w,L.h);else{c.fillStyle="#222839";c.fillRect(x,ty,L.w,L.h);}
        c.fillStyle=color;c.fillRect(x,ty+L.h-6,L.w,6);
        c.restore();
        numTag();
        badge(big,x+L.w-6,ty+L.h-42,s.cand?14:20);
      }else if(mode==="both"){
        c.fillStyle="#171b2b";rr(c,x,ty,L.w,L.h,10);c.fill();
        c.save();rr(c,x,ty,L.w,L.w,10);c.clip();
        if(img)coverDraw(c,img,x,ty,L.w,L.w);else{c.fillStyle="#222839";c.fillRect(x,ty,L.w,L.w);}
        c.restore();
        c.fillStyle=color;c.fillRect(x,ty+L.w,L.w,4);
        numTag();
        c.fillStyle="#fff";c.font=`700 14px ${IMG_FONT}`;c.fillText(fitText(c,r.name,L.w-16),x+8,ty+L.w+26);
        c.fillStyle="#9aa0b8";c.font=`500 12px ${IMG_FONT}`;c.fillText(sub1,x+8,ty+L.w+45);
        c.fillStyle="#c3c7d6";c.fillText(sub2,x+8,ty+L.w+66);
        c.fillStyle="#fff";c.font=`800 ${s.cand?15:22}px ${IMG_NUM}`;c.textAlign="right";c.fillText(big,x+L.w-8,ty+L.w+66);c.textAlign="left";
      }else{
        c.fillStyle="#171b2b";rr(c,x,ty,L.w,L.h,10);c.fill();
        c.fillStyle=color;c.fillRect(x,ty+8,5,L.h-16);
        c.fillStyle="#6d7390";c.font=`700 12px ${IMG_NUM}`;c.fillText(String(i+1),x+14,ty+20);
        c.fillStyle="#fff";c.font=`700 14px ${IMG_FONT}`;c.fillText(fitText(c,r.name,L.w-130),x+34,ty+27);
        c.fillStyle="#9aa0b8";c.font=`500 12px ${IMG_FONT}`;c.fillText(`${sub1}　${sub2}`,x+34,ty+50);
        c.fillStyle="#fff";c.font=`800 ${s.cand?15:21}px ${IMG_NUM}`;c.textAlign="right";c.fillText(big,x+L.w-12,ty+40);c.textAlign="left";
      }
    });
    y+=Math.ceil(s.list.length/L.cols)*(L.h+G)+18;
  }
  return cv;
}
