/* zb-spatial — sky-world page transitions for zoltonbaize.com (cross-document View Transitions).
   Work center, About right, Contact further right; case studies push forward; unlocking a password page flies through the glass.
   Load in <head> WITHOUT defer/async so it is ready before the page first renders. */
(function () {
  var st = document.createElement('style');
  st.textContent = "/* phones and tablets: plain page loads (no cross-page animation), which keeps mobile Safari simple and glitch-free */\n@media (hover: hover) and (pointer: fine) { @view-transition { navigation: auto; } }\nzb-sky { view-transition-name: zb-sky; }\n/* the nav and the light/dark pill stay put while the page moves; only the current-page icon changes */\n.nav_top { view-transition-name: zb-nav-top; } .nav_thumb { view-transition-name: zb-nav-thumb; } .theme_toggle { view-transition-name: zb-toggle; }\n::view-transition-group(zb-nav-top), ::view-transition-group(zb-nav-thumb), ::view-transition-group(zb-toggle), ::view-transition-new(zb-nav-top), ::view-transition-new(zb-nav-thumb), ::view-transition-new(zb-toggle) { animation: none !important; }\n::view-transition-old(zb-nav-top), ::view-transition-old(zb-nav-thumb), ::view-transition-old(zb-toggle) { display: none; }\n/* current page: filled icon and bold label, on desktop and mobile */\n.nav_item.zb-current, .nav_thumb-item.zb-current { font-weight: 700; } .nav_item.zb-current i, .nav_thumb-item.zb-current i { font-family: \"Phosphor-Fill\" !important; }\n::view-transition-group(root), ::view-transition-group(zb-sky) { animation-duration: 300ms; }\n:root { --zb-pan: cubic-bezier(.2,.8,.2,1); --zb-fade: cubic-bezier(.65,0,.35,1); }\n\n/* pan right: the page on the right slides in, the sky drifts less (depth) */\n:root:active-view-transition-type(zb-right)::view-transition-old(root) { animation: 300ms var(--zb-pan) both zb-to-left; }\n:root:active-view-transition-type(zb-right)::view-transition-new(root) { animation: 300ms var(--zb-pan) both zb-from-right; }\n:root:active-view-transition-type(zb-right)::view-transition-old(zb-sky) { animation: 300ms var(--zb-pan) both zb-sky-to-left; }\n:root:active-view-transition-type(zb-right)::view-transition-new(zb-sky) { animation: 300ms var(--zb-pan) both zb-sky-from-right; }\n/* pan left */\n:root:active-view-transition-type(zb-left)::view-transition-old(root) { animation: 300ms var(--zb-pan) both zb-to-right; }\n:root:active-view-transition-type(zb-left)::view-transition-new(root) { animation: 300ms var(--zb-pan) both zb-from-left; }\n:root:active-view-transition-type(zb-left)::view-transition-old(zb-sky) { animation: 300ms var(--zb-pan) both zb-sky-to-right; }\n:root:active-view-transition-type(zb-left)::view-transition-new(zb-sky) { animation: 300ms var(--zb-pan) both zb-sky-from-left; }\n/* forward into a case study, back out of one */\n:root:active-view-transition-type(zb-forward)::view-transition-old(root) { animation: 360ms var(--zb-pan) both zb-push-out; }\n:root:active-view-transition-type(zb-forward)::view-transition-new(root) { animation: 360ms var(--zb-pan) both zb-push-in; }\n:root:active-view-transition-type(zb-back)::view-transition-old(root) { animation: 300ms var(--zb-pan) both zb-pull-out; }\n:root:active-view-transition-type(zb-back)::view-transition-new(root) { animation: 300ms var(--zb-pan) both zb-pull-in; }\n/* unlocked a password page: fly forward through the glass card */\n:root:active-view-transition-type(zb-unlock)::view-transition-old(root) { animation: 460ms var(--zb-pan) both zb-unlock-out; }\n:root:active-view-transition-type(zb-unlock)::view-transition-new(root) { animation: 460ms var(--zb-pan) both zb-push-in; }\n/* anything else: a quick crossfade */\n:root:active-view-transition-type(zb-fade)::view-transition-old(root) { animation: 200ms var(--zb-fade) both zb-fade-out; }\n:root:active-view-transition-type(zb-fade)::view-transition-new(root) { animation: 200ms var(--zb-fade) both zb-fade-in; }\n\n@keyframes zb-to-left { to { transform: translateX(-100vw); } }\n@keyframes zb-from-right { from { transform: translateX(100vw); } }\n@keyframes zb-to-right { to { transform: translateX(100vw); } }\n@keyframes zb-from-left { from { transform: translateX(-100vw); } }\n@keyframes zb-sky-to-left { to { transform: translateX(-18vw); opacity: 0; } }\n@keyframes zb-sky-from-right { from { transform: translateX(18vw); opacity: 0; } }\n@keyframes zb-sky-to-right { to { transform: translateX(18vw); opacity: 0; } }\n@keyframes zb-sky-from-left { from { transform: translateX(-18vw); opacity: 0; } }\n@keyframes zb-push-out { to { transform: scale(1.12); opacity: 0; } }\n@keyframes zb-push-in { from { transform: scale(.9); opacity: 0; } }\n@keyframes zb-pull-out { to { transform: scale(.9); opacity: 0; } }\n@keyframes zb-pull-in { from { transform: scale(1.12); opacity: 0; } }\n@keyframes zb-unlock-out { to { transform: scale(1.22); opacity: 0; filter: blur(8px); } }\n@keyframes zb-fade-out { to { opacity: 0; } }\n.zb-toast { position: fixed; top: calc(18px + env(safe-area-inset-top, 0px)); left: 50%; transform: translate(-50%, -8px); z-index: 2147483000; padding: 10px 16px; border-radius: 999px; background: rgba(255,255,255,.55); border: 1px solid rgba(255,255,255,.9); box-shadow: 0 12px 30px -16px rgba(4,34,58,.45); backdrop-filter: blur(14px) saturate(150%); -webkit-backdrop-filter: blur(14px) saturate(150%); font: 600 13px system-ui, -apple-system, sans-serif; color: #07283D; opacity: 0; transition: opacity 300ms var(--zb-pan), transform 300ms var(--zb-pan); pointer-events: none; }\n.zb-toast.on { opacity: 1; transform: translate(-50%, 0); }\n@keyframes zb-fade-in { from { opacity: 0; } }\n\n@media (prefers-reduced-motion: reduce) {\n  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }\n}\n";
  // the selected Work icon: Phosphor's filled briefcase reads as a plain box at nav size, so draw one with a clear lid line and clasp.
  // Landing on /#work or /#contact leaves room for the floating nav above the section's heading.
  var ic = document.createElement('style'); ic.textContent = "#work, #contact { scroll-margin-top: 96px; } .nav_item.w--current i.ph-briefcase::before, .nav_thumb-item.w--current i.ph-briefcase::before { content: ''; display: inline-block; width: 1em; height: 1em; vertical-align: top; background: currentColor; -webkit-mask: url(\"data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 256 256%27%3E%3Cpath d=%27M92 78V62a20 20 0 0 1 20-20h32a20 20 0 0 1 20 20v16%27 fill=%27none%27 stroke=%27black%27 stroke-width=%2718%27 stroke-linecap=%27round%27/%3E%3Crect x=%2728%27 y=%2776%27 width=%27200%27 height=%2760%27 rx=%2716%27/%3E%3Crect x=%2728%27 y=%27158%27 width=%27200%27 height=%2754%27 rx=%2716%27/%3E%3Crect x=%27108%27 y=%27124%27 width=%2740%27 height=%2746%27 rx=%2710%27/%3E%3C/svg%3E\") center / contain no-repeat; mask: url(\"data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 256 256%27%3E%3Cpath d=%27M92 78V62a20 20 0 0 1 20-20h32a20 20 0 0 1 20 20v16%27 fill=%27none%27 stroke=%27black%27 stroke-width=%2718%27 stroke-linecap=%27round%27/%3E%3Crect x=%2728%27 y=%2776%27 width=%27200%27 height=%2760%27 rx=%2716%27/%3E%3Crect x=%2728%27 y=%27158%27 width=%27200%27 height=%2754%27 rx=%2716%27/%3E%3Crect x=%27108%27 y=%27124%27 width=%2740%27 height=%2746%27 rx=%2710%27/%3E%3C/svg%3E\") center / contain no-repeat; }"; document.head.appendChild(ic);
  document.head.appendChild(st);
})();
(function () {
  // Where each page sits in the sky: x = left/right position, d = depth (case studies are forward).
  function place(href) {
    var u; try { u = new URL(href, location.href); } catch (e) { return null; }
    if (u.origin !== location.origin) return null;
    var p = u.pathname.replace(/\/+$/, '') || '/';
    if (p === '/') return { x: 0, d: 0 };
    if (p.indexOf('/about') === 0) return { x: 1, d: 0 };
    if (p.indexOf('/contact') === 0) return { x: 2, d: 0 };
    if (p.indexOf('/project/') === 0 || p === '/gold') return { x: 0, d: 1 };
    return null;
  }
  function kind(from, to) {
    var a = place(from), b = place(to);
    if (!a || !b) return 'zb-fade';
    if (b.d > a.d) return 'zb-forward';
    if (b.d < a.d) return 'zb-back';
    if (b.x > a.x) return 'zb-right';
    if (b.x < a.x) return 'zb-left';
    return 'zb-fade';
  }
  var KEY = 'zbTransition';
  function unlocking() { try { return sessionStorage.getItem('zbUnlock') === '1'; } catch (e) { return false; } }
  function toast(text) {
    function show() { var t = document.createElement('div'); t.className = 'zb-toast'; t.setAttribute('role', 'status'); t.textContent = text; document.body.appendChild(t); requestAnimationFrame(function () { t.classList.add('on'); }); setTimeout(function () { t.classList.remove('on'); setTimeout(function () { t.remove(); }, 400); }, 2600); }
    document.body ? show() : document.addEventListener('DOMContentLoaded', show);
  }
  function remember(to, k) { try { sessionStorage.setItem(KEY, JSON.stringify({ to: new URL(to, location.href).href, k: k })); } catch (e) {} }

  // Leaving a page: decide the move from here to there (and keep it for browsers without the Navigation API).
  addEventListener('pageswap', function (e) {
    var to = e.activation && e.activation.entry && e.activation.entry.url;
    if (!to) return;
    var k = unlocking() ? 'zb-unlock' : kind(location.href, to);
    remember(to, k);
    if (e.viewTransition) e.viewTransition.types.add(k);
  });
  // Current page in the nav (top bar and phone thumb bar).
  //  - home page: nothing while you're on the hero; Work once the work section scrolls up into view; Contact at the contact section
  //  - case studies: Work.  About: About.
  // Set as early as possible so the arriving page's snapshot already shows the filled icon.
  function section(path) { var p = (path || '/').replace(/\/+$/, '') || '/'; if (p.indexOf('/about') === 0) return 'about'; if (p.indexOf('/contact') === 0) return 'contact'; return p === '/' ? 'home' : 'work'; }
  function linkKind(a) {
    var h = a.getAttribute('href'), u; if (!h) return null;
    try { u = new URL(h, location.href); } catch (e) { return null; }
    if (u.origin !== location.origin) return null;
    if (u.hash === '#contact') return 'contact';
    var s = section(u.pathname); return s === 'home' ? 'work' : s;   // the Work link goes to the home page's work section
  }
  var active = '-', spying = false, spyRaf = 0;
  function homeSpot() {
    var vh = innerHeight || 1, w = document.getElementById('work'), c = document.getElementById('contact');
    if (!w && !c) return 'work';
    var end = scrollY > 40 && scrollY + vh >= document.documentElement.scrollHeight - 4;
    if (c && (c.getBoundingClientRect().top < vh * 0.6 || end)) return 'contact';
    if (w && w.getBoundingClientRect().top < vh * 0.55) return 'work';
    return location.hash === '#work' && scrollY < 2 ? 'work' : null;   // arriving at /#work before the jump to the section
  }
  function apply(k) {
    active = k; var links = document.querySelectorAll('.nav_item, .nav_thumb-item');
    for (var i = 0; i < links.length; i++) {
      var a = links[i], on = !!k && linkKind(a) === k;
      a.classList.toggle('zb-current', on); a.classList.toggle('w--current', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
  }
  function spy() { spyRaf = 0; var k = homeSpot(); if (k !== active) apply(k); }
  function markCurrent() {
    var s = section(location.pathname);
    if (s !== 'home') { apply(s); return; }
    apply(homeSpot());
    if (!spying) { spying = true; var q = function () { if (!spyRaf) spyRaf = requestAnimationFrame(spy); };
      addEventListener('scroll', q, { passive: true }); addEventListener('resize', q); addEventListener('hashchange', q); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', markCurrent); else markCurrent();
  new MutationObserver(function (m, o) { if (document.querySelector('.nav_item, .nav_thumb-item')) { markCurrent(); o.disconnect(); } }).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('load', markCurrent);

  // Your name in the header replays the intro: from any page it goes to Work with the splash (Work's ?splash forces it).
  // The Z logo next to it stays a plain link to Work.
  addEventListener('click', function (e) {
    var name = e.target.closest && e.target.closest('.nav_brand');
    if (!name || e.target.closest('svg, .nav_mark') || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); e.stopPropagation();
    location.href = '/?splash';
  }, true);
  // Fallback for browsers that skip pageswap: remember the clicked link's move.
  addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && !a.target && !e.metaKey && !e.ctrlKey && !e.shiftKey) remember(a.href, kind(location.href, a.href));
  }, true);

  // Arriving: apply the same move to the incoming page.
  addEventListener('pagereveal', function (e) {
    if (unlocking()) {
      // Arrived from the password page. If this is the password page again (wrong password, page reloaded), it didn't unlock.
      const gate = () => !!document.querySelector('form[action*="wf_auth"], .w-password-page');
      try { sessionStorage.removeItem('zbUnlock'); } catch (err) {}
      if (!gate() && e.viewTransition) e.viewTransition.types.add('zb-unlock');
      const done = () => { if (!gate()) toast('Unlocked. Welcome in.'); };
      document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', done) : done();
      return;
    }
    if (!e.viewTransition) return;
    var k = null;
    var act = window.navigation && navigation.activation;
    if (act && act.from && act.from.url) k = kind(act.from.url, location.href);
    if (!k) {
      try { var s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (s && s.to === location.href) k = s.k; } catch (err) {}
    }
    e.viewTransition.types.add(k || 'zb-fade');
  });
})();
