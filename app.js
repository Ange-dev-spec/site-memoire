/* ============================================================
   mongoaudit — site de présentation · moteur d'interactions
   ============================================================ */
(function(){
  "use strict";
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Data ---------- */
  var users = ['dba_kader','dba_jeremie','admin_dsi','app_facturation','app_abonnes','svc_audit','svc_legacy'];
  var collections = ['clients','factures','transactions','abonnes','auditlogs','alerts','sessions','reseau'];
  var ipsOk = ['10.0.0.2','10.0.0.4','10.0.0.14','10.0.0.21','10.0.0.33'];
  var ipsBad = ['196.21.44.7','41.203.88.12','102.64.7.190'];

  function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
  function pad(n){ return n<10?'0'+n:''+n; }
  function nowStamp(){ var d=new Date(); return pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds()); }

  // weighted realistic event generator for the live console
  function genEvent(){
    var r = Math.random();
    if(r < 0.50){ // INFO crud
      var act = pick(['find','insert','update']);
      var coll = pick(collections);
      var docs = act==='find'? Math.floor(Math.random()*240)+1 : Math.floor(Math.random()*4)+1;
      return {tag:'info', t:act, msg:'user='+pick(['app_facturation','app_abonnes','dba_jeremie'])+'  coll='+coll+'  docs='+docs};
    } else if(r < 0.78){ // OK auth
      var a2 = pick(['auth.success','logout','authCheck']);
      return {tag:'ok', t:a2, msg:'user='+pick(['dba_kader','admin_dsi','dba_jeremie'])+'  ip='+pick(ipsOk)+'  db=CongoTelecom'};
    } else if(r < 0.92){ // WARN
      var w = pick([
        {t:'auth.failed', m:'user=unknown  ip='+pick(ipsBad)+'  tentative '+(Math.floor(Math.random()*4)+2)+'/5'},
        {t:'access.offhours', m:'user=dba_kader  coll='+pick(['clients','factures'])+'  time=0'+(Math.floor(Math.random()*3)+1)+':'+pad(Math.floor(Math.random()*59))},
        {t:'ip.unknown', m:'connexion depuis '+pick(ipsBad)+'  hors liste blanche'}
      ]);
      return {tag:'warn', t:w.t, msg:w.m};
    } else { // CRIT
      var c = pick([
        {t:'delete.massive', m:'user=svc_legacy  coll=clients  docs='+(Math.floor(Math.random()*900)+300)},
        {t:'dropCollection', m:'user=svc_legacy  coll='+pick(['transactions','factures'])},
        {t:'auth.bruteforce', m:'ip='+pick(ipsBad)+'  6 échecs en 8 min'}
      ]);
      return {tag:'crit', t:c.t, msg:c.m};
    }
  }

  function tagName(tag){
    return tag==='ok'?'OK':tag==='info'?'INFO':tag==='warn'?'WARN':'CRIT';
  }

  function renderLogLine(ev){
    var line = document.createElement('div');
    line.className = 'logline';
    line.innerHTML = '<span class="ts">'+nowStamp()+'</span>'+
      '<span class="tag '+ev.tag+'">'+tagName(ev.tag)+'</span>'+
      '<span class="t" style="color:var(--ink)">'+ev.t+'</span>'+
      '<span class="msg">'+ev.msg.replace(/(user=[^\s]+|coll=[^\s]+|ip=[^\s]+)/g,'<b>$1</b>')+'</span>';
    return line;
  }

  /* ---------- Live console ---------- */
  function startConsole(){
    var box = document.getElementById('liveConsole');
    if(!box) return;
    var max = 14;
    function add(){
      var ev = genEvent();
      box.appendChild(renderLogLine(ev));
      while(box.children.length > max){ box.removeChild(box.firstChild); }
      box.scrollTop = box.scrollHeight;
    }
    // seed
    for(var i=0;i<max;i++){ add(); }
    if(!reduce){
      setInterval(add, 1300 + Math.random()*900);
    }
  }

  /* ---------- Boot sequence ---------- */
  function boot(){
    var boot = document.getElementById('boot');
    var bar = document.getElementById('bootProgress');
    var log = document.getElementById('bootLog');
    var steps = [
      'Connexion à MongoDB → CongoTelecom',
      'Activation du module d\'audit',
      'Chargement des règles de détection',
      'Démarrage du planificateur cron',
      'Supervision <b>en ligne</b>'
    ];
    function finish(){
      boot.classList.add('done');
      document.body.classList.remove('locked');
      setTimeout(function(){ if(boot && boot.parentNode) boot.parentNode.removeChild(boot); }, 700);
      triggerReveal();
    }
    if(reduce){
      bar.style.width='100%';
      finish();
      return;
    }
    var i = 0, total = steps.length;
    var int = setInterval(function(){
      var pct = Math.min(100, Math.round((i+1)/total*100));
      bar.style.width = pct+'%';
      log.innerHTML = steps[i];
      i++;
      if(i>=total){
        clearInterval(int);
        setTimeout(finish, 520);
      }
    }, 360);
  }

  /* ---------- Counters ---------- */
  function animateCount(el){
    var target = parseFloat(el.getAttribute('data-count'));
    var suffix = el.getAttribute('data-suffix') || '';
    if(reduce){ el.textContent = formatNum(target)+suffix; return; }
    var dur = 1400, start = performance.now();
    function step(now){
      var p = Math.min(1,(now-start)/dur);
      var eased = 1 - Math.pow(1-p,3);
      el.textContent = formatNum(Math.round(target*eased))+suffix;
      if(p<1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function formatNum(n){
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g,' ');
  }

  /* ---------- Reveal on scroll ---------- */
  var revealObserver;
  function triggerReveal(){
    var els = document.querySelectorAll('.reveal');
    if(!('IntersectionObserver' in window) || reduce){
      els.forEach(function(e){ e.classList.add('in'); });
      // still run counters
      document.querySelectorAll('[data-count],[data-suffix]').forEach(animateCount);
      return;
    }
    revealObserver = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(en.isIntersecting){
          en.target.classList.add('in');
          // counters inside
          en.target.querySelectorAll('[data-count]').forEach(function(c){
            if(!c.dataset.done){ c.dataset.done='1'; animateCount(c); }
          });
          var self = en.target.matches('[data-count]')? en.target : null;
          if(self && !self.dataset.done){ self.dataset.done='1'; animateCount(self); }
          revealObserver.unobserve(en.target);
        }
      });
    }, {threshold:0.15, rootMargin:'0px 0px -40px 0px'});
    els.forEach(function(e){ revealObserver.observe(e); });

    // counters that may not be wrapped in reveal
    document.querySelectorAll('[data-count]').forEach(function(c){
      if(c.closest('.reveal')) return;
      var io = new IntersectionObserver(function(ents){
        ents.forEach(function(en){ if(en.isIntersecting && !c.dataset.done){ c.dataset.done='1'; animateCount(c); io.unobserve(c);} });
      },{threshold:0.4});
      io.observe(c);
    });
  }

  /* ---------- Nav + scroll progress ---------- */
  function nav(){
    var nav = document.getElementById('nav');
    var prog = document.getElementById('progressTop');
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a'));
    var sections = links.map(function(l){ return document.querySelector(l.getAttribute('href')); });
    var toggle = document.getElementById('navToggle');
    var navLinks = document.getElementById('navLinks');

    if(toggle){
      toggle.addEventListener('click', function(){ navLinks.classList.toggle('open'); });
      navLinks.addEventListener('click', function(e){ if(e.target.tagName==='A') navLinks.classList.remove('open'); });
    }

    function onScroll(){
      var y = window.scrollY || window.pageYOffset;
      var h = document.documentElement.scrollHeight - window.innerHeight;
      prog.style.width = (h>0? (y/h*100):0)+'%';
      nav.classList.toggle('scrolled', y>20);
      // active link
      var idx = -1;
      for(var i=0;i<sections.length;i++){
        if(sections[i] && sections[i].getBoundingClientRect().top <= 120) idx = i;
      }
      links.forEach(function(l,i){ l.classList.toggle('active', i===idx); });
    }
    window.addEventListener('scroll', onScroll, {passive:true});
    onScroll();
  }

  /* ---------- Architecture ---------- */
  var archData = [
    {tag:'Couche 05 · Interface', name:'Présentation', desc:'L\'interface visible par les administrateurs : un tableau de bord web temps réel, complété par des notifications email et SMS pour les alertes critiques.',
     flow:[['Dashboard web','HTML · CSS · JavaScript'],['Notifications','email & SMS sur alertes critiques']]},
    {tag:'Couche 04 · Logique', name:'Application', desc:'Une API REST développée avec Node.js et Express.js qui orchestre l\'authentification, la gestion des alertes, la génération de rapports et la configuration des règles.',
     flow:[['API REST','Node.js · Express.js'],['Routes','audit · alerts · logs · databases']]},
    {tag:'Couche 03 · Cœur', name:'Service', desc:'Le moteur d\'audit : il intercepte les opérations sur MongoDB, analyse les journaux, détecte les anomalies et génère les alertes et rapports correspondants.',
     flow:[['Moteur d\'audit','interception · analyse'],['Détection','règles + niveaux de criticité']]},
    {tag:'Couche 02 · Stockage', name:'Donnée', desc:'MongoDB Community Edition héberge à la fois les collections métier et les collections dédiées à l\'audit : auditLogs, alerts, auditReports et sessions.',
     flow:[['Collections métier','clients · factures · abonnés'],['Collections d\'audit','auditLogs · alerts · auditReports']]},
    {tag:'Couche 01 · Socle', name:'Environnement', desc:'Le serveur MongoDB physique sur lequel opèrent utilisateurs et administrateurs, sous Ubuntu Server, dans la salle serveur de Congo Telecom.',
     flow:[['Serveur','MongoDB 6.x · standalone'],['OS','Ubuntu Server · port 27017']]}
  ];
  var archSecurity = ['Authentification & autorisation','Chiffrement TLS','Journalisation','Sauvegarde régulière','Surveillance & alertes'];

  function architecture(){
    var stack = document.getElementById('archStack');
    var detail = document.getElementById('archDetail');
    if(!stack || !detail) return;
    var layers = stack.querySelectorAll('.layer');

    function show(idx){
      var d = archData[idx];
      var flowHtml = d.flow.map(function(f){
        return '<div class="row"><span style="color:var(--cyan)">▸</span><span><b>'+f[0]+'</b> · '+f[1]+'</span></div>';
      }).join('');
      var secHtml = archSecurity.map(function(s){ return '<span class="pill">'+s+'</span>'; }).join('');
      detail.innerHTML = '<div class="tagline">'+d.tag+'</div>'+
        '<h3>'+d.name+'</h3>'+
        '<p>'+d.desc+'</p>'+
        '<div class="flow">'+flowHtml+'</div>'+
        (idx===2 || idx===3 ? '<div class="arch-sec"><div style="font-family:var(--font-mono);font-size:11px;color:var(--muted);width:100%;margin-bottom:4px;text-transform:uppercase;letter-spacing:.05em">Sécurité transversale</div>'+secHtml+'</div>' : '');
    }

    layers.forEach(function(l){
      function activate(){
        layers.forEach(function(x){ x.classList.remove('active'); });
        l.classList.add('active');
        show(parseInt(l.getAttribute('data-layer'),10));
      }
      l.addEventListener('mouseenter', activate);
      l.addEventListener('click', activate);
    });
    show(0);
  }

  /* ---------- Dashboard ---------- */
  function dashboard(){
    // clock
    var clock = document.getElementById('dashClock');
    function tick(){ if(clock) clock.textContent = nowStamp(); }
    tick(); if(!reduce) setInterval(tick, 1000);

    // tabs
    var tabs = document.querySelectorAll('.dash-tab');
    var panels = document.querySelectorAll('.dash-panel');
    tabs.forEach(function(t){
      t.addEventListener('click', function(){
        tabs.forEach(function(x){ x.classList.remove('active'); });
        panels.forEach(function(p){ p.classList.remove('active'); });
        t.classList.add('active');
        var name = t.getAttribute('data-tab');
        document.querySelector('.dash-panel[data-panel="'+name+'"]').classList.add('active');
        if(name==='overview') setTimeout(drawChart, 60);
      });
    });

    // simulate alert
    var simBtn = document.getElementById('simBtn');
    var feed = document.getElementById('alertFeed');
    var alertCountEl = document.getElementById('alertCount');
    var alertBadge = document.getElementById('alertBadge');
    var openAlerts = 2;
    var simScenarios = [
      {lvl:'crit', cls:'crit', t:'Suppression massive détectée', d:'user=svc_legacy · coll=transactions · 842 documents · règle BF3'},
      {lvl:'crit', cls:'crit', t:'Attaque par force brute', d:'ip=41.203.88.12 · 9 échecs en 6 min · db=CongoTelecom'},
      {lvl:'warn', cls:'warn', t:'Accès hors horaires', d:'user=dba_kader · coll=clients · time=03:27 · règle BF3'},
      {lvl:'crit', cls:'crit', t:'Collection supprimée', d:'user=svc_legacy · dropCollection factures · action bloquée'},
      {lvl:'warn', cls:'warn', t:'IP non répertoriée', d:'ip=102.64.7.190 · connexion hors liste blanche'}
    ];
    if(simBtn){
      simBtn.addEventListener('click', function(){
        var s = pick(simScenarios);
        var el = document.createElement('div');
        el.className = 'alert '+s.cls+' flash';
        el.innerHTML = '<span class="lvl">'+s.lvl.toUpperCase()+'</span>'+
          '<div class="amsg"><div class="at">'+s.t+'</div><div class="ad">'+s.d+'</div></div>'+
          '<span class="atime">'+nowStamp().slice(0,5)+'</span>';
        feed.insertBefore(el, feed.firstChild);
        openAlerts++;
        if(alertCountEl) alertCountEl.textContent = openAlerts;
        if(alertBadge) alertBadge.textContent = '('+openAlerts+')';
        // brief button feedback
        simBtn.style.transform='scale(.96)';
        setTimeout(function(){ simBtn.style.transform=''; }, 140);
      });
    }

    // journal
    buildJournal();
    var filters = document.querySelectorAll('.log-filter');
    filters.forEach(function(f){
      f.addEventListener('click', function(){
        filters.forEach(function(x){ x.classList.remove('active'); });
        f.classList.add('active');
        applyJournalFilter(f.getAttribute('data-f'));
      });
    });

    // draw chart when dashboard visible
    if('IntersectionObserver' in window){
      var io = new IntersectionObserver(function(ents){
        ents.forEach(function(en){ if(en.isIntersecting){ drawChart(); io.disconnect(); } });
      },{threshold:0.25});
      io.observe(document.getElementById('dashboard'));
    } else { drawChart(); }
  }

  /* ---------- Journal table ---------- */
  var journalRows = [];
  function buildJournal(){
    var body = document.getElementById('journalBody');
    if(!body) return;
    var seed = [
      ['02:14','crit','dropCollection','svc_legacy','transactions','196.21.44.7'],
      ['02:09','warn','access.offhours','dba_kader','clients','10.0.0.14'],
      ['01:47','warn','auth.failed','unknown','—','196.21.44.7'],
      ['00:31','info','update','dba_jeremie','factures','10.0.0.21'],
      ['00:12','ok','auth.success','admin_dsi','—','10.0.0.2'],
      ['23:58','info','insert','app_abonnes','abonnes','10.0.0.33'],
      ['23:40','info','find','app_facturation','factures','10.0.0.33'],
      ['23:02','info','grantRoles','admin_dsi','—','10.0.0.2'],
      ['22:35','ok','logout','dba_jeremie','—','10.0.0.21'],
      ['22:10','crit','delete.massive','svc_legacy','clients','41.203.88.12'],
      ['21:48','info','update','dba_kader','reseau','10.0.0.14'],
      ['21:05','ok','auth.success','app_facturation','—','10.0.0.33']
    ];
    journalRows = seed;
    renderJournal(seed);
  }
  function badgeClass(lvl){ return lvl; }
  function badgeLabel(lvl){ return lvl==='ok'?'OK':lvl==='info'?'INFO':lvl==='warn'?'WARN':'CRIT'; }
  function renderJournal(rows){
    var body = document.getElementById('journalBody');
    body.innerHTML = rows.map(function(r){
      return '<tr data-lvl="'+r[1]+'">'+
        '<td>'+r[0]+'</td>'+
        '<td><span class="badge '+badgeClass(r[1])+'">'+badgeLabel(r[1])+'</span></td>'+
        '<td>'+r[2]+'</td>'+
        '<td class="u">'+r[3]+'</td>'+
        '<td>'+r[4]+'</td>'+
        '<td>'+r[5]+'</td>'+
      '</tr>';
    }).join('');
  }
  function applyJournalFilter(f){
    if(f==='all'){ renderJournal(journalRows); return; }
    renderJournal(journalRows.filter(function(r){ return r[1]===f; }));
  }

  /* ---------- SVG chart ---------- */
  var chartDrawn = false;
  function drawChart(){
    var svg = document.getElementById('opsChart');
    if(!svg) return;
    var W=720, H=200, pad=8;
    // 24 hourly points, normal activity + a suspicious spike at night
    var data = [42,38,30,26,22,18,16,20,46,88,120,134,150,142,128,140,156,168,150,120,96,150,72,54];
    var susp = [1,0,0,1,2,0,0,0,1,0,2,1,0,0,1,0,3,1,0,2,1,8,4,2]; // suspicious overlay
    var maxV = 180;
    function x(i){ return pad + i*( (W-2*pad)/(data.length-1) ); }
    function y(v){ return H-pad - (v/maxV)*(H-2*pad); }

    // area path
    var line='', area='M'+x(0)+' '+y(data[0]);
    for(var i=0;i<data.length;i++){
      var px=x(i), py=y(data[i]);
      line += (i===0?'M':'L')+px+' '+py+' ';
      area += ' L'+px+' '+py;
    }
    area += ' L'+x(data.length-1)+' '+(H-pad)+' L'+x(0)+' '+(H-pad)+' Z';

    // suspicious markers
    var marks='';
    for(var j=0;j<susp.length;j++){
      if(susp[j]>=3){
        marks += '<circle cx="'+x(j)+'" cy="'+y(data[j])+'" r="4.5" fill="#FF5D78"/>'+
                 '<circle cx="'+x(j)+'" cy="'+y(data[j])+'" r="9" fill="none" stroke="#FF5D78" stroke-width="1" opacity="0.5"><animate attributeName="r" from="5" to="14" dur="1.4s" repeatCount="indefinite"/><animate attributeName="opacity" from="0.6" to="0" dur="1.4s" repeatCount="indefinite"/></circle>';
      }
    }
    // gridlines
    var grid='';
    for(var g=1;g<4;g++){ var gy=pad+g*((H-2*pad)/4); grid+='<line x1="'+pad+'" y1="'+gy+'" x2="'+(W-pad)+'" y2="'+gy+'" stroke="rgba(122,142,205,0.10)" stroke-width="1"/>'; }

    svg.innerHTML =
      '<defs><linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">'+
        '<stop offset="0" stop-color="#34E7F0" stop-opacity="0.35"/>'+
        '<stop offset="1" stop-color="#34E7F0" stop-opacity="0"/></linearGradient></defs>'+
      grid+
      '<path d="'+area+'" fill="url(#areaGrad)"/>'+
      '<path id="opsLine" d="'+line+'" fill="none" stroke="#34E7F0" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>'+
      marks;

    var path = document.getElementById('opsLine');
    if(path && !reduce && !chartDrawn){
      var len = path.getTotalLength();
      path.style.strokeDasharray = len;
      path.style.strokeDashoffset = len;
      path.getBoundingClientRect();
      path.style.transition = 'stroke-dashoffset 1.6s ease';
      path.style.strokeDashoffset = '0';
      chartDrawn = true;
    }
  }

  /* ---------- Detection rules ---------- */
  function rules(){
    var els = document.querySelectorAll('.rule');
    els.forEach(function(r){
      var fire = r.querySelector('.fire');
      fire.innerHTML = '⚡ '+r.getAttribute('data-fire');
      r.addEventListener('click', function(){
        var was = r.classList.contains('active');
        els.forEach(function(x){ x.classList.remove('active'); });
        if(!was) r.classList.add('active');
      });
    });
  }

  /* ---------- Tech grid ---------- */
  var techStack = [
    ['MongoDB Community','6.x','SGBD · module d\'audit natif'],
    ['Node.js','20.x LTS','Runtime backend'],
    ['Express.js','4.19.2','Framework API REST'],
    ['Mongoose','8.4.0','ODM · accès aux données'],
    ['React.js','18.3.1','Interface utilisateur'],
    ['Recharts','2.12.7','Graphiques temps réel'],
    ['node-cron','3.0.3','Planification de l\'audit'],
    ['dotenv','16.4.5','Variables d\'environnement'],
    ['cors','2.8.5','Requêtes cross-origin'],
    ['MongoDB Compass','stable','Administration visuelle'],
    ['Visual Studio Code','stable','IDE de développement'],
    ['Git','2.x','Gestion de versions']
  ];
  function techGrid(){
    var grid = document.getElementById('techGrid');
    if(!grid) return;
    grid.innerHTML = techStack.map(function(t,i){
      var delay = (i%4)+1;
      return '<div class="tech reveal d'+delay+'"><div class="tname">'+t[0]+'</div><div class="tver">v'+t[1]+'</div><div class="trole">'+t[2]+'</div></div>';
    }).join('');
  }

  /* ---------- Init ---------- */
  document.addEventListener('DOMContentLoaded', function(){
    techGrid();          // build before reveal observer attaches
    startConsole();
    nav();
    architecture();
    dashboard();
    rules();
    boot();              // boot triggers reveal on finish
  });
})();
