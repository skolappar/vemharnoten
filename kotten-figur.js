/* Kotten – Skolappars officiella figur, ritad i canvas från filerna i kotten/
   (samma Kotten som på skolappar.org, hämtad med get_kotten: www.skolappar.org/kotten/<humör>.svg).
   Rita inte en egen Kotten – byt humör i stället.

   KOTTEN.drawAtFeet(ctx, x, y, bredd, { humor: 'hej' })   // fötterna på (x, y)
   Humör: hej, vantar, granskar, godkand, jublar, gillar, forsok, sover
*/
(function () {
  'use strict';
  var HUMOR = ['hej', 'vantar', 'granskar', 'godkand', 'jublar', 'gillar', 'forsok', 'sover'];
  var bild = {};
  HUMOR.forEach(function (h) {
    var i = new Image();
    i.src = 'kotten/' + h + '.svg';
    bild[h] = i;
  });
  function redo(i) { return i && i.complete && i.naturalWidth > 0; }
  window.KOTTEN = {
    humor: HUMOR,
    drawAtFeet: function (ctx, x, y, w, opt) {
      var i = bild[(opt && opt.humor) || 'hej'];
      if (!redo(i)) i = bild.hej;
      if (!redo(i)) return;
      /* i SVG-filen (120 × 120) står fötterna på y ≈ 116 */
      ctx.drawImage(i, x - w / 2, y - w * 0.97, w, w);
    }
  };
})();
