/* Pixels Dream – "Request a call back" popup.
   Opens once per visit after 12 seconds or half-way down the page, and from any
   element with data-callback. Submits to lead.php (runs on Hostinger). */
(function(){
  var SHOOTS=["Maternity","Newborn","Baby shoot / cake smash","Family","Birthday party","Other event"];
  var page=location.pathname;
  var guess=/maternity/.test(page)?0:/newborn/.test(page)?1:/baby/.test(page)?2:/family/.test(page)?3:/birthday/.test(page)?4:/events/.test(page)?5:-1;

  var css=document.createElement('style');
  css.textContent=
  '.cb-wrap{position:fixed;inset:0;z-index:200;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(36,16,30,.55)}'+
  '.cb-wrap.open{display:flex}'+
  '.cb{position:relative;width:100%;max-width:440px;background:var(--rose,#f9ece9);color:var(--ink,#24101e);border-radius:24px;padding:28px 24px 24px;box-shadow:0 20px 60px rgba(36,16,30,.35);max-height:calc(100vh - 32px);overflow:auto}'+
  '.cb h2{font-family:var(--serif,"Bodoni Moda",serif);font-weight:400;font-size:32px;line-height:1.05;color:var(--plum,#3b1530);padding-right:28px}'+
  '.cb p.s{color:var(--muted,#6e5466);margin:8px 0 18px;font-size:16px}'+
  '.cb label{display:block;font-weight:600;font-size:15px;margin:12px 0 6px}'+
  '.cb input,.cb select{width:100%;font:inherit;font-size:17px;padding:12px 14px;border-radius:12px;border:1.5px solid var(--rose2,#f1dcd8);background:#fff;color:inherit}'+
  '.cb input:focus,.cb select:focus{outline:none;border-color:var(--plum,#3b1530)}'+
  '.cb .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media (max-width:440px){.cb .row{grid-template-columns:1fr;gap:0}}'+
  '.cb .err{color:#a1262f;font-size:14px;margin-top:6px;min-height:1em}'+
  '.cb button[type=submit]{width:100%;margin-top:18px;min-height:52px;border:0;border-radius:999px;background:var(--plum,#3b1530);color:#fff;font:600 17px var(--sans,"Figtree",sans-serif);cursor:pointer}'+
  '.cb button[type=submit][disabled]{opacity:.6}'+
  '.cb .x{position:absolute;top:10px;right:12px;background:none;border:0;font-size:34px;line-height:1;color:var(--plum,#3b1530);cursor:pointer;padding:4px 8px}'+
  '.cb .alt{text-align:center;margin-top:14px;font-size:15px;color:var(--muted,#6e5466)}'+
  '.cb .alt a{color:var(--wa,#1a9e55);font-weight:600}'+
  '.cb .hp{position:absolute;left:-9999px}'+
  '.cb .done{text-align:center;padding:10px 0}'+
  '.cb .done b{display:block;font-family:var(--serif,"Bodoni Moda",serif);font-weight:400;font-size:30px;color:var(--plum,#3b1530);margin-bottom:6px}';
  document.head.appendChild(css);

  var wrap=document.createElement('div');wrap.className='cb-wrap';wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-labelledby','cbTitle');
  wrap.innerHTML=
   '<div class="cb"><button class="x" type="button" aria-label="Close">×</button>'+
   '<form novalidate>'+
   '<h2 id="cbTitle">Get a call back</h2><p class="s">Leave your number and we\'ll call you with prices and free dates.</p>'+
   '<label for="cbName">Your name</label><input id="cbName" name="name" autocomplete="name" required>'+
   '<label for="cbPhone">Mobile number</label><input id="cbPhone" name="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="10-digit number" required>'+
   '<div class="row"><div><label for="cbShoot">Shoot</label><select id="cbShoot" name="shoot">'+SHOOTS.map(function(s,i){return '<option'+(i===guess?' selected':'')+'>'+s+'</option>';}).join('')+'</select></div>'+
   '<div><label for="cbDate">Preferred date</label><input id="cbDate" name="date" type="date"></div></div>'+
   '<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">'+
   '<p class="err" id="cbErr" role="alert"></p>'+
   '<button type="submit">Call me back</button>'+
   '<p class="alt">In a hurry? <a href="https://wa.me/919035454533" target="_blank" rel="noopener">WhatsApp us now</a></p>'+
   '</form></div>';
  document.body.appendChild(wrap);

  var form=wrap.querySelector('form'),err=wrap.querySelector('#cbErr'),btn=form.querySelector('button[type=submit]'),last=null;
  function seen(){try{return sessionStorage.getItem('pdCb')==='1';}catch(e){return false;}}
  function open(){last=document.activeElement;wrap.classList.add('open');try{sessionStorage.setItem('pdCb','1');}catch(e){}setTimeout(function(){wrap.querySelector('#cbName').focus();},50);}
  function close(){wrap.classList.remove('open');if(last&&last.focus)last.focus();}
  wrap.querySelector('.x').onclick=close;
  wrap.addEventListener('click',function(e){if(e.target===wrap)close();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&wrap.classList.contains('open'))close();});
  document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-callback]');if(t){e.preventDefault();open();}});

  /* automatic opening: once per visit, after 12s or half-way scroll */
  var timer;
  function auto(){if(seen()||wrap.classList.contains('open'))return;open();cleanup();}
  function onScroll(){var h=document.documentElement;if((h.scrollTop+innerHeight)/h.scrollHeight>.5)auto();}
  function cleanup(){clearTimeout(timer);removeEventListener('scroll',onScroll);}
  var AUTO_POPUP=false; /* set to true to show the call-back popup automatically again */
  if(AUTO_POPUP&&!seen()){timer=setTimeout(auto,12000);addEventListener('scroll',onScroll,{passive:true});}

  form.addEventListener('submit',function(e){
    e.preventDefault();err.textContent='';
    var name=form.name.value.trim(),phone=form.phone.value.replace(/\D/g,'').replace(/^(91|0)(?=\d{10}$)/,'');
    if(!name){err.textContent='Please enter your name.';form.name.focus();return;}
    if(!/^[6-9]\d{9}$/.test(phone)){err.textContent='Please enter a valid 10-digit mobile number.';form.phone.focus();return;}
    var shoot=form.shoot.value;btn.disabled=true;btn.textContent='Sending…';
    var data=new FormData(form);data.set('phone',phone);data.append('page',location.pathname);
    fetch('lead.php',{method:'POST',body:data}).then(function(r){return r.json();}).then(function(j){
      if(!j||!j.ok)throw 0;
      form.innerHTML='<div class="done"><b>Thank you, '+name.replace(/[<>&"]/g,'')+'!</b><p class="s">We\'ll call you on '+phone+' soon. Want to chat now? <a href="https://wa.me/919035454533" target="_blank" rel="noopener" style="color:var(--wa,#1a9e55);font-weight:600">WhatsApp us</a></p></div>';
      if(typeof gtag==='function')gtag('event','generate_lead',{shoot:shoot});
    }).catch(function(){
      btn.disabled=false;btn.textContent='Call me back';
      err.innerHTML='Couldn\'t send right now. Please <a href="https://wa.me/919035454533?text='+encodeURIComponent('Hi Pixels Dream, please call me back. Name: '+name+', Phone: '+phone)+'" target="_blank" rel="noopener">send it on WhatsApp</a> instead.';
    });
  });
})();

/* Mobile side tabs: Call, WhatsApp, Instagram — black tabs on the right edge (phones only). */
(function(){
  if(document.querySelector('.side-tabs'))return;
  var css=document.createElement('style');
  css.textContent=
  '.side-tabs{display:none}'+
  '@media (max-width:760px){'+
  '.side-tabs{display:flex;flex-direction:column;align-items:flex-end;gap:6px;position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:70}'+
  '.side-tabs a{display:flex;align-items:center;gap:8px;height:48px;min-width:48px;padding:0 13px 0 14px;background:#111;color:#fff;border-radius:14px 0 0 14px;text-decoration:none;font:600 15px/1 system-ui,sans-serif;box-shadow:-3px 4px 14px rgba(0,0,0,.28);overflow:hidden}'+
  '.side-tabs a:active{background:#333}'+
  '.side-tabs svg{width:22px;height:22px;flex:none;fill:#fff}'+
  '.side-tabs .lbl{max-width:0;opacity:0;white-space:nowrap;transition:max-width .35s ease,opacity .35s ease}'+
  '.side-tabs a.show .lbl{max-width:90px;opacity:1}'+
  '@media (prefers-reduced-motion:reduce){.side-tabs .lbl{transition:none}}'+
  '}';
  document.head.appendChild(css);
  var I={
   call:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>',
   wa:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.15l-.3-.18-3 .78.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.25-.12-1.46-.72-1.69-.8s-.39-.12-.55.12-.63.8-.78.96-.29.19-.53.06a6.7 6.7 0 0 1-3.35-2.93c-.25-.43.25-.4.72-1.34a.45.45 0 0 0-.02-.43c-.06-.12-.55-1.33-.76-1.82s-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.7 2.7 0 0 0-.85 2.03 4.7 4.7 0 0 0 1 2.5 10.8 10.8 0 0 0 4.1 3.63c1.53.66 2.13.72 2.9.6a2.5 2.5 0 0 0 1.62-1.15 2 2 0 0 0 .14-1.15c-.06-.1-.22-.16-.47-.28z"/></svg>',
   ig:'<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:#fff;stroke-width:2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" style="fill:#fff;stroke:none"/></svg>'
  };
  var msg=encodeURIComponent("Hi Pixels Dream, I'd like to book a shoot.");
  var box=document.createElement('nav');
  box.className='side-tabs';box.setAttribute('aria-label','Contact us');
  box.innerHTML=
   '<a class="st-call" href="tel:+919035454533" aria-label="Call Pixels Dream">'+I.call+'<span class="lbl">Call Now</span></a>'+
   '<a class="st-wa" href="https://wa.me/919035454533?text='+msg+'" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">'+I.wa+'<span class="lbl">WhatsApp</span></a>'+
   '<a class="st-ig" href="https://www.instagram.com/pixelsdreams.in/" target="_blank" rel="noopener" aria-label="Pixels Dream on Instagram">'+I.ig+'<span class="lbl">Instagram</span></a>';
  document.body.appendChild(box);
  var call=box.querySelector('.st-call');
  setTimeout(function(){call.classList.add('show');setTimeout(function(){call.classList.remove('show')},3500)},2500);
  box.addEventListener('click',function(e){
    var a=e.target.closest('a');if(!a||typeof gtag!=='function')return;
    gtag('event','side_tab_click',{tab:a.className.replace('st-','').split(' ')[0]});
  });
})();

/* Monthly offer. Change OFFER below each month. After `end` passes, the banner and
   crossed-out prices disappear by themselves. Package prices on the pages never change. */
(function(){
  var OFFER={
    name:'New Year Offer',
    pct:20,                                   // crossed-out price = price ÷ (1 - pct/100), rounded
    end:'2027-01-31T23:59:59+05:30',
    line:'Book in December or January',
    sub:'Pay your advance by 31 January · shoot date can be later'
  };
  var endT=new Date(OFFER.end).getTime();
  if(!(Date.now()<endT)||document.querySelector('.ofr-bar'))return;

  var css=document.createElement('style');
  css.textContent=
  '.ofr-bar{position:relative;display:block;overflow:hidden;background:linear-gradient(90deg,#2b1524,#4a2140 50%,#2b1524);color:#fff3dc;text-decoration:none;text-align:center;padding:9px 44px;font:600 14px/1.35 system-ui,sans-serif;letter-spacing:.01em}'+
  '.ofr-bar:after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,215,140,.35) 50%,transparent 65%);transform:translateX(-100%);animation:ofrShine 3.2s ease-in-out infinite}'+
  '.ofr-bar b{background:linear-gradient(90deg,#f6c46a,#fff0c8,#e2a94a);-webkit-background-clip:text;background-clip:text;color:transparent;font-weight:800}'+
  '.ofr-bar .ofr-t{display:inline-block;margin-left:6px;padding:2px 9px;border-radius:999px;background:#f6c46a;color:#2b1524;font-weight:700;font-size:12.5px;font-variant-numeric:tabular-nums}'+
  '.ofr-bar .ofr-s{position:absolute;color:#f6c46a;font-size:14px;animation:ofrTw 1.8s ease-in-out infinite}'+
  '.ofr-bar .ofr-s.l{left:16px;top:9px}.ofr-bar .ofr-s.r{right:16px;top:9px;animation-delay:.9s}'+
  '.ofr-bar small{display:block;font-weight:500;font-size:12px;opacity:.85;margin-top:2px}'+
  '@keyframes ofrShine{0%{transform:translateX(-100%)}60%,100%{transform:translateX(100%)}}'+
  '@keyframes ofrTw{0%,100%{opacity:.3;transform:scale(.7) rotate(0)}50%{opacity:1;transform:scale(1.15) rotate(20deg)}}'+
  's.ofr-was{display:inline-block;margin-right:8px;font-size:18px;font-weight:500;color:#9a7f8f;text-decoration:line-through;text-decoration-thickness:2px;text-decoration-color:#c0392b;vertical-align:middle}'+
  '.ofr-tag{display:inline-block;margin:6px 0 2px;padding:4px 10px;border-radius:999px;font:700 12px/1.2 system-ui,sans-serif;letter-spacing:.02em;color:#2b1524;background:linear-gradient(90deg,#f6c46a,#ffe6a8,#f6c46a);background-size:200% 100%;animation:ofrTag 2.5s linear infinite}'+
  's.ofr-was.in{font-size:.6em;margin-right:6px}.mpc .pr s.ofr-was{font-size:24px}.ofr-tag.c{display:table;margin:0 auto 16px}'+
  '@keyframes ofrTag{to{background-position:-200% 0}}'+
  '@media (prefers-reduced-motion:reduce){.ofr-bar:after,.ofr-bar .ofr-s,.ofr-tag{animation:none}}';
  document.head.appendChild(css);

  var msg=encodeURIComponent('Hi Pixels Dream! I want to book with the '+OFFER.name+' ('+OFFER.pct+'% off).');
  var bar=document.createElement('a');
  bar.className='ofr-bar';bar.href='https://wa.me/919035454533?text='+msg;bar.target='_blank';bar.rel='noopener';
  bar.innerHTML='<span class="ofr-s l" aria-hidden="true">✦</span><b>✨ '+OFFER.name+': '+OFFER.pct+'% OFF</b> · '+OFFER.line+
    ' <span class="ofr-t" id="ofrT"></span><small>'+OFFER.sub+'</small><span class="ofr-s r" aria-hidden="true">✦</span>';
  document.body.insertBefore(bar,document.body.firstChild);
  var t=document.getElementById('ofrT');
  function tick(){var s=Math.max(0,endT-Date.now())/1000,d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);
    t.textContent='Ends in '+(d?d+'d ':'')+h+'h '+m+'m';}
  tick();setInterval(tick,30000);

  function was(p){ // nice "before" price
    var n=parseInt(String(p).replace(/[^0-9]/g,''),10);if(!n)return '';
    var odd=n%1000===999;if(odd)n+=1;
    var w=Math.round(n/(1-OFFER.pct/100)/500)*500;if(odd)w-=1;
    return '₹'+w.toLocaleString('en-IN');
  }
  function strike(el){
    if(!el||el.dataset.ofr)return;el.dataset.ofr=1;
    var w=was(el.textContent);if(!w)return;
    var s=document.createElement('s');s.className='ofr-was';s.textContent=w;s.setAttribute('aria-label','was '+w);
    el.parentNode.insertBefore(s,el);
  }
  function run(){
    document.querySelectorAll('.mpc .pr > b, .ep-pr > b').forEach(strike);
    document.querySelectorAll('.pk-card .price').forEach(function(el){
      if(el.dataset.ofr)return;el.dataset.ofr=1;
      var txt=el.firstChild;if(!txt||txt.nodeType!==3)return;
      var w=was(txt.nodeValue);if(!w)return;
      var s=document.createElement('s');s.className='ofr-was';s.textContent=w;el.insertBefore(s,txt);
    });
    document.querySelectorAll('.ladder > div > b, ul.menu li > b, .pk .amt, .stat > b').forEach(function(el){
      if(el.dataset.ofr)return;el.dataset.ofr=1;
      var txt=el.firstChild;if(!txt||txt.nodeType!==3||!/₹\s?[0-9]/.test(txt.nodeValue))return;
      var w=was(txt.nodeValue);if(!w)return;
      var s=document.createElement('s');s.className='ofr-was in';s.textContent=w;el.insertBefore(s,txt);
    });
    document.querySelectorAll('.combo h3').forEach(function(h){
      if(h.dataset.ofr)return;h.dataset.ofr=1;
      h.innerHTML=h.innerHTML.replace(/₹([0-9,]+)/,function(m){return '<s class="ofr-was in">'+was(m)+'</s> '+m;});
    });
    var fx=document.querySelector('.fixedp span');
    if(fx&&!fx.dataset.ofr){fx.dataset.ofr=1;
      fx.innerHTML='<strong>✨ '+OFFER.name+': '+OFFER.pct+'% off every package.</strong> For bookings made in December and January (advance paid by 31 January). The offer price is final; no further discounts.';}
    document.querySelectorAll('.mpk, .ep-pk, #grid, .ladder, ul.menu, .pk').forEach(function(g){
      if(g.dataset.ofr)return;g.dataset.ofr=1;
      var tag=document.createElement('div');tag.className='ofr-tag'+(g.classList.contains('ep-pk')?' c':'');tag.textContent='✨ '+OFFER.name+' prices · '+OFFER.pct+'% off · till 31 Jan';
      g.parentNode.insertBefore(tag,g);
    });
  }
  run();window.addEventListener('load',run);setTimeout(run,1500);
})();
