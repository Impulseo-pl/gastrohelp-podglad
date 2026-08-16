/* GastroHelp - mechanika strony. Bez zależności, bez cookies, bez zewnętrznych żądań. */
(function () {
  'use strict';

  var $ = function (s, k) { return (k || document).querySelector(s); };
  var $$ = function (s, k) { return Array.prototype.slice.call((k || document).querySelectorAll(s)); };

  /* ── 1. Menu mobilne ─────────────────────────────────────────────── */
  var przycisk = $('.menu-przycisk');
  var nawigacja = $('#nawigacja');
  if (przycisk && nawigacja) {
    var przelacz = function (otwarte) {
      przycisk.setAttribute('aria-expanded', String(otwarte));
      document.body.classList.toggle('menu-otwarte', otwarte);
    };
    przycisk.addEventListener('click', function () {
      przelacz(przycisk.getAttribute('aria-expanded') !== 'true');
    });
    nawigacja.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') przelacz(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && przycisk.getAttribute('aria-expanded') === 'true') {
        przelacz(false); przycisk.focus();
      }
    });
  }

  /* ── 2. Nagłówek po przewinięciu ──────────────────────────────────── */
  var szczyt = $('.szczyt');
  if (szczyt) {
    var ostatni = 0;
    var naScroll = function () {
      var y = window.pageYOffset || document.documentElement.scrollTop;
      szczyt.classList.toggle('przewiniety', y > 24);
      ostatni = y;
    };
    naScroll();
    window.addEventListener('scroll', naScroll, { passive: true });
  }

  /* ── 3. Spis treści artykułu: podświetlanie aktywnej sekcji ───────── */
  var spis = $('.spis-lista');
  if (spis && 'IntersectionObserver' in window) {
    var odnosniki = {};
    $$('a[href^="#"]', spis).forEach(function (a) {
      odnosniki[decodeURIComponent(a.getAttribute('href').slice(1))] = a;
    });
    var naglowki = $$('.proza-artykul h2[id], .proza-artykul h3[id]').filter(function (h) {
      return odnosniki[h.id];
    });
    if (naglowki.length) {
      var widoczne = new Set();
      var odswiez = function () {
        var aktywny = null;
        for (var i = 0; i < naglowki.length; i++) {
          if (widoczne.has(naglowki[i].id)) { aktywny = naglowki[i].id; break; }
        }
        if (!aktywny) {
          // nic nie widać - bierz ostatni nagłówek nad krawędzią
          var gora = window.pageYOffset + 120;
          naglowki.forEach(function (h) {
            if (h.getBoundingClientRect().top + window.pageYOffset <= gora) aktywny = h.id;
          });
        }
        Object.keys(odnosniki).forEach(function (id) {
          odnosniki[id].classList.toggle('aktywny', id === aktywny);
        });
      };
      var obserwator = new IntersectionObserver(function (wpisy) {
        wpisy.forEach(function (w) {
          if (w.isIntersecting) widoczne.add(w.target.id); else widoczne.delete(w.target.id);
        });
        odswiez();
      }, { rootMargin: '-96px 0px -70% 0px', threshold: 0 });
      naglowki.forEach(function (h) { obserwator.observe(h); });
      // ⚠️ Bez ograniczenia do klatki gałąź awaryjna liczyła getBoundingClientRect()
      // dla każdego nagłówka przy każdym zdarzeniu scroll.
      var czekaTOC = false;
      window.addEventListener('scroll', function () {
        if (czekaTOC) return;
        czekaTOC = true;
        requestAnimationFrame(function () { odswiez(); czekaTOC = false; });
      }, { passive: true });
      odswiez();
    }
  }

  /* ── 4. FAQ: płynne rozwijanie bez utraty dostępności ─────────────── */
  var plynnie = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('.faq-poz').forEach(function (poz) {
    var odp = $('.faq-odp', poz);
    if (!odp || !plynnie) return;
    poz.addEventListener('toggle', function () {
      if (poz.open) {
        odp.style.height = '0px';
        requestAnimationFrame(function () {
          odp.style.height = odp.scrollHeight + 'px';
          var koniec = function () { odp.style.height = 'auto'; odp.removeEventListener('transitionend', koniec); };
          odp.addEventListener('transitionend', koniec);
        });
      }
    });
  });

  /* ── 5. Formularz: walidacja po polsku, bez blokowania wysyłki ────── */
  $$('form[data-form]').forEach(function (form) {
    var komunikat = $('.form-blad', form);
    form.setAttribute('novalidate', '');

    // Formularz bez adresu odbiorcy nie ma prawa niczego wysłać - zgłoszenie
    // poszłoby w próżnię, a człowiek myślałby, że napisał.
    // ⚠️ Sprawdzamy to WEWNĄTRZ głównego nasłuchu, nie osobnym. Dwa nasłuchy
    // submit na tym samym formularzu wykluczały się nawzajem: drugi i tak
    // przepuszczał wysyłkę, jeśli pola przeszły walidację.
    var bezAdresu = form.hasAttribute('data-bez-adresu');

    var sprawdzPole = function (pole) {
      var grupa = pole.closest('.pole');
      var blad = grupa ? $('.pole-blad', grupa) : null;
      var tekst = '';
      if (pole.required && !pole.value.trim()) {
        tekst = 'To pole jest potrzebne, żeby móc odpowiedzieć.';
      } else if (pole.type === 'email' && pole.value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(pole.value)) {
        tekst = 'Sprawdź adres e-mail - coś się nie zgadza.';
      } else if (pole.type === 'tel' && pole.value && pole.value.replace(/\D/g, '').length < 9) {
        tekst = 'Numer telefonu wygląda na za krótki.';
      }
      if (grupa) grupa.classList.toggle('ma-blad', !!tekst);
      if (blad) blad.textContent = tekst;
      pole.setAttribute('aria-invalid', tekst ? 'true' : 'false');
      return !tekst;
    };

    $$('input, textarea, select', form).forEach(function (pole) {
      pole.addEventListener('blur', function () { sprawdzPole(pole); });
      pole.addEventListener('input', function () {
        if (pole.closest('.pole') && pole.closest('.pole').classList.contains('ma-blad')) sprawdzPole(pole);
      });
    });

    form.addEventListener('submit', function (e) {
      if (bezAdresu) {
        e.preventDefault();
        if (komunikat) komunikat.textContent = 'Formularz nie jest jeszcze podłączony. Zadzwoń albo napisz na adres ze stopki.';
        return;
      }
      var pola = $$('input:not([type=hidden]), textarea, select', form);
      var ok = true, pierwszy = null;
      pola.forEach(function (p) {
        if (!sprawdzPole(p)) { ok = false; if (!pierwszy) pierwszy = p; }
      });
      // Telefon jest polem wymaganym (atrybut required w HTML), ale gdyby ktoś
      // wyłączył JS albo obszedł walidację przeglądarki - e-mail ratuje sytuację.
      // Bez żadnego z nich nie ma jak odpowiedzieć, więc formularz nie ma sensu.
      var tel = $('[name=telefon]', form), mail = $('[name=email]', form);
      if (ok && tel && mail && !tel.value.trim() && !mail.value.trim()) {
        ok = false; pierwszy = tel;
        if (komunikat) komunikat.textContent = 'Zostaw telefon albo e-mail - inaczej nie będę miał jak odpowiedzieć.';
      }
      if (!ok) {
        e.preventDefault();
        if (komunikat && !komunikat.textContent) komunikat.textContent = 'Popraw zaznaczone pola i spróbuj jeszcze raz.';
        if (pierwszy) { pierwszy.focus(); pierwszy.scrollIntoView({ block: 'center', behavior: plynnie ? 'smooth' : 'auto' }); }
      } else {
        if (komunikat) komunikat.textContent = '';
        var btn = $('button[type=submit]', form);
        if (btn) { btn.disabled = true; btn.dataset.tekst = btn.textContent; btn.textContent = 'Wysyłam…'; }
      }
    });
  });

  /* ── 6. Osadzenia dopiero po kliknięciu (bez cookies stron trzecich) ─ */
  /* Na razie żaden szablon nie używa data-osadz - mapy nie ma, bo Kamil nie podał adresu.
     Zostawione świadomie: to warunek, dzięki któremu strona nie musi mieć banera zgody.
     Mapa wchodzi przez <div data-osadz="<adres embed>" data-tytul="..."> i nic więcej. */
  $$('[data-osadz]').forEach(function (miejsce) {
    miejsce.addEventListener('click', function () {
      if (miejsce.dataset.zaladowane) return;
      var ramka = document.createElement('iframe');
      ramka.src = miejsce.dataset.osadz;
      ramka.loading = 'lazy';
      ramka.title = miejsce.dataset.tytul || 'Mapa';
      ramka.setAttribute('allowfullscreen', '');
      ramka.referrerPolicy = 'no-referrer-when-downgrade';
      miejsce.innerHTML = '';
      miejsce.appendChild(ramka);
      miejsce.dataset.zaladowane = '1';
      miejsce.classList.add('osadzone');
    });
  });

  /* ── 7. Checklista z zapamiętywaniem postępu (localStorage, nie cookie) */
  $$('[data-checklista]').forEach(function (lista) {
    var klucz = 'gh-check-' + lista.dataset.checklista;
    var stan = {};
    try { stan = JSON.parse(localStorage.getItem(klucz) || '{}'); } catch (e) { stan = {}; }

    var pola = $$('input[type=checkbox]', lista);
    var licznik = $('[data-licznik]', lista.closest('[data-checklista-blok]') || lista);

    var odswiez = function () {
      var zrobione = pola.filter(function (p) { return p.checked; }).length;
      if (licznik) licznik.textContent = zrobione + ' z ' + pola.length;
      var pasek = $('[data-pasek]', lista.closest('[data-checklista-blok]') || lista);
      if (pasek) pasek.style.setProperty('--postep', (pola.length ? zrobione / pola.length : 0) * 100 + '%');
    };

    pola.forEach(function (p, i) {
      var id = p.id || (klucz + '-' + i);
      p.checked = !!stan[id];
      p.addEventListener('change', function () {
        stan[id] = p.checked;
        try { localStorage.setItem(klucz, JSON.stringify(stan)); } catch (e) {}
        odswiez();
      });
    });
    odswiez();

    var reset = $('[data-reset]', lista.closest('[data-checklista-blok]') || lista);
    if (reset) reset.addEventListener('click', function () {
      pola.forEach(function (p) { p.checked = false; });
      try { localStorage.removeItem(klucz); } catch (e) {}
      odswiez();
    });
  });

  /* ── 7b. Oś procesu: aktywny krok + płynny pasek postępu ─────────── */
  var os = $('.proces-os');
  if (os) {
    var kroki = $$('.proces-krok', os);
    var nrEl = $('[data-proces-nr]');
    var nazwaEl = $('[data-proces-nazwa]');
    var pasekEl = $('[data-proces-pasek]');
    var lepka = $('.proces-lepka');

    var odswiezProces = function () {
      if (!kroki.length) return;
      var celownik = window.innerHeight * 0.42;
      var aktywny = 0;
      var srodki = kroki.map(function (k) {
        var kolko = $('.proces-kolko', k) || k;
        var r = kolko.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      srodki.forEach(function (s, i) { if (s <= celownik) aktywny = i; });

      kroki.forEach(function (k, i) {
        k.classList.toggle('aktywny', i === aktywny);
        k.classList.toggle('przebyty', i < aktywny);
      });

      // postęp liczony płynnie: pozycja celownika między środkami kropek
      var pierwszy = srodki[0], ostatniS = srodki[srodki.length - 1];
      var zakres = ostatniS - pierwszy;
      var postep = zakres > 0 ? (celownik - pierwszy) / zakres : 0;
      postep = Math.max(0, Math.min(1, postep));

      if (pasekEl) pasekEl.style.setProperty('--os-fill', (postep * 100).toFixed(2) + '%');
      if (nrEl) nrEl.textContent = ('0' + (aktywny + 1)).slice(-2);
      if (nazwaEl) {
        var h = $('h3', kroki[aktywny]);
        if (h && nazwaEl.textContent !== h.textContent) nazwaEl.textContent = h.textContent;
      }
      if (lepka) lepka.style.setProperty('--postep', (postep * 100).toFixed(2) + '%');
    };

    var czekaNaKlatke = false;
    var naRuch = function () {
      if (czekaNaKlatke) return;
      czekaNaKlatke = true;
      requestAnimationFrame(function () { odswiezProces(); czekaNaKlatke = false; });
    };
    window.addEventListener('scroll', naRuch, { passive: true });
    window.addEventListener('resize', naRuch);
    odswiezProces();
  }

  /* ── 8. Odsłanianie sekcji przy przewijaniu (z bezpiecznikiem) ────── */
  var doOdslon = $$('[data-odslon]');
  if (doOdslon.length) {
    if (!('IntersectionObserver' in window) || !plynnie) {
      doOdslon.forEach(function (el) { el.classList.add('widoczne'); });
    } else {
      var obs = new IntersectionObserver(function (wpisy, o) {
        wpisy.forEach(function (w) {
          if (w.isIntersecting) { w.target.classList.add('widoczne'); o.unobserve(w.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
      doOdslon.forEach(function (el) { obs.observe(el); });
      // bezpiecznik: cokolwiek pójdzie nie tak, po 2 s wszystko jest widoczne
      setTimeout(function () { doOdslon.forEach(function (el) { el.classList.add('widoczne'); }); }, 2000);
    }
  }

  /* ── 9. Drukowanie checklisty ─────────────────────────────────────── */
  /* Przycisk jest w HTML schowany (hidden). Odsłaniamy go dopiero tutaj, czyli tylko wtedy,
     gdy skrypt naprawdę działa - przycisk, który nic nie robi, jest gorszy niż jego brak. */
  $$('[data-drukuj]').forEach(function (btn) {
    btn.hidden = false;
    btn.addEventListener('click', function () { window.print(); });
  });
})();
