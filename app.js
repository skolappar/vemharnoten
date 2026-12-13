/* Vem har nöten? — minneslek för barn 4–7 år.
 *
 * Tre (eller fyra) stockar står i gläntan. Kotten lägger en nöt under en av dem,
 * lyfter så att barnet ser var den ligger, och byter sedan plats på stockarna.
 * Barnet pekar på den stock där nöten är.
 *
 * Spelet har inget förlusttillstånd: pekar barnet fel lyfter Kotten på båda
 * stockarna och visar var nöten låg, och rundan görs om med ett byte färre.
 */
(function () {
  'use strict';

  var c = document.getElementById('c');
  var ctx = c.getContext('2d');
  var W = 1024, H = 768, DPR = 1;
  window.__errs = [];
  window.onerror = function (m) { window.__errs.push(String(m)); };

  var K = {
    himmel: '#cfeaf6', himmel2: '#eef7e2',
    gras: '#8fd06e', grasD: '#5fa84a', grasL: '#a9dd88', grasM: '#77c25c',
    jord: '#c89b63', jordD: '#9a7143',
    bark: '#a9713d', barkD: '#7a4a22', barkL: '#c98f57', barkM: '#8d5a2c',
    ved: '#e9c894', vedL: '#f6ddb6', vedK: '#c79a5e',
    not: '#8a5a2b', notL: '#b8804a', notK: '#5f3a17',
    guld: '#ffd24a', guldK: '#dda52a',
    vit: '#fffdf6', ink: '#3d3529', tradK: '#6a4a26'
  };

  /* ---------------- ljud ---------------- */
  var aktx = null;
  function ac() {
    if (!aktx) {
      var T = window.AudioContext || window.webkitAudioContext;
      if (!T) return null;
      try { aktx = new T(); } catch (e) { return null; }
    }
    if (aktx.state === 'suspended') aktx.resume().catch(function () {});
    return aktx;
  }
  function ton(f, dur, vol, typ, till) {
    if (window.__tyst) return;
    var a = ac(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = typ || 'sine';
    o.frequency.setValueAtTime(f, a.currentTime);
    if (till) o.frequency.exponentialRampToValueAtTime(Math.max(30, till), a.currentTime + dur);
    g.gain.setValueAtTime(0.0001, a.currentTime);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, a.currentTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    o.connect(g); g.connect(a.destination);
    o.start(); o.stop(a.currentTime + dur + 0.02);
  }
  function brus(dur, vol, frekvens) {
    if (window.__tyst) return;
    var a = ac(); if (!a) return;
    var n = Math.max(1, Math.floor(a.sampleRate * dur));
    var buf = a.createBuffer(1, n, a.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = a.createBufferSource(); src.buffer = buf;
    var f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = frekvens || 1400; f.Q.value = 0.9;
    var g = a.createGain(); g.gain.value = vol || 0.12;
    src.connect(f); f.connect(g); g.connect(a.destination);
    src.start();
  }
  function ljudLyft() { ton(430, 0.07, 0.16, 'triangle', 300); brus(0.05, 0.05, 1800); }
  function ljudLagg() { ton(250, 0.09, 0.18, 'triangle', 170); brus(0.05, 0.05, 900); }
  function ljudByt() { brus(0.20, 0.07, 1100); ton(300, 0.16, 0.05, 'sine', 420); }
  function ljudRatt() { ton(660, 0.13, 0.20, 'triangle'); setTimeout(function () { ton(990, 0.20, 0.18, 'triangle'); }, 110); }
  function ljudNastan() { ton(330, 0.16, 0.14, 'sine', 250); }
  function ljudStjarna(n) {
    var skala = [523, 587, 659, 784, 880];
    ton(skala[Math.min(4, n)] || 660, 0.24, 0.16, 'triangle');
    setTimeout(function () { ton((skala[Math.min(4, n)] || 660) * 1.5, 0.20, 0.10, 'sine'); }, 90);
  }
  function ljudFest() {
    var skala = [523, 659, 784, 1047, 1319];
    skala.forEach(function (f, i) { setTimeout(function () { ton(f, 0.30, 0.16, 'triangle'); }, i * 130); });
  }

  /* ---------------- röst ---------------- */
  var texten = '', textTid = 9;
  function say(t) {
    texten = t; textTid = 0;
    if (window.__tyst) return false;   /* ljudet av: texten syns ändå */
    if (window.__rost && window.__rost(t)) return true;
    return false;
  }

  /* ---------------- Skolappars kodsnutt (klassläget) ---------------- */
  function sk(namn, varde) {
    try { if (window.skolappar && window.skolappar.event) window.skolappar.event(namn, varde); } catch (e) {}
  }

  /* ---------------- ljud av och på ---------------- */
  var ljudknapp = document.getElementById('ljudknapp');
  window.__tyst = false;
  function visaLjud() {
    if (!ljudknapp) return;
    ljudknapp.classList.toggle('av', !!window.__tyst);
    ljudknapp.setAttribute('aria-pressed', window.__tyst ? 'true' : 'false');
    ljudknapp.setAttribute('aria-label', window.__tyst ? 'Sätt på ljudet' : 'Stäng av ljudet');
  }
  if (ljudknapp) {
    ljudknapp.addEventListener('click', function () {
      window.__tyst = !window.__tyst;
      if (window.__tyst) {
        if (window.__rostStopp) window.__rostStopp();
        sk('sound_off');
      }
      visaLjud();
    });
    visaLjud();
  }

  /* ---------------- rundor ---------------- */
  var RUNDOR = [
    { n: 3, byten: 2, dur: 1.05 },
    { n: 3, byten: 3, dur: 0.90 },
    { n: 3, byten: 4, dur: 0.78 },
    { n: 4, byten: 4, dur: 0.68 }
  ];

  var G = {
    fas: 'intro', tid: 0, fasT: 0, lvl: 0, stj: 0, forsok: 0,
    n: 3, stumpar: [], byten: [], bi: 0, swapA: null, swapB: null, swapU: 0,
    gissT: 0, hintT: 99, ratt: false, felStump: null, festT: 0,
    startRuta: null, igenRuta: null, partiklar: [],
    kottenGlad: 0, kottenPek: 0, dammT: 0
  };
  /* how far a stump tips over on its edge to show what is under it (radians) */
  var TIP = 0.66;
  var L = {};

  function layout() {
    var land = W > H * 1.02;
    L.land = land;
    var n = Math.max(2, G.n);
    if (land) {
      /* landscape: Kotten stands on the ground to the left of the stumps */
      L.gy = H * 0.845;
      L.ks = Math.min(W, H) * 0.165;
      L.kx = Math.max(L.ks * 0.62, W * 0.115);
      L.kgy = L.gy;
      var vanster = L.kx + L.ks * 0.60 + Math.max(8, W * 0.012);
      var hoger = W - Math.max(8, W * 0.012);
      L.sw = Math.min((hoger - vanster) / (n - 1) * 0.62, H * 0.235, W * 0.20);
      L.sw = Math.max(34, L.sw);
      L.xL = vanster + L.sw * 0.5;
      L.xR = hoger - L.sw * 0.5;
    } else {
      /* portrait: the stumps get the whole width on a higher ground line,
         Kotten stands in the grass in front of them and speaks from there */
      var m = Math.max(10, W * 0.03);
      L.gy = H * 0.64;
      L.ks = Math.min(W * 0.30, H * 0.17);
      L.kx = m + L.ks * 0.52;
      L.kgy = H - Math.max(22, H * 0.045);
      var cell = (W - 2 * m) / n;
      L.sw = Math.max(34, Math.min(cell * 0.74, H * 0.20));
      L.xL = m + cell / 2;
      L.xR = W - m - cell / 2;
    }
    L.cell = (L.xR - L.xL) / (n - 1);
    L.sh = L.sw * 1.02;
    L.nutR = L.sw * 0.19;
    L.fs = Math.max(15, Math.min(W * 0.040, H * 0.040, 26));
    L.stjR = Math.max(10, Math.min(W, H) * 0.020);
    L.stjY = Math.max(28, H * 0.055);
    L.pekR = Math.max(46, L.sw * 0.42);
    L.pek = L.pek || { x: W / 2, y: H / 2 };
  }

  /* Kotten's middle, for taps on her */
  function kottenMitt() {
    return { x: L.kx, y: L.kgy - L.ks * 0.45, r: L.ks * 0.55 };
  }

  function slotX(i) {
    if (G.n <= 1) return (L.xL + L.xR) / 2;
    return L.xL + (L.xR - L.xL) * i / (G.n - 1);
  }

  function stallIn() {
    for (var i = 0; i < G.stumpar.length; i++) {
      var st = G.stumpar[i];
      st.px = slotX(st.slot);
      st.py = 0;
    }
  }

  function nyStump(i) {
    /* lift 0..1 = how far it has tipped up; py = height above the ground while hopping;
       lane 0..1 = how far it is in the front lane while sliding */
    return { slot: i, nut: false, lift: 0, liftMal: 0, dir: 1, px: 0, py: 0, lane: 0,
             stretch: 0, lean: 0, squash: 0, skak: 0, glod: 0 };
  }

  /* Which way stumps tip: to the right, except the rightmost one, which tips left to stay on
     screen. When its left neighbour is up at the same time, that one tips left too, so the two
     never fall into each other (stumps tipping the same way never touch). */
  function tippa(lista) {
    var sista = false, i;
    for (i = 0; i < lista.length; i++) if (lista[i].slot === G.n - 1) sista = true;
    for (i = 0; i < lista.length; i++) {
      var sl = lista[i].slot;
      lista[i].dir = (sl === G.n - 1 || (sista && sl === G.n - 2)) ? -1 : 1;
      lista[i].liftMal = 1;
    }
  }

  function byggByten(antal, n) {
    var par = [], forra = null;
    for (var k = 0; k < antal; k++) {
      var a, b, försok = 0;
      do {
        a = Math.floor(Math.random() * n);
        b = Math.floor(Math.random() * n);
        försok++;
      } while ((a === b || (forra && a === forra[0] && b === forra[1])) && försok < 40);
      if (a === b) b = (a + 1) % n;
      forra = [a, b];
      par.push([a, b]);
    }
    return par;
  }

  /* forst: en replik som ska höras klart innan rundan börjar (t.ex. »Nu blir det svårare!«) */
  function nyRunda(forst) {
    var R = RUNDOR[Math.min(RUNDOR.length - 1, G.lvl)];
    var byten = Math.max(1, R.byten - Math.min(2, G.forsok));
    G.n = R.n;
    G.stumpar = [];
    for (var i = 0; i < G.n; i++) {
      G.stumpar.push(nyStump(i));
    }
    G.stumpar[Math.floor(Math.random() * G.n)].nut = true;
    G.byten = byggByten(byten, G.n);
    G.bi = 0; G.swapA = null; G.swapB = null; G.swapU = 0;
    G.fas = 'visa'; G.fasT = 0; G.ratt = false; G.felStump = null;
    G.hintT = 99; G.hjalpt = false;
    layout(); stallIn();
    var forsta = G.lvl === 0 && G.forsok === 0 ? 'Titta på nöten!' : 'Titta noga!';
    if (forst) {
      say(forst);
      G.vantaRepl = forsta;   /* sägs när fasT når 0 */
      G.fasT = -1.4;
    } else {
      G.vantaRepl = null;
      say(forsta);
    }
  }

  function borja() {
    G.lvl = 0; G.stj = 0; G.forsok = 0; G.partiklar = []; G.direkt = 0;
    sk('round_start'); sk('level', 1);
    nyRunda();
  }

  function omstart() {
    G.lvl = 0; G.stj = 0; G.forsok = 0; G.partiklar = []; G.festT = 0; G.direkt = 0;
    sk('round_start'); sk('level', 1);
    nyRunda();
  }

  function nasta() {
    if (G.lvl + 1 >= RUNDOR.length) { fest(); return; }
    G.lvl++; G.forsok = 0;
    sk('level', G.lvl + 1);
    nyRunda('Nu blir det svårare!');
  }

  function fest() {
    G.fas = 'fest'; G.festT = 0; G.stj = RUNDOR.length;
    /* resultatet: andelen omgångar där nöten hittades direkt, utan fel och utan glöd */
    sk('round_done', Math.round(100 * (G.direkt || 0) / RUNDOR.length));
    ljudFest();
    texten = 'Fest! Du hittade alla!'; textTid = 0;
    if (!window.__tyst && window.__rostFler) window.__rostFler(['Fest! Du hittade alla!', 'En gång till?']);
    else say('Fest! Du hittade alla!');
    for (var i = 0; i < 26; i++) konfetti();
  }

  function gnistor(x, y, n) {
    for (var i = 0; i < n; i++) {
      G.partiklar.push({
        x: x, y: y, vx: (Math.random() - 0.5) * 300, vy: -Math.random() * 250 - 50,
        liv: 1, r: 3 + Math.random() * 5, rot: Math.random() * 6.28,
        f: [K.guld, K.vit, K.grasL, '#ffb3a0'][i % 4]
      });
    }
  }
  /* a little dust where a stump slides or lands */
  function damm(x, y, n) {
    for (var i = 0; i < n; i++) {
      G.partiklar.push({
        x: x + (Math.random() - 0.5) * L.sw * 0.9, y: y - 2, vx: (Math.random() - 0.5) * 70,
        vy: -12 - Math.random() * 26, liv: 0.8, r: 3 + Math.random() * 4, rot: 0, damm: 1,
        f: 'rgba(160,128,86,0.55)'
      });
    }
  }
  function konfetti() {
    G.partiklar.push({
      x: Math.random() * W, y: -20, vx: (Math.random() - 0.5) * 90, vy: 60 + Math.random() * 130,
      liv: 1, r: 4 + Math.random() * 6, rot: Math.random() * 6.28, konf: 1,
      f: [K.guld, '#ff9fb2', '#8fd8ff', '#b6f0a0', K.vit][Math.floor(Math.random() * 5)]
    });
  }

  function peka() {
    /* vilken stock pekar fingret på? hela stocken är tryckyta, plus pekradie */
    var bäst = null, bästD = 1e9;
    for (var i = 0; i < G.stumpar.length; i++) {
      var st = G.stumpar[i];
      var d = Math.abs(L.pek.x - st.px);
      var yOk = L.pek.y > L.gy - L.sh * 1.2 - L.pekR && L.pek.y < L.gy + L.pekR;
      if (yOk && d < bästD) { bästD = d; bäst = st; }
    }
    if (bäst && bästD < Math.max(L.sw * 0.72, Math.min(62, L.cell * 0.5))) return bäst;
    return null;
  }

  function gissa(st) {
    G.gissT = 0;
    if (st.nut) {
      if (G.forsok === 0 && !G.hjalpt) G.direkt = (G.direkt || 0) + 1;
      G.ratt = true; G.fas = 'ratt'; G.fasT = 0;
      G.kottenPek = 0;
      tippa([st]);
      ljudRatt(); ljudStjarna(G.lvl);
      gnistor(st.px, L.gy - L.sh * 0.5, 18);
      G.kottenGlad = 1;
      say('Rätt! Du hittade den!');
    } else {
      G.fas = 'fel'; G.fasT = 0; G.felStump = st;
      G.kottenPek = 0;
      sk('hint');
      /* both stumps will be up in a moment: choose their direction together */
      tippa([st, rattStump()]);
      rattStump().liftMal = 0;
      st.skak = 1;
      ljudNastan();
      say('Här var den inte.');
    }
  }

  function rattStump() {
    for (var i = 0; i < G.stumpar.length; i++) if (G.stumpar[i].nut) return G.stumpar[i];
    return null;
  }

  /* ---------------- uppdatering ---------------- */
  function uppdatera(dt) {
    G.tid += dt; G.fasT += dt; textTid += dt;
    if (G.hintT < 90) G.hintT += dt;
    if (G.kottenGlad > 0) G.kottenGlad = Math.max(0, G.kottenGlad - dt * 0.8);
    /* Kotten keeps pointing for about four seconds */
    if (G.kottenPek > 0) G.kottenPek = Math.max(0, G.kottenPek - dt * 0.25);

    for (var i = G.partiklar.length - 1; i >= 0; i--) {
      var p = G.partiklar[i];
      p.vy += (p.konf ? 60 : p.damm ? 40 : 900) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * (p.konf ? 3 : 6);
      if (p.damm) p.r += dt * 14;
      p.liv -= dt * (p.konf ? 0.22 : p.damm ? 1.9 : 1.5);
      if (p.liv <= 0 || p.y > H + 40) G.partiklar.splice(i, 1);
    }

    /* lyft och sänk mjukt */
    for (i = 0; i < G.stumpar.length; i++) {
      var st = G.stumpar[i];
      st.lift += (st.liftMal - st.lift) * Math.min(1, dt * 9);
      if (st.skak > 0) st.skak = Math.max(0, st.skak - dt * 2.2);
      if (st.squash > 0) st.squash = Math.max(0, st.squash - dt * 5);
    }

    if (G.fas === 'visa') {
      if (G.vantaRepl && G.fasT >= 0) { say(G.vantaRepl); G.vantaRepl = null; }
      var r = rattStump();
      if (G.fasT > 0.30 && r && r.liftMal < 0.5 && !r.visad) { r.visad = true; tippa([r]); ljudLyft(); }
      if (G.fasT > 1.75 && r && r.liftMal > 0.5) { r.liftMal = 0; ljudLagg(); }
      if (G.fasT > 2.15) {
        G.fas = 'byt'; G.fasT = 0;
        say('Nu byter stockarna plats!');
      }
      return;
    }

    if (G.fas === 'byt') {
      var R = RUNDOR[Math.min(RUNDOR.length - 1, G.lvl)];
      var dur = R.dur * (1 + 0.14 * Math.min(2, G.forsok));
      if (G.swapA === null) {
        if (G.bi >= G.byten.length) {
          /* vänta tills »Nu byter stockarna plats!« (1,6 s) har hörts klart */
          if (G.fasT > 0.25 && textTid > 1.7) { G.fas = 'gissa'; G.fasT = 0; G.gissT = 0; say('Var är nöten?'); }
          return;
        }
        G.swapA = G.stumpar[G.byten[G.bi][0]];
        G.swapB = G.stumpar[G.byten[G.bi][1]];
        G.swapU = 0;
        ljudByt();
      }
      G.swapU += dt / dur;
      var u = Math.min(1, G.swapU);
      var e = u * u * (3 - 2 * u);
      var ax = slotX(G.swapA.slot), bx = slotX(G.swapB.slot);
      G.swapA.px = ax + (bx - ax) * e;
      G.swapB.px = bx + (ax - bx) * e;
      /* Leapfrog: one stump slides along the ground in the front lane, the other hops over it
         (over any stump in between too). Both stay readable and never cover each other fully. */
      var hoppar = G.bi % 2 ? G.swapA : G.swapB;
      var glider = hoppar === G.swapA ? G.swapB : G.swapA;
      var hopH = L.sh * (Math.abs(G.swapA.slot - G.swapB.slot) > 1 ? 1.12 : 0.78);
      var bage = Math.sin(Math.PI * u);
      hoppar.py = bage * hopH;
      hoppar.stretch = bage * 0.07;
      hoppar.lean = Math.sin(Math.PI * 2 * u) * 0.12 * (hoppar === G.swapA ? Math.sign(bx - ax) : Math.sign(ax - bx));
      glider.py = 0;
      glider.lane = bage;
      G.dammT += dt;
      if (G.dammT > 0.07 && u < 0.95) { G.dammT = 0; damm(glider.px, L.gy + L.sw * 0.10 * glider.lane, 1); }
      if (G.swapU >= 1) {
        var sa = G.swapA.slot;
        G.swapA.slot = G.swapB.slot; G.swapB.slot = sa;
        G.swapA.px = slotX(G.swapA.slot); G.swapB.px = slotX(G.swapB.slot);
        hoppar.squash = 1;
        damm(hoppar.px, L.gy, 5);
        [G.swapA, G.swapB].forEach(function (s2) { s2.py = 0; s2.lane = 0; s2.stretch = 0; s2.lean = 0; });
        G.swapA = null; G.swapB = null;
        G.bi++;
        G.fasT = 0;
      }
      return;
    }

    if (G.fas === 'gissa') {
      G.gissT += dt;
      if (G.hintT > 6 && G.gissT > 6.5) {
        G.hintT = 0;
        say('Var är nöten?');
      }
      /* the hint: the right stump glows and Kotten points at it; the glow then settles
         to a soft light that stays until the child chooses */
      if (G.gissT > 13 && !G.hjalpt) {
        var rr = rattStump();
        G.hjalpt = true;
        if (rr) { rr.glod = 1; G.kottenPek = 1; say('Titta här!'); sk('hint'); }
      }
      for (i = 0; i < G.stumpar.length; i++) {
        var sg = G.stumpar[i];
        if (sg.glod > 0.4) sg.glod = Math.max(0.4, sg.glod - dt * 0.16);
      }
      return;
    }

    if (G.fas === 'fel') {
      if (G.fasT > 1.3 && G.felStump && G.felStump.liftMal > 0.5 && !G.felVisad) {
        G.felVisad = true;
        var rn = rattStump();
        if (rn) { rn.liftMal = 1; ljudLyft(); }
        say('Här var den!');
      }
      if (G.fasT > 2.9) {
        G.felVisad = false;
        G.forsok++;
        G.stumpar.forEach(function (s) { s.liftMal = 0; });
        G.fas = 'paus'; G.fasT = 0;
      }
      return;
    }

    if (G.fas === 'paus') {
      if (G.fasT > 0.6) nyRunda();
      return;
    }

    if (G.fas === 'ratt') {
      if (G.fasT > 2.1) {
        G.stj = Math.min(RUNDOR.length, G.lvl + 1);
        nasta();
      }
      return;
    }

    if (G.fas === 'fest') {
      G.festT += dt;
      if (Math.random() < dt * 2.2) konfetti();
    }
  }

  /* ---------------- ritning ---------------- */
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function stjarna(x, y, r, fylld) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 ? r * 0.45 : r;
      var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (fylld) { ctx.fillStyle = K.guld; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = K.guldK; ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,100,70,0.45)'; ctx.stroke(); }
  }
  function text(t, x, y, fs, farg, align) {
    ctx.font = 'bold ' + fs + 'px "Trebuchet MS", ui-rounded, sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = farg || K.ink;
    ctx.fillText(t, x, y);
  }
  /* split a line in two at the space nearest the middle when it does not fit */
  function rader(t, fs, maxW) {
    ctx.font = 'bold ' + fs + 'px "Trebuchet MS", sans-serif';
    if (ctx.measureText(t).width <= maxW) return [t];
    var mitt = t.length / 2, bast = -1;
    for (var i = 0; i < t.length; i++) if (t[i] === ' ' && (bast < 0 || Math.abs(i - mitt) < Math.abs(bast - mitt))) bast = i;
    if (bast < 0) return [t];
    return [t.slice(0, bast), t.slice(bast + 1)];
  }
  function textRader(t, x, y, fs, farg, maxW) {
    var r = rader(t, fs, maxW);
    for (var i = 0; i < r.length; i++) text(r[i], x, y + i * fs * 1.25, fs, farg);
  }
  function pillBredd(t, fs, maxW) {
    var pad = fs * 0.75, r = rader(t, fs, maxW - 2 * pad), w = 0;
    ctx.font = 'bold ' + fs + 'px "Trebuchet MS", sans-serif';
    for (var i = 0; i < r.length; i++) w = Math.max(w, ctx.measureText(r[i]).width);
    return Math.min(maxW, w + 2 * pad);
  }
  /* a rounded label; wraps to two lines when it is wider than maxW. Returns its box. */
  function pill(t, x, y, fs, maxW) {
    maxW = maxW || W * 0.9;
    var r = rader(t, fs, maxW - 1.5 * fs);
    var w = pillBredd(t, fs, maxW);
    var i;
    var h = fs * 1.9 + (r.length - 1) * fs * 1.25;
    rr(x - w / 2, y - h / 2, w, h, Math.min(h / 2, fs * 0.95));
    ctx.fillStyle = 'rgba(255,253,246,0.90)'; ctx.fill();
    for (i = 0; i < r.length; i++) text(r[i], x, y - (r.length - 1) * fs * 0.625 + i * fs * 1.25, fs, K.tradK);
    return { x: x - w / 2, y: y - h / 2, w: w, h: h };
  }

  function ritaBak() {
    var g = ctx.createLinearGradient(0, 0, 0, L.gy);
    g.addColorStop(0, K.himmel); g.addColorStop(1, K.himmel2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    /* sol */
    ctx.beginPath(); ctx.arc(W * 0.87, H * 0.13, Math.min(W, H) * 0.068, 0, 6.29);
    ctx.fillStyle = 'rgba(255,214,110,0.50)'; ctx.fill();
    /* träd i bakgrunden */
    for (var i = 0; i < 5; i++) {
      var tx = W * (0.05 + i * 0.235), ty = L.gy - Math.min(W, H) * 0.012;
      var ts = Math.min(W, H) * (0.040 + (i % 2) * 0.012);
      ctx.fillStyle = K.barkD; ctx.fillRect(tx - ts * 0.11, ty - ts * 1.15, ts * 0.22, ts * 1.15);
      ctx.beginPath(); ctx.arc(tx, ty - ts * 1.35, ts, 0, 6.29);
      ctx.fillStyle = i % 2 ? K.grasD : K.grasM; ctx.fill();
    }
    /* mark */
    ctx.fillStyle = K.gras; ctx.fillRect(0, L.gy, W, H - L.gy);
    ctx.fillStyle = K.grasL;
    for (i = 0; i < 11; i++) {
      var gx = (i * 0.096 + 0.02) * W, gw = W * 0.055;
      ctx.beginPath(); ctx.ellipse(gx, L.gy + 10, gw, 10, 0, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = 'rgba(80,150,60,0.20)';
    ctx.fillRect(0, L.gy - 2, W, 4);
    /* grässtrån och små blommor */
    for (i = 0; i < 26; i++) {
      var bx = (i * 0.0385 + 0.012) * W, by = L.gy + 16 + (i % 4) * 9;
      ctx.strokeStyle = i % 3 ? 'rgba(80,150,60,0.55)' : 'rgba(120,190,90,0.65)';
      ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 4, by - 9, bx + 8, by - 13); ctx.stroke();
      if (i % 7 === 0) {
        ctx.beginPath(); ctx.arc(bx + 9, by - 15, 3.4, 0, 6.29);
        ctx.fillStyle = i % 14 ? '#fff6d8' : '#ffb3a0'; ctx.fill();
      }
    }
  }

  function ritaKotten() {
    var bob = Math.sin(G.tid * 1.7) * L.ks * 0.008;
    var glad = G.kottenGlad;
    var y = L.kgy + bob - (G.fas === 'fest' ? Math.abs(Math.sin(G.festT * 4.2)) * L.ks * 0.06 : 0);
    /* the raised arm (kotten.js turns it by wave × 0.45 rad around its shoulder) */
    var vinka = Math.min(1, glad * 0.9 + 0.10);
    var mal = G.kottenPek > 0 && G.fas === 'gissa' ? rattStump() : null;
    if (mal) {
      /* point the arm straight at the right stump */
      var s = L.ks / 120;
      var axl = { x: L.kx + 38 * s, y: y - 31 * s };
      var vinkel = Math.atan2(L.gy - L.sh * 0.55 - axl.y, mal.px - axl.x);
      var vrid = Math.max(-0.4, Math.min(2.3, vinkel + 1.064));
      var andel = Math.min(1, G.kottenPek * 4);
      vinka = vinka + (vrid / 0.45 - vinka) * andel;
      /* where the paw is (the arm runs 10, -19 from the shoulder in kotten.js units) */
      var rot = vinka * 0.45;
      L.tass = { x: axl.x + (10 * Math.cos(rot) + 19 * Math.sin(rot)) * s,
                 y: axl.y + (10 * Math.sin(rot) - 19 * Math.cos(rot)) * s };
    } else {
      L.tass = null;
    }
    ctx.save();
    ctx.translate(0, y);
    if (window.KOTTEN && KOTTEN.drawAtFeet) {
      KOTTEN.drawAtFeet(ctx, L.kx, 0, L.ks, { wave: vinka });
    }
    ctx.restore();
  }

  function ritaNot(x, y, r, glod) {
    if (glod > 0) {
      ctx.beginPath(); ctx.arc(x, y, r * (2.1 + 0.25 * Math.sin(G.tid * 6)), 0, 6.29);
      ctx.fillStyle = 'rgba(255,210,74,' + (0.20 * glod).toFixed(3) + ')'; ctx.fill();
    }
    /* skugga */
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.85, r * 0.85, r * 0.30, 0, 0, 6.29);
    ctx.fillStyle = 'rgba(60,70,30,0.16)'; ctx.fill();
    /* nöten */
    var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r * 1.2);
    g.addColorStop(0, K.notL); g.addColorStop(1, K.not);
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.02, 0, 0, 6.29);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.10); ctx.strokeStyle = K.notK; ctx.stroke();
    /* mössa */
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.52, r * 0.94, r * 0.48, 0, Math.PI, 0);
    ctx.fillStyle = '#a26a33'; ctx.fill();
    ctx.strokeStyle = K.notK; ctx.stroke();
    /* liten spets */
    ctx.beginPath(); ctx.arc(x, y - r * 1.00, r * 0.13, 0, 6.29); ctx.fillStyle = K.notK; ctx.fill();
    /* glans */
    ctx.beginPath(); ctx.ellipse(x - r * 0.30, y + r * 0.15, r * 0.16, r * 0.26, -0.4, 0, 6.29);
    ctx.fillStyle = 'rgba(255,255,255,0.30)'; ctx.fill();
  }

  /* the stump's outline, standing with its foot at (x, bas) */
  function stumpForm(x, bas, sw, sh) {
    var topp = bas - sh;
    ctx.beginPath();
    ctx.moveTo(x - sw / 2, bas);
    ctx.lineTo(x - sw / 2, topp + sw * 0.14);
    ctx.quadraticCurveTo(x - sw / 2, topp, x, topp);
    ctx.quadraticCurveTo(x + sw / 2, topp, x + sw / 2, topp + sw * 0.14);
    ctx.lineTo(x + sw / 2, bas);
    /* the round front edge of the foot */
    ctx.ellipse(x, bas, sw / 2, sw * 0.13, 0, 0, Math.PI);
    ctx.closePath();
  }

  function ritaStump(st) {
    var sw = L.sw, sh = L.sh;
    var x = st.px + Math.sin(st.skak * 22) * st.skak * sw * 0.05;
    /* the slider's front lane: a little lower on the screen and a little bigger */
    var mark = L.gy + st.lane * sw * 0.10;
    var bas = mark - st.py;
    var skala = 1 + st.lane * 0.07;

    /* skugga på marken – mindre när stocken är i luften */
    var k = 1 - Math.min(0.6, st.py / (sh * 1.4));
    ctx.beginPath();
    ctx.ellipse(x, mark + 4, sw * 0.56 * k * skala, sw * 0.15 * k * skala, 0, 0, 6.29);
    ctx.fillStyle = 'rgba(50,70,30,' + (0.20 * k).toFixed(3) + ')'; ctx.fill();

    /* the hint: a warm light behind the right stump */
    if (st.glod > 0) {
      var puls = 1 + 0.06 * Math.sin(G.tid * 5);
      var hg = ctx.createRadialGradient(x, bas - sh * 0.5, sw * 0.2, x, bas - sh * 0.5, sw * 1.05 * puls);
      hg.addColorStop(0, 'rgba(255,214,80,' + (0.85 * st.glod).toFixed(3) + ')');
      hg.addColorStop(1, 'rgba(255,214,80,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.ellipse(x, bas - sh * 0.5, sw * 1.05 * puls, sh * 0.95 * puls, 0, 0, 6.29); ctx.fill();
    }

    /* nöten ligger på marken, på den sida som stocken lyfts från */
    if (st.nut && st.lift > 0.03) {
      var nx = x - st.dir * sw * 0.13;
      ctx.save(); ctx.globalAlpha = Math.min(1, st.lift * 2);
      ritaNot(nx, L.gy - L.nutR * 0.95, L.nutR, st.lift > 0.9 ? 0.5 : 0);
      ctx.restore();
    }

    ctx.save();
    /* tipping: the stump turns on the edge of its foot that stays on the ground */
    if (st.lift > 0.001) {
      var vx = x + st.dir * sw / 2;
      ctx.translate(vx, bas); ctx.rotate(st.dir * st.lift * TIP); ctx.translate(-vx, -bas);
    }
    /* a hopping stump leans a little the way it travels */
    if (st.lean) { ctx.translate(x, bas); ctx.rotate(st.lean); ctx.translate(-x, -bas); }
    /* squash and stretch around the foot while hopping and landing */
    var sy = skala * (1 + st.stretch - st.squash * 0.10);
    var sx = skala * (1 - st.stretch * 0.5 + st.squash * 0.08);
    ctx.translate(x, bas); ctx.scale(sx, sy); ctx.translate(-x, -bas);

    var topp = bas - sh;
    /* stockens kropp */
    var g = ctx.createLinearGradient(x - sw / 2, 0, x + sw / 2, 0);
    g.addColorStop(0, K.barkD); g.addColorStop(0.22, K.barkM);
    g.addColorStop(0.48, K.bark); g.addColorStop(0.75, K.barkL); g.addColorStop(1, K.barkD);
    stumpForm(x, bas, sw, sh);
    ctx.fillStyle = g; ctx.fill();

    /* barkränder */
    ctx.strokeStyle = 'rgba(90,55,22,0.30)'; ctx.lineWidth = Math.max(1.5, sw * 0.014);
    for (var i = 0; i < 4; i++) {
      var bx = x - sw * 0.34 + i * sw * 0.22;
      ctx.beginPath();
      ctx.moveTo(bx, topp + sw * 0.24);
      ctx.quadraticCurveTo(bx + sw * 0.03, (topp + bas) / 2, bx - sw * 0.01, bas - sh * 0.10);
      ctx.stroke();
    }

    /* foten: when the stump tips up, its hollow underside shows */
    ctx.beginPath();
    ctx.ellipse(x, bas, sw / 2, sw * 0.13, 0, 0, Math.PI);
    ctx.fillStyle = 'rgba(60,40,18,0.35)'; ctx.fill();
    if (st.lift > 0.05) {
      ctx.beginPath();
      ctx.ellipse(x, bas, sw / 2 * 0.98, sw * 0.13 * (0.4 + st.lift * 0.6), 0, 0, 6.29);
      ctx.fillStyle = '#5e3a19'; ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, bas, sw * 0.40, sw * 0.09 * (0.4 + st.lift * 0.6), 0, 0, 6.29);
      ctx.fillStyle = '#3e2510'; ctx.fill();
    }

    /* sågytan ovanpå */
    var g2 = ctx.createRadialGradient(x - sw * 0.15, topp - sw * 0.04, sw * 0.04, x, topp, sw * 0.55);
    g2.addColorStop(0, K.vedL); g2.addColorStop(1, K.ved);
    ctx.beginPath(); ctx.ellipse(x, topp, sw / 2, sw * 0.155, 0, 0, 6.29);
    ctx.fillStyle = g2; ctx.fill();
    ctx.lineWidth = Math.max(2, sw * 0.018); ctx.strokeStyle = K.vedK; ctx.stroke();
    /* årsringar */
    ctx.strokeStyle = 'rgba(160,120,70,0.45)';
    ctx.lineWidth = Math.max(1, sw * 0.008);
    for (i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(x, topp, sw * 0.5 * i / 4.2, sw * 0.155 * i / 4.2, 0, 0, 6.29);
      ctx.stroke();
    }

    /* mossa vid foten, bara när stocken står still */
    if (st.lift < 0.15 && st.py < 1 && st.lane < 0.05) {
      ctx.beginPath();
      ctx.ellipse(x - sw * 0.30, bas - sw * 0.02, sw * 0.16, sw * 0.055, 0, 0, 6.29);
      ctx.fillStyle = 'rgba(110,180,80,0.55)'; ctx.fill();
    }
    ctx.restore();
  }

  /* the hint arrow: bounces above the right stump while Kotten points */
  function ritaPil() {
    var st = G.fas === 'gissa' ? rattStump() : null;
    if (!st || G.kottenPek <= 0) return;
    var a = Math.min(1, G.kottenPek * 3);
    /* golden sparkles run from Kotten's paw to the stump she points at */
    if (L.tass) {
      var mx = st.px - Math.sign(st.px - L.tass.x) * L.sw * 0.45, my = L.gy - L.sh * 0.55;
      var len = Math.hypot(mx - L.tass.x, my - L.tass.y);
      var steg = Math.max(14, L.sw * 0.16), fas = (G.tid * 60) % steg;
      for (var d = fas + steg * 0.5; d < len; d += steg) {
        var f = d / len;
        ctx.beginPath();
        ctx.arc(L.tass.x + (mx - L.tass.x) * f, L.tass.y + (my - L.tass.y) * f, Math.max(2.5, L.sw * 0.025) * (0.7 + 0.5 * f), 0, 6.29);
        ctx.fillStyle = 'rgba(255,200,40,' + (a * (0.45 + 0.5 * f)).toFixed(3) + ')';
        ctx.fill();
      }
    }
    var s = Math.max(16, L.sw * 0.26);
    var x = st.px, y = L.gy - L.sh - s * 0.9 - Math.abs(Math.sin(G.tid * 5)) * s * 0.55;
    ctx.save(); ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.32, y - s * 1.1);
    ctx.lineTo(x + s * 0.32, y - s * 1.1);
    ctx.lineTo(x + s * 0.32, y - s * 0.45);
    ctx.lineTo(x + s * 0.72, y - s * 0.45);
    ctx.lineTo(x, y + s * 0.35);
    ctx.lineTo(x - s * 0.72, y - s * 0.45);
    ctx.lineTo(x - s * 0.32, y - s * 0.45);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = K.guld; ctx.fill();
    ctx.lineWidth = Math.max(2.5, s * 0.10); ctx.strokeStyle = K.guldK; ctx.stroke();
    ctx.restore();
  }

  function ritaStumpar() {
    /* still stumps first, then those tipped up, then the slider, then the one hopping over it */
    function lag(s) {
      if (s === G.swapA || s === G.swapB) return s.py > 0.5 || s.stretch > 0 ? 3 : 2;
      return s.lift > 0.02 ? 1 : 0;
    }
    var ord = G.stumpar.slice().sort(function (a, b) { return (lag(a) - lag(b)) || (a.px - b.px); });
    for (var i = 0; i < ord.length; i++) ritaStump(ord[i]);
    ritaPil();
  }

  function ritaStjarnor() {
    var n = RUNDOR.length, gap = L.stjR * 2.6;
    var x0 = W / 2 - (n - 1) * gap / 2;
    for (var i = 0; i < n; i++) stjarna(x0 + i * gap, L.stjY, L.stjR, i < G.stj);
  }

  function ritaHjul(r, text2) {
    var cx = r.x + r.w / 2, cy = r.y + r.h / 2, rad = Math.min(r.w, r.h) * 0.42;
    var p = 1 + 0.04 * Math.sin(G.tid * 6.0);
    ctx.beginPath(); ctx.arc(cx, cy, rad * p * 1.18, 0, 6.29);
    ctx.fillStyle = 'rgba(255,210,74,0.28)'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, rad * p, 0, 6.29);
    ctx.fillStyle = K.vit; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(150,120,80,0.35)'; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - rad * 0.22, cy - rad * 0.38);
    ctx.lineTo(cx + rad * 0.42, cy);
    ctx.lineTo(cx - rad * 0.22, cy + rad * 0.38);
    ctx.closePath();
    ctx.fillStyle = K.tradK; ctx.fill();
    if (text2) pill(text2, cx, r.y + r.h + Math.max(18, L.fs * 1.1), Math.max(14, L.fs * 0.86));
  }

  function ritaIntro() {
    var fs = Math.max(22, Math.min(W * 0.072, H * 0.082, 52));
    var ty = Math.max(H * 0.15, L.stjY + L.stjR + fs);
    text('Vem har nöten?', W / 2, ty, fs, K.tradK);
    textRader('Titta var nöten göms — håll koll när stockarna byter plats',
              W / 2, ty + fs * 0.95, Math.max(14, Math.min(fs * 0.36, 22)), 'rgba(90,70,45,0.85)', W - 32);
    ritaHjul(G.startRuta, 'Börja');
  }

  function ritaFest() {
    var fs = Math.max(22, Math.min(W * 0.068, H * 0.078, 48));
    text('Fest! Du hittade alla!', W / 2, Math.max(H * 0.15, L.stjY + L.stjR + fs), fs, K.tradK);
    ritaHjul(G.igenRuta, 'En gång till?');
  }

  /* what was just said: at the bottom in landscape, as Kotten's speech bubble in portrait */
  function ritaReplik(al) {
    var fs = Math.max(15, L.fs * 0.86);
    ctx.save(); ctx.globalAlpha = al;
    if (L.land) {
      pill(texten, W / 2, H - Math.max(30, H * 0.045), fs);
    } else {
      /* the bubble starts just right of Kotten, with a short tail to her */
      var v = L.kx + L.ks * 0.58 + fs * 0.8, h = W - Math.max(10, W * 0.03);
      var cy = L.kgy - L.ks * 0.62;
      var bw = pillBredd(texten, fs, h - v);
      var box = pill(texten, v + bw / 2, cy, fs, h - v);
      /* a small tail towards Kotten */
      ctx.beginPath();
      ctx.moveTo(box.x + 2, cy - fs * 0.35);
      ctx.lineTo(L.kx + L.ks * 0.46, cy + fs * 0.25);
      ctx.lineTo(box.x + 2, cy + fs * 0.30);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,253,246,0.90)'; ctx.fill();
    }
    ctx.restore();
  }

  function rita() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ritaBak();
    ritaKotten();
    if (G.fas !== 'fest') ritaStumpar();

    /* pekhjälp: en mjuk ring runt stockarna när det är barnets tur */
    if (G.fas === 'gissa' && G.gissT > 1.2) {
      var a = 0.18 + 0.12 * Math.sin(G.tid * 3.2);
      var rx = Math.min(L.sw * 0.72, L.cell * 0.48);
      for (var i = 0; i < G.stumpar.length; i++) {
        var st = G.stumpar[i];
        ctx.beginPath();
        ctx.ellipse(st.px, L.gy - L.sh * 0.5, rx, L.sh * 0.74, 0, 0, 6.29);
        ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
        ctx.lineWidth = 4; ctx.stroke();
      }
    }

    for (i = 0; i < G.partiklar.length; i++) {
      var p = G.partiklar[i];
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, p.liv));
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.f;
      if (p.damm) { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 6.29); ctx.fill(); }
      else ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * (p.konf ? 1.6 : 1));
      ctx.restore();
    }

    ritaStjarnor();

    if (G.fas === 'intro') ritaIntro();
    else if (G.fas === 'fest') ritaFest();

    if (textTid < 3.2 && texten && G.fas !== 'intro' && G.fas !== 'fest') {
      ritaReplik(textTid < 2.3 ? 1 : Math.max(0, (3.2 - textTid) / 0.9));
    }
  }

  /* ---------------- inmatning ---------------- */
  function pos(e) {
    var r = c.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function iRuta(p, r) { return r && p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h; }

  function ner(e) {
    var p = pos(e);
    ac();
    e.preventDefault();
    L.pek = p;
    if (G.fas === 'intro') { borja(); return; }
    if (G.fas === 'fest') {
      if (iRuta(p, G.igenRuta)) { omstart(); return; }
      for (var i = 0; i < 4; i++) gnistor(p.x, p.y, 4);
      return;
    }
    /* a tap on Kotten: she says the question again (the one sound button is the mute toggle) */
    var km = kottenMitt();
    if (Math.hypot(p.x - km.x, p.y - km.y) < km.r) {
      G.kottenGlad = Math.max(G.kottenGlad, 0.6);
      if (G.fas === 'gissa') say('Var är nöten?');
      else if (G.fas === 'visa' || G.fas === 'byt') say('Titta på nöten!');
      return;
    }
    if (G.fas === 'gissa') {
      var st = peka();
      if (st) { gissa(st); return; }
      ljudNastan();
      return;
    }
    if (G.fas === 'visa' || G.fas === 'byt') {
      if (G.hintT > 2.5) { say('Titta först.'); G.hintT = 0; }
      return;
    }
    if (G.fas === 'fel' && G.felStump && G.fasT < 1.2) {
      G.felStump.liftMal = 1;
    }
  }

  c.addEventListener('pointerdown', ner, { passive: false });
  c.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------------- testkrok ---------------- */
  window.__vn = {
    state: function () {
      return {
        fas: G.fas, lvl: G.lvl, stj: G.stj, forsok: G.forsok, n: G.n,
        byten: G.byten.length, bi: G.bi,
        nutSlot: (function () { for (var i = 0; i < G.stumpar.length; i++) if (G.stumpar[i].nut) return G.stumpar[i].slot; return -1; })(),
        lifts: G.stumpar.map(function (s) { return Math.round(s.lift * 100) / 100; }),
        dirs: G.stumpar.map(function (s) { return s.dir; }),
        slots: G.stumpar.map(function (s) { return s.slot; }),
        px: G.stumpar.map(function (s) { return Math.round(s.px); }),
        py: G.stumpar.map(function (s) { return Math.round(s.py); }),
        tid: Math.round(G.tid * 1000) / 1000,
        x: Math.round(W), y: Math.round(H), land: !!L.land,
        fel: window.__errs.slice(0, 4)
      };
    },
    ruta: function (slot) {
      return { x: slotX(slot), y: L.gy - L.sh * 0.5 };
    },
    pekaSlot: function (slot) {
      if (G.fas !== 'gissa') return false;
      L.pek = { x: slotX(slot), y: L.gy - L.sh * 0.5 };
      var st = peka();
      if (st) gissa(st);
      return !!st;
    },
    ratt: function () {
      if (G.fas !== 'gissa') return false;
      var st = rattStump();
      L.pek = { x: st.px, y: L.gy - L.sh * 0.5 };
      gissa(st);
      return true;
    },
    fel: function () {
      if (G.fas !== 'gissa') return false;
      var st = null;
      for (var i = 0; i < G.stumpar.length; i++) if (!G.stumpar[i].nut) { st = G.stumpar[i]; break; }
      if (!st) return false;
      L.pek = { x: st.px, y: L.gy - L.sh * 0.5 };
      gissa(st);
      return true;
    },
    steg: function (dt) {
      uppdatera(Math.max(0.001, Math.min(0.05, dt || 0.016)));
      return this.state();
    },
    hoppa: function (sek) {
      var n = Math.round((sek || 1) / 0.02);
      for (var i = 0; i < n; i++) uppdatera(0.02);
      rita();
      return this.state();
    },
    lay: function () {
      return { W: W, H: H, land: !!L.land, gy: L.gy, sw: L.sw, sh: L.sh, ks: L.ks, kx: L.kx,
               kgy: L.kgy, kotten: kottenMitt(), xL: L.xL, xR: L.xR, cell: L.cell, stjY: L.stjY,
               stjR: L.stjR, nutR: L.nutR, start: G.startRuta, igen: G.igenRuta };
    },
    auto: function () {
      if (G.fas === 'intro') { borja(); return 'start'; }
      if (G.fas === 'visa') { G.fasT = 2.2; uppdatera(0.001); return 'byt'; }
      if (G.fas === 'byt') { this.hoppa(4); return 'gissa'; }
      if (G.fas === 'gissa') { this.ratt(); return 'ratt'; }
      if (G.fas === 'ratt') { G.fasT = 2.2; uppdatera(0.001); return 'nästa'; }
      if (G.fas === 'paus') { G.fasT = 1; uppdatera(0.001); return 'visa'; }
      if (G.fas === 'fel') { G.fasT = 3; uppdatera(0.001); return 'paus'; }
      if (G.fas === 'fest') return 'fest';
      return G.fas;
    },
    spelar: function (max) {
      var n = 0;
      while (n++ < (max || 60)) {
        var f = this.auto();
        if (f === 'fest') return 'fest';
      }
      return G.fas;
    }
  };

  /* ---------------- start ---------------- */
  function storlek() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(300, window.innerWidth); H = Math.max(300, window.innerHeight);
    c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    c.style.width = W + 'px'; c.style.height = H + 'px';
    layout();
    var rw = Math.min(W * 0.20, H * 0.20, 120);
    /* the start button and its label sit in the sky between the title and the stumps */
    var fs = Math.max(22, Math.min(W * 0.072, H * 0.082, 52));
    var textNed = Math.max(H * 0.15, L.stjY + L.stjR + fs) + fs * 0.95 + Math.max(14, Math.min(fs * 0.36, 22)) * 2;
    var etikett = Math.max(18, L.fs * 1.1) + Math.max(14, L.fs * 0.86);
    var stumpUpp = L.gy - L.sh - L.sw * 0.16 - etikett - 8;
    rw = Math.max(56, Math.min(rw, stumpUpp - textNed - 8));
    G.startRuta = { x: W / 2 - rw / 2, y: (textNed + stumpUpp) / 2 - rw / 2, w: rw, h: rw };
    G.igenRuta = { x: W / 2 - rw / 2, y: H * 0.42, w: rw, h: rw };
    if (G.stumpar.length) stallIn();
  }
  /* the glade already has its three stumps before the game starts */
  G.stumpar = [nyStump(0), nyStump(1), nyStump(2)];
  window.addEventListener('resize', storlek);
  window.addEventListener('orientationchange', function () { setTimeout(storlek, 120); });
  storlek();

  var sist = performance.now();
  function varv(now) {
    var dt = Math.min(0.05, (now - sist) / 1000);
    sist = now;
    try { uppdatera(dt); rita(); }
    catch (err) { window.__errs.push(String(err && err.message || err)); }
    requestAnimationFrame(varv);
  }
  requestAnimationFrame(varv);
})();
