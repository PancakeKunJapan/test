/* ロビー用: カードにカーソルを乗せると、その位置に光が出ます */
(function(){
  document.querySelectorAll(".tool").forEach(function(card){
    card.addEventListener("pointermove",function(e){
      var r=card.getBoundingClientRect();
      card.style.setProperty("--mx",(e.clientX-r.left)+"px");
      card.style.setProperty("--my",(e.clientY-r.top)+"px");
    });
  });
})();
