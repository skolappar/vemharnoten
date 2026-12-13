/* Röst från Shipholm: färdiga MP3-filer i /ljud (rösten OmniVoice). Ingen talsyntes i
 * webbläsaren, inte ens som reserv: saknas en fil eller nekas uppspelningen syns texten
 * på skärmen och appen är tyst.
 *
 * ljud/lines.js fyller window.__ROST = { "exakt mening": "filnamn" }.
 *
 *   window.__rost(text)       -> true om en fil spelades (eller försökte spelas)
 *   window.__rost(text, true) -> samma, men stoppar det som spelas först
 *   window.__rostStopp()      -> stoppar pågående fil
 *   window.__rostFinns(text)  -> true om texten har en fil
 *   window.__rostUpplast      -> true när ljudet är upplåst av ett första tryck
 *   window.__rostEfter(text)  -> som __rost, men väntar tills det som hörs är klart (en kö,
 *                                inte ett avbrott). För repliker som inte svarar på ett tryck.
 *
 * Viktigt (iPad/iPhone): Safari startar bara ljud inifrån ett tryck. Därför
 *  - skapas varje ljud bara en gång och återanvänds (pool),
 *  - låses alla röster upp med ett tystlit tryck på sidan första gången,
 *  - säger appen sin mening direkt i klickhanteraren (se app.js).
 */
(function () {
  var ROST = (window.__ROST = window.__ROST || {});
  var pool = {};
  var inne = null;
  var serie = 0;
  var misslyckad = null;   /* mening som nekades före första trycket */
  var dbg = [];
  function log(s) { dbg.push(s); if (dbg.length > 40) dbg.shift(); }   /* varje ny uppspelning får ett nummer, så gamla löften inte stör */

  window.__rostUpplast = false;

  function element(id) {
    var a = pool[id];
    if (!a) {
      try {
        a = new Audio('ljud/' + id + '.mp3');
        a.preload = 'auto';
        a.setAttribute('playsinline', '');
        a.setAttribute('data-fil', id + '.mp3');
        a.load();
        var klar = function () { if (inne === a) { inne = null; nastaIKo(); } };
        a.addEventListener('ended', klar);
        a.addEventListener('error', klar);
      } catch (e) { return null; }
      pool[id] = a;
    }
    return a;
  }

  /* kön: högst två repliker väntar, och samma replik ställs inte i kö två gånger i rad */
  var ko = [];
  function upptagen() { return !!(inne && !inne.paused && !inne.ended); }
  function nastaIKo() {
    var t = ko.shift();
    if (t) spelaRad(t, false);
  }
  window.__rostEfter = function (text) {
    if (!text || !ROST[String(text).trim()]) return false;
    text = String(text).trim();
    if (!upptagen() && !ko.length) return spelaRad(text, false);
    if (ko[ko.length - 1] !== text) { ko.push(text); if (ko.length > 2) ko.shift(); }
    return true;
  };

  function stopp() {
    ko = [];
    serie++;   /* ett play() som väntar på ett nytt försök (AbortError) ska inte starta efter stoppet */
    if (inne) {
      try { inne.pause(); } catch (e) {}
      try { inne.currentTime = 0; } catch (e) {}
      inne = null;
    }
  }
  window.__rostStopp = stopp;
  window.__rostFinns = function (text) { return !!(text && ROST[String(text).trim()]); };

  /* play() kan avbrytas av att en annan röst pausas i samma andetag
     (AbortError). Då försöker vi igen ett par gånger i stället för att bli tysta. */
  function spela(a, text, forsok, min) {
    var p = a.play();
    if (!p || !p.catch) return;
    p.catch(function (e) {
      log('fel ' + (e && e.name) + ' min=' + min + ' serie=' + serie + ' pausad=' + a.paused + ' tid=' + a.currentTime.toFixed(2));
      if (min !== serie) return;   /* ett äldre play() som avbröts – strunt i det */
      if (e && e.name === 'AbortError' && forsok < 3) {
        setTimeout(function () { if (min === serie) spela(a, text, forsok + 1, min); }, 90);
        return;
      }
      if (inne === a) inne = null;
      if (e && (e.name === 'NotAllowedError' || e.name === 'NotSupportedError')) misslyckad = text;
      log('nekad: ' + text.slice(0, 24));
      nastaIKo();
    });
  }

  /* __rost: det barnet just gjorde – avbryter det som hörs och tömmer kön */
  window.__rost = function (text) {
    if (!text || !ROST[String(text).trim()]) return false;
    ko = [];
    return spelaRad(String(text).trim(), true);
  };
  function spelaRad(text, nu) {
    if (!text) return false;
    var id = ROST[String(text).trim()];
    if (!id) return false;
    var a = element(id);
    if (!a) return false;
    /* En röst i taget – men pausa inte den fil vi just ska spela om:
       pause() + play() i samma andetag ger AbortError i Safari. */
    log('spela ' + id + ' serie=' + (serie + 1) + ' inne=' + (inne ? (inne.getAttribute('data-fil') || '?') : 'null') + ' pausad=' + (inne ? inne.paused : '-'));
    if (inne && inne !== a) stopp();
    inne = a;
    try { a.currentTime = 0; } catch (e) {}
    a.volume = 1;
    a.muted = false;
    spela(a, String(text), 1, ++serie);
    return true;
  }

  /* Lås upp ljudet vid första trycket: spela varje röst tyst en kort stund.
     Efter det får sidan spela även från timers (t.ex. nästa mening i sagan).
     Tyst = muted: iPad/iPhone bryr sig inte om volume, så volume 0 lät alla repliker
     på en gång. Den replik appen just började säga (inne) lämnas i fred. */
  var last = false;
  function lasUpp() {
    if (last) return;
    last = true;
    var kvar = misslyckad;
    misslyckad = null;
    if (kvar && !window.__rostPending) setTimeout(function () { window.__rost(kvar); }, 160);
    window.__rostUpplast = true;
    for (var k in ROST) {
      if (!Object.prototype.hasOwnProperty.call(ROST, k)) continue;
      (function (a) {
        if (!a || a === inne) return;
        a.muted = true;
        var p = a.play();
        if (p && p.then) {
          p.then(function () {
            setTimeout(function () {
              if (inne === a) { a.muted = false; return; }  /* rösten spelar nu – pausa inte */
              try { a.pause(); a.currentTime = 0; } catch (e) {}
              a.muted = false;
            }, 120);
          }).catch(function () { a.muted = false; });
        } else {
          a.muted = false;
        }
      })(element(ROST[k]));
    }
    if (window.__rostPending) window.__rostPending();
  }
  /* testkrok: vad spelas just nu? */
  window.__rostStatus = function () {
    return {
      upplast: !!window.__rostUpplast,
      filer: Object.keys(pool).length,
      dbg: dbg.slice(-12),
      spelar: inne ? { fil: inne.getAttribute('data-fil') || inne.src.split('/').pop(), tid: Math.round((inne.currentTime || 0) * 10) / 10, pausad: !!inne.paused, fel: inne.error ? inne.error.code : 0 } : null
    };
  };

  window.addEventListener('pointerdown', lasUpp, { once: true });
  window.addEventListener('touchstart', lasUpp, { once: true, passive: true });
})();