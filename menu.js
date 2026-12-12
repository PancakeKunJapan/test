/* 全ページ共通のハンバーガーメニュー。このファイルの場所を基準にリンクを作るので、どの階層のページからでも同じように使えます。 */
(function(){
  var base=document.currentScript.src;
  var pages=[
    {path:"index.html",name:"ロビー",note:"トップページ"},
    {path:"constlist/constlist.html",name:"定数表",note:"全譜面の定数・詳細"},
    {path:"rating/rating.html",name:"レート計算",note:"スコアからRATINGを計算"}
  ];
  var here=location.pathname.replace(/\/index\.html$/,"/");
  var btn=document.createElement("button");
  btn.id="navbtn";btn.type="button";btn.setAttribute("aria-label","メニュー");btn.setAttribute("aria-expanded","false");btn.setAttribute("aria-controls","navmenu");
  btn.innerHTML="<i></i><i></i><i></i>";
  var menu=document.createElement("nav");
  menu.id="navmenu";menu.setAttribute("aria-label","ページ移動");
  pages.forEach(function(p){
    var a=document.createElement("a"),url=new URL(p.path,base);
    a.href=url.href;
    var label=document.createElement("span");label.textContent=p.name;
    var note=document.createElement("small");note.textContent=p.note;label.appendChild(note);a.appendChild(label);
    if(url.pathname===here||url.pathname===location.pathname)a.setAttribute("aria-current","page");
    menu.appendChild(a);
  });
  function set(open){menu.classList.toggle("open",open);btn.setAttribute("aria-expanded",open);}
  btn.onclick=function(e){e.stopPropagation();set(!menu.classList.contains("open"));};
  document.addEventListener("click",function(e){if(!menu.contains(e.target))set(false);});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"){set(false);btn.focus();}});
  document.body.appendChild(btn);document.body.appendChild(menu);
})();
