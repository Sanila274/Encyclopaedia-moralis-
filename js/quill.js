/* Encyclopaedia Moralis: quill-writing and page-turning effects for the manuscript theme. */
(function () {
  'use strict';

  var QUILL_SVG =
    '<svg viewBox="0 0 64 64" aria-hidden="true">' +
    '<path d="M6 60 L30 30" stroke="#3b2a1a" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M28 33 C30 22 40 9 60 3 C56 14 47 27 32 36 Z" fill="#f3ead6" stroke="#6b5338" stroke-width="1.1"/>' +
    '<path d="M31 34 L57 6" stroke="#6b5338" stroke-width=".9"/>' +
    '<path d="M36 28 L43 26 M40 23 L48 21 M44 18 L52 15 M35 31 L38 24 M39 26 L42 18 M43 21 L47 13" stroke="#b9a785" stroke-width=".7"/>' +
    '<path d="M6 60 L8.5 57" stroke="#111" stroke-width="2.4" stroke-linecap="round"/>' +
    '</svg>';

  function reduced() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* Write text into el, one character at a time, with a quill following the last letter.
     Returns a promise that resolves when the writing is finished. */
  function write(el, text, opts) {
    opts = opts || {};
    text = String(text || '');
    el.textContent = '';
    if (!opts.animate || reduced() || !text) {
      el.textContent = text;
      return Promise.resolve();
    }
    el.classList.add('quill-writing');
    var quill = document.createElement('span');
    quill.className = 'quill';
    quill.innerHTML = QUILL_SVG;
    var host = el.offsetParent || document.body;
    host.appendChild(quill);
    var textNode = document.createTextNode('');
    el.appendChild(textNode);
    var caret = document.createElement('span');
    caret.className = 'quill-caret';
    el.appendChild(caret);

    var chars = Array.from(text);
    // Long answers write faster so nobody waits too long.
    var total = Math.min(2600, Math.max(700, chars.length * 38));
    var step = total / chars.length;
    var i = 0;

    return new Promise(function (resolve) {
      function place() {
        var r = caret.getBoundingClientRect();
        var h = host.getBoundingClientRect();
        var bob = Math.sin(i * 0.9) * 2;
        quill.style.left = (r.left - h.left + host.scrollLeft - 4) + 'px';
        quill.style.top = (r.top - h.top + host.scrollTop - 40 + bob) + 'px';
      }
      function tick() {
        if (!el.isConnected) { quill.remove(); resolve(); return; }
        var burst = step < 16 ? Math.ceil(16 / step) : 1;
        for (var k = 0; k < burst && i < chars.length; k++) textNode.data += chars[i++];
        place();
        if (i < chars.length) {
          setTimeout(tick, Math.max(12, step * burst * (0.7 + Math.random() * 0.6)));
        } else {
          setTimeout(function () {
            quill.classList.add('quill-lift');
            setTimeout(function () { quill.remove(); caret.remove(); el.classList.remove('quill-writing'); resolve(); }, 450);
          }, 200);
        }
      }
      place();
      setTimeout(tick, 120);
    });
  }

  /* Play the page-turn overlay. The new page is already drawn underneath. */
  function turnPage() {
    if (reduced()) return;
    var pt = document.getElementById('page-turn');
    if (!pt) return;
    pt.classList.remove('turning');
    void pt.offsetWidth; // restart the animation
    pt.classList.add('turning');
    clearTimeout(turnPage._t);
    turnPage._t = setTimeout(function () { pt.classList.remove('turning'); }, 950);
  }

  window.EM = window.EM || {};
  window.EM.Quill = { write: write, turnPage: turnPage };
})();
