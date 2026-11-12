(function () {
  'use strict';

  // Mobile navigation
  var burger = document.querySelector('.burger');
  var nav = document.querySelector('.nav');
  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        nav.classList.remove('is-open');
        burger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Reveal on scroll
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-in'); });
  }

  // Gallery lightbox
  var box = document.querySelector('.lightbox');
  var thumbs = Array.prototype.slice.call(document.querySelectorAll('.gallery button'));
  if (box && thumbs.length) {
    var img = box.querySelector('img');
    var cap = box.querySelector('.lightbox__cap');
    var index = 0;
    var last = null;

    var show = function (i) {
      index = (i + thumbs.length) % thumbs.length;
      var src = thumbs[index].querySelector('img');
      img.src = src.src;
      img.alt = src.alt;
      cap.textContent = src.alt;
    };
    var close = function () {
      box.classList.remove('is-open');
      if (last) last.focus();
    };

    thumbs.forEach(function (btn, i) {
      btn.addEventListener('click', function () {
        last = btn;
        show(i);
        box.classList.add('is-open');
        box.querySelector('.lightbox__close').focus();
      });
    });
    box.querySelector('.lightbox__close').addEventListener('click', close);
    box.querySelector('.lightbox__prev').addEventListener('click', function () { show(index - 1); });
    box.querySelector('.lightbox__next').addEventListener('click', function () { show(index + 1); });
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.addEventListener('keydown', function (e) {
      if (!box.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    });
  }

  // Enquiry form: opens the visitor's e-mail program with a prepared message
  var form = document.querySelector('.form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements;
      var lines = [
        'Anliegen: ' + f.anliegen.value,
        'Name: ' + f.name.value,
        'Telefon: ' + f.telefon.value,
        'E-Mail: ' + f.email.value
      ];
      if (f.anreise.value) lines.push('Anreise / Termin: ' + f.anreise.value);
      if (f.abreise.value) lines.push('Abreise: ' + f.abreise.value);
      if (f.personen.value) lines.push('Personen: ' + f.personen.value);
      lines.push('', f.nachricht.value);
      window.location.href = 'mailto:hotel-schuetzenhaus@gmx.de' +
        '?subject=' + encodeURIComponent('Anfrage: ' + f.anliegen.value) +
        '&body=' + encodeURIComponent(lines.join('\n'));
    });
  }

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
