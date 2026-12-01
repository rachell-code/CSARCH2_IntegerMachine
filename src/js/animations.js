 (function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var EASE = 'cubic-bezier(.2,.7,.2,1)';

  function canAnimate(el) {
    return !reduce.matches && el && typeof el.animate === 'function';
  }

  // Fade and rise into place.
  function fadeUp(el, delay) {
    if (!canAnimate(el)) return;
    el.animate(
      [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 280, delay: delay || 0, easing: EASE, fill: 'backwards' }
    );
  }

  // Short horizontal shake for error messages 
  function shake(el) {
    if (!canAnimate(el)) return;
    el.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-6px)' },
        { transform: 'translateX(5px)' },
        { transform: 'translateX(-3px)' },
        { transform: 'translateX(0)' }
      ],
      { duration: 320, easing: 'ease-in-out' }
    );
  }

  // Reveal step-table rows in order 
  function revealRows(card, baseDelay) {
    if (!canAnimate(card)) return;
    var rows = card.querySelectorAll('tbody tr');
    if (!rows.length) return;

    var gap = Math.min(90, 1200 / rows.length);

    rows.forEach(function (row, i) {
      var delay = baseDelay + 150 + i * gap;

      row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: delay, fill: 'backwards' });

      // Pulse the changed bits (the highlighted <b> cells) once their row has appeared 
      row.querySelectorAll('td.r b').forEach(function (bit) {
        var color = getComputedStyle(bit).backgroundColor;
        bit.animate(
          [{ backgroundColor: 'transparent' }, { backgroundColor: color }],
          { duration: 450, delay: delay + 120, easing: 'ease-out', fill: 'backwards' }
        );
      });
    });
  }

  // Animate anything new that appears inside a results container 
  function watchResults(out) {
    new MutationObserver(function (mutations) {
      var stagger = 0;

      mutations.forEach(function (m) {
        m.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1) return;

          if (node.classList.contains('err')) {
            shake(node);
          } else {
            fadeUp(node, stagger);
            revealRows(node, stagger);
            stagger += 70;
          }
        });
      });
    }).observe(out, { childList: true });
  }

  // Quick press response on the action buttons 
  function pressFeedback(button) {
    button.addEventListener('click', function () {
      if (!canAnimate(button)) return;
      button.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(0.96)' }, { transform: 'scale(1)' }],
        { duration: 160, easing: 'ease-out' }
      );
    });
  }

  function init() {
    document.querySelectorAll('.out').forEach(watchResults);
    document.querySelectorAll('.go').forEach(pressFeedback);

    // Homepage: cards enter once, one after another.
    document.querySelectorAll('.menu .card').forEach(function (card, i) {
      fadeUp(card, i * 90);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();