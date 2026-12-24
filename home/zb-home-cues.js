/* zb-home-cues — Work page (home), Dec 2026. From user testing: visitors didn't know Zoltbot was tappable, and weren't sure where to tap
   to open a case study. This adds:
   - Selected work tiles: a "View case study →" line with a "Password" tag (every case study sits behind a password), a lift on hover,
     a press on tap, a visible keyboard focus ring, and the tile titles as headings for screen readers.
   - A line under "Selected work" saying what the tiles do, with an "Ask Zoltbot" link for the password.
   - "Ask Zoltbot" buttons in the hero and in Contact. Anything with data-zb-chat opens his chat (the Zoltbot loader handles the click).
   Loaded by the registered "Home cues" page script on the Work page. */
(function () {
  // Case studies behind a password: the tiles linking here get the "Password" tag. Take a path out when its page goes public.
  var LOCKED = ['/gold', '/iconography', '/atm', '/fico'];
  var css = [
    '.work_card .zb-go{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:4px;font:700 14px/1.2 "Schibsted Grotesk",system-ui,sans-serif;color:var(--_zb-mode---mode--live,#017465)}',
    '.work_card .zb-go-cta{display:inline-flex;align-items:center;gap:6px}',
    '.work_card .zb-go-cta i{font-size:16px;line-height:1;transition:transform .3s cubic-bezier(.2,.8,.2,1)}',
    '.work_card .zb-lock{display:inline-flex;align-items:center;gap:4px;padding:3px 9px 3px 7px;border:1px solid var(--_zb-mode---mode--hair,rgba(7,40,61,.14));border-radius:999px;font:600 12px/1.2 "Schibsted Grotesk",system-ui,sans-serif;color:var(--_zb-mode---mode--muted,#2a5570)}',
    '.work_card .zb-lock i{font-size:13px;line-height:1}',
    '.work_card .work_card-image{transition:transform .45s cubic-bezier(.2,.8,.2,1)}',
    '@media (hover:hover){.work_card:hover .work_card-image{transform:translateY(-6px) scale(1.03)}.work_card:hover .work_card-title{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px}.work_card:hover .zb-go-cta i{transform:translateX(4px)}}',
    '.work_card:active .work_card-image{transform:scale(.97);transition-duration:.12s}',
    '.work_card:focus-visible{outline:2px solid var(--_zb-mode---mode--accent,#0A5C86)!important;outline-offset:10px;border-radius:14px!important}',
    '.zb-work-hint{margin:-14px 0 30px;max-width:44em;font:400 16px/1.5 "Schibsted Grotesk",system-ui,sans-serif;color:var(--_zb-mode---mode--muted,#2a5570)}',
    '.zb-work-hint button{appearance:none;border:0;background:none;padding:0;margin:0;font:inherit;font-weight:700;color:var(--_zb-mode---mode--live,#017465);text-decoration:underline;text-underline-offset:3px;cursor:pointer}',
    '.zb-work-hint button:focus-visible,.zb-ask:focus-visible{outline:2px solid var(--_zb-mode---mode--accent,#0A5C86);outline-offset:3px;border-radius:6px}',
    'button.zb-ask{appearance:none;-webkit-appearance:none;border:0;background:transparent;cursor:pointer}',
    '.zb-ask{display:inline-flex!important;align-items:center;gap:8px}',
    '.zb-ask i{font-size:19px;line-height:1}',
    // phones: three buttons don't fit on one line in the hero, so "Get in touch" steps out there (Contact is in the bottom bar)
    '@media (max-width:479px){.layout_hero .cta_pair a[href="#contact"]{display:none}}'
  ].join('');
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function askButton(cls) {
    var b = el('button', cls + ' zb-ask', '<i class="ph ph-chat-circle-dots" aria-hidden="true"></i>Ask Zoltbot');
    b.type = 'button'; b.setAttribute('data-zb-chat', ''); return b;
  }
  function run() {
    if (document.getElementById('zb-home-cues')) return;
    var st = el('style'); st.id = 'zb-home-cues'; st.textContent = css; document.head.appendChild(st);
    // tiles
    [].forEach.call(document.querySelectorAll('.work_card'), function (card) {
      var body = card.querySelector('.work_card-body'); if (!body || body.querySelector('.zb-go')) return;
      var t = card.querySelector('.work_card-title'); if (t) { t.setAttribute('role', 'heading'); t.setAttribute('aria-level', '3'); }
      var path = (card.getAttribute('href') || '').replace(/[?#].*$/, '').replace(/\/+$/, '');
      var go = el('div', 'zb-go', '<span class="zb-go-cta">View case study<i class="ph ph-arrow-right" aria-hidden="true"></i></span>' +
        (LOCKED.indexOf(path) >= 0 ? '<span class="zb-lock"><i class="ph ph-lock-simple" aria-hidden="true"></i>Password</span>' : ''));
      body.appendChild(go);
    });
    // the line under "Selected work"
    var head = document.querySelector('#work .section_head');
    if (head && !document.querySelector('.zb-work-hint')) {
      var p = el('p', 'zb-work-hint', 'Open any project for the full case study. Need the password? ');
      var b = el('button', '', 'Ask Zoltbot'); b.type = 'button'; b.setAttribute('data-zb-chat', ''); p.appendChild(b);
      head.insertAdjacentElement('afterend', p);
    }
    // hero: Ask Zoltbot next to See the work
    var heroWork = document.querySelector('.layout_hero .cta_pair a[href="#work"]');
    if (heroWork && !heroWork.parentElement.querySelector('.zb-ask')) heroWork.insertAdjacentElement('afterend', askButton('btn btn--ghost'));
    // Contact: Ask Zoltbot next to the Contact button
    var cPrimary = document.querySelector('#contact .cta_pair .btn--primary');
    if (cPrimary && !cPrimary.parentElement.querySelector('.zb-ask')) cPrimary.insertAdjacentElement('afterend', askButton('btn btn--ghost'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
