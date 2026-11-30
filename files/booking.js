/* Shared booking form for /issledovanie/, /fokus/, /prozharka/.
   Booking.mount(el, {page:"fokus", gift:false, cta:"Оставить заявку"}) renders the form into el.
   A request goes to the ChatPlace hook (src:"zayavka", the watcher picks it up) and, when GS is set,
   straight to the owner's Google Sheet, so a copy exists outside the server. */
(function(){
var HOOK="https://api.chatplace.io/hooks/01a1e5445c2b71c6bbd1183090abe683b55929c62e3b3b7024e0f079cc2b0a1e2f393a003088b865";
var GS_ME="https://script.google.com/macros/s/AKfycbyTp9uBFJHwHGFwJ1ict5Es1vEasQk-opDFM_k5-Kbb3xlV61bOiZzOv-oTiUYtmKo/exec"; // Larisa personal sheet: intervyu bookings
var GS="https://script.google.com/macros/s/AKfycbwOtnTL-X1l8wKfX0IJEzhCsdBb5Zh_2reDmysJIu-N1vRJNFzAENajVpICWZxROQvZ/exec";
var WD=["Вс","Пн","Вт","Ср","Чт","Пт","Сб"], MON=["янв","фев","мар","апр","мая","июн","июл","авг","сен","окт","ноя","дек"];
function esc(x){return String(x).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
// One schedule for every form (30.11, Larisa 10313): the same free windows as /zapis/ -
// her Google Sheet "Окна консультаций" minus /zapis/booked.json (taken or closed slots), minus anything sooner than 3 h.
var CSV="https://docs.google.com/spreadsheets/d/e/2PACX-1vQOv-gzcVmwvRXzS1QPqRV88rQnZoxyYsD6t86bCQV0Eq-VvK8WhV7Tz2gHxS9EslsxQ3R9DBGlAGd8/pub?output=csv";
function p2(n){return (n<10?"0":"")+n}
function parse(text,booked){
  var now=Date.now(),msk=new Date(now+3*3600e3),Y=msk.getUTCFullYear(),cur=null,days=[],byKey={},taken={};
  booked.forEach(function(b){taken[b.d+" "+b.t]=1});
  text.split(/\r?\n/).slice(1).forEach(function(line){
    var c=line.split(","),dm=(c[0]||"").trim().match(/^(\d{1,2})\.(\d{1,2})/);
    if(dm){
      var y=Y,d=+dm[1],m=+dm[2];
      if(Date.UTC(y,m-1,d)<Date.UTC(Y,msk.getUTCMonth(),msk.getUTCDate())-60*864e5) y++;
      cur={y:y,m:m,d:d};
    }
    if(!cur) return;
    ((c.slice(1).join(" ").match(/\d{1,2}[:.]\d{2}/g))||[]).forEach(function(t){
      var hm=t.split(/[:.]/),h=+hm[0],mi=+hm[1],iso=cur.y+"-"+p2(cur.m)+"-"+p2(cur.d),tt=p2(h)+":"+p2(mi);
      if(Date.UTC(cur.y,cur.m-1,cur.d,h-3,mi)-now<3*3600e3||taken[iso+" "+tt]) return;
      if(!byKey[iso]){var w=new Date(Date.UTC(cur.y,cur.m-1,cur.d));
        byKey[iso]={iso:iso,at:w.getTime(),wd:WD[w.getUTCDay()],date:cur.d+" "+MON[cur.m-1],times:[]};days.push(byKey[iso]);}
      if(byKey[iso].times.indexOf(tt)<0) byKey[iso].times.push(tt);
    });
  });
  days.sort(function(a,b){return a.at-b.at});
  days.forEach(function(d){d.times.sort()});
  return days.slice(0,5);
}
function days(){
  var bk=fetch("/zapis/booked.json?"+Date.now()).then(function(r){return r.ok?r.json():[]}).catch(function(){return []});
  var cs=fetch(CSV).then(function(r){if(!r.ok)throw 0;return r.text()});
  return Promise.all([cs,bk]).then(function(a){return parse(a[0],a[1]||[])}).catch(function(){return []});
}
// Where the visitor came from: ?from=<tag> (e.g. a partner's personal link), kept for the session
var FROM="";
(function(){try{var f=(new URLSearchParams(location.search).get("from")||"").replace(/[^A-Za-z0-9_.-]/g,"").slice(0,40);
  if(f)sessionStorage.setItem("bk_from",f);else f=sessionStorage.getItem("bk_from")||"";FROM=f}catch(e){}})();
function mount(el,o){
  var V=o.vy?{l:"Какую задачу хотите решить?",ph:"Пара предложений своими словами",nm:"Как к вам обращаться",e1:"Напишите, какую задачу хотите решить",e2:"Выберите день и время",e3:"Напишите имя",e4:"Проверьте ник в Telegram: латиница, цифры и _",ok:"Напишем вам в Telegram в течение часа и подтвердим время.",ne:"Не отправилось, попробуйте ещё раз"}:
    {l:"Какую задачу хочешь решить?",ph:"Пара предложений своими словами",nm:"Как к тебе обращаться",e1:"Напиши, какую задачу хочешь решить",e2:"Выбери день и время",e3:"Напиши имя",e4:"Проверь ник в Telegram: латиница, цифры и _",ok:"Напишем тебе в Telegram в течение часа и подтвердим время.",ne:"Не отправилось, попробуй ещё раз"};
  var test=/[?&]test=1/.test(location.search), slot="", sd="", st="";
  el.classList.add("bk"); el.innerHTML='<p class="bk-note">Загружаю свободное время…</p>';
  days().then(function(ds){ draw(ds.map(function(d){
    return '<div class="bk-day"><div class="bk-dn">'+d.wd+'<small>'+d.date+'</small></div><div class="bk-slots">'+
      d.times.map(function(t){var v=d.wd+" "+d.date+" "+t+" МСК";return '<button type="button" class="bk-s" data-v="'+esc(v)+'" data-d="'+d.iso+'" data-t="'+t+'">'+t+'</button>';}).join("")+'</div></div>';
  }).join("")||'<p class="bk-note">Свободных окон сейчас нет. Напишите в Telegram <a href="https://t.me/larisaturner">@larisaturner</a>, подберём время.</p>'); });
  function draw(rows){
el.classList.add("bk");
  el.innerHTML='<label class="bk-l">'+V.l+'</label><textarea data-f="task" placeholder="'+V.ph+'"></textarea>'+
    '<label class="bk-l">День и время<small>время московское</small></label><div class="bk-days">'+rows+'</div>'+
    '<label class="bk-l">Имя</label><input data-f="name" autocomplete="given-name" placeholder="'+V.nm+'">'+
    '<label class="bk-l">Ник в Telegram</label><input data-f="tg" autocomplete="off" placeholder="@ник">'+
    '<button type="button" class="bk-go">'+esc(o.cta||"Оставить заявку")+'</button>'+
    '<p class="bk-note">Подтвердим заявку и время в личных сообщениях Telegram</p>';
  var go=el.querySelector(".bk-go"), daysEl=el.querySelector(".bk-days");
  function f(n){return el.querySelector('[data-f="'+n+'"]');}
  function err(msg,bad){
    var old=el.querySelector(".bk-err"); if(old) old.remove();
    var d=document.createElement("div"); d.className="bk-err"; d.textContent=msg; go.insertAdjacentElement("afterend",d);
    if(bad){ bad.classList.add("bad"); if(bad.focus) bad.focus(); }
  }
  el.querySelectorAll(".bk-s").forEach(function(b){ b.onclick=function(){
    el.querySelectorAll(".bk-s").forEach(function(x){x.classList.remove("on")}); b.classList.add("on"); slot=b.dataset.v; sd=b.dataset.d; st=b.dataset.t;
    daysEl.classList.remove("bad"); var e=el.querySelector(".bk-err"); if(e) e.remove();
  };});
  el.querySelectorAll("[data-f]").forEach(function(i){ i.addEventListener("input",function(){ i.classList.remove("bad"); var e=el.querySelector(".bk-err"); if(e) e.remove(); }); });
  go.onclick=function(){
    var task=f("task").value.trim(), name=f("name").value.trim(), tg=f("tg").value.trim().replace(/^@+/,"").replace(/^https?:\/\/t\.me\//,"");
    if(!task) return err(V.e1,f("task"));
    if(!slot){ err(V.e2); daysEl.scrollIntoView({behavior:"smooth",block:"center"}); return; }
    if(!name) return err(V.e3,f("name"));
    if(!/^[A-Za-z0-9_]{4,32}$/.test(tg)) return err(V.e4,f("tg"));
    go.disabled=true; go.textContent="Отправляем…";
    var p={src:"zayavka",page:o.page,gift:!!o.gift,paid:!!o.paid,task:task,slot:slot,slot_date:sd,slot_time:st,name:name,tg:"@"+tg,ts:new Date().toISOString()};
    if(FROM) p.from=FROM;
    if(test) p.test=true;
    var gs=o.page==="intervyu"?GS_ME:GS;
    if(gs) try{fetch(gs,{method:"POST",mode:"no-cors",body:JSON.stringify({form:"Заявки на встречу",
      "Страница":o.page,"Подарок":o.gift?"да":"нет","Оплачено":o.paid?"да":"","Задача":task,"Время":slot,"Имя":name,"Ник":"@"+tg,"Тест":test?"да":"","Источник":FROM})})}catch(e){}
    fetch(HOOK,{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify(p)})
    .then(function(r){ if(!r.ok) throw 0;
      el.innerHTML='<div class="bk-ok"><b>Заявка принята</b><p>'+V.ok+'</p></div>';
      if(o.onDone) try{o.onDone()}catch(e){}
    })
    .catch(function(){ go.disabled=false; go.textContent=o.cta||"Оставить заявку"; err(V.ne); });
  };
  }
}
window.Booking={mount:mount};
})();
