/* zb-password — Zoltbot and a cloud sky for the zoltonbaize.com password page.
   - Puts the form on a liquid-glass card (uses the site's <zb-sky> glass when present, CSS glass otherwise).
   - Zoltbot floats outside the card: a 3D drone with an LED visor face that changes expression
     (idle, curious on focus, eyes shut while you type, grin on submit, sad after a wrong password, talking).
   - Optional chat: Zoltbot follows a scripted tree (about Zolton, what's behind the password, request access).
     Set window.ZB_CHAT_ENDPOINT to the Zoltbot function (zoltbot/netlify/functions/zoltbot.mjs) to go live:
       POST {type:'request', request:{...}} delivers an access request to Zolton,
       POST {type:'chat', messages:[...]} asks the model, only when a visitor goes off the tree -> {reply, chips}.
     window.ZB_CHAT_DEMO = true runs the same tree as a preview that sends nothing. With neither, no chat UI is shown.
   Contact mode: on a page with no password form, put data-zb-bot on any element (the "Get in touch" panel) and Zoltbot
   docks on its corner instead, with the same tree pointed at sending Zolton a message (POST {type:'request', request:{kind:'contact',...}}).
   Loads three.js 0.152.2 from jsDelivr (shared with the About sky). */
(function () {
  'use strict';
  if (window.__zbPassword) return; window.__zbPassword = true;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const host = document.querySelector('[data-zb-bot]');
  const CONTACT = !!host;
  // Late mode (Work page): Zoltbot waits below the screen, in the clouds, and only rushes up once someone has stayed at the
  // footer for a while ("sorry I'm late!"). Turn on with data-zb-bot-late on the host; the wait is window.ZB_BOT_LATE ms (default 6000).
  const LATE = CONTACT && host.hasAttribute('data-zb-bot-late');
  // Hero mode (Work page): he's the star of the landing view first. On load he flies in from far off in the sky, growing as he
  // comes, and settles beside the headline; at the footer he follows you down to the Contact panel. Mark the hero with data-zb-bot-hero.
  const HERO_EL = LATE ? document.querySelector('[data-zb-bot-hero]') : null;
  const HERO = !!HERO_EL;
  const form = CONTACT ? null : (document.querySelector('form[action*="wf_auth"]') || document.querySelector('.utility-page-form'));
  if (!form && !host) return;
  const wrap = CONTACT ? document.body : (form.closest('.utility-page-wrap') || document.body);
  const card = CONTACT ? host : (form.closest('.utility-page-content') || form);
  const input = CONTACT ? null : form.querySelector('input[type="password"]');
  const failEl = CONTACT ? null : document.querySelector('.w-form-fail');
  const failed = !!(failEl && getComputedStyle(failEl).display !== 'none');
  const ENDPOINT = window.ZB_CHAT_ENDPOINT || null;
  const DEMO = !ENDPOINT && (!!window.ZB_CHAT_DEMO || CONTACT);   // contact mode always talks; without an endpoint it's a preview
  const CHAT = !!(ENDPOINT || DEMO);
  // No backend yet on a real (non-preview) page: the contact tree hands the message to the visitor's email app instead,
  // addressed to the email already on the page, so nothing they write is lost and nothing says "preview".
  const PREVIEW_HOST = /\.webflow\.io$/.test(location.hostname);
  const mailEl = document.querySelector('a[href^="mailto:"]');
  // Where messages go: window.ZB_MAILTO (set once in the site-wide Zoltbot loader) or the page's own email link.
  // Every page (Work, About, password pages) hands the finished message to the visitor's email app, so it lands in Zolton's inbox.
  const MAILTO = PREVIEW_HOST ? '' : (window.ZB_MAILTO || (mailEl ? mailEl.getAttribute('href').replace(/^mailto:/, '').split('?')[0] : ''));
  const hasSky = !CONTACT && !!(window.customElements && customElements.get('zb-sky'));
  // Touch devices: the sky draws its glass in WebGL a beat behind native scrolling, so the card's glass would trail its text.
  // There the card and chat use CSS glass instead, which is part of the element and scrolls with it.
  const touch = matchMedia('(pointer: coarse)').matches;
  // Comic Zoltbot (Spider-Verse look): ink outlines, flat cel bands, halftone shadows and flame, off-register colour.
  // Off by default. Turn on with window.ZB_BOT_STYLE = 'comic' (set before this script), or ?comic in the address to preview
  // (?comic=0 clears it). The preview choice is remembered in this browser only.
  const COMIC = (() => {
    try {
      const q = location.search.match(/[?&]comic(=([01]))?\b/);
      if (q) { if (q[2] === '0') localStorage.removeItem('zbBotStyle'); else localStorage.setItem('zbBotStyle', 'comic'); }
      return window.ZB_BOT_STYLE === 'comic' || localStorage.getItem('zbBotStyle') === 'comic';
    } catch (e) { return window.ZB_BOT_STYLE === 'comic'; }
  })();
  const skyGlass = hasSky && !touch;
  // Nav icons: the password page doesn't load the icon font the other pages use; load it if it's missing.
  if (!document.querySelector('link[href*="phosphor"], script[src*="phosphor"]')) {
    ['regular', 'fill'].forEach(w => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://unpkg.com/@phosphor-icons/web@2.1.1/src/' + w + '/style.css'; document.head.appendChild(l); });
  }

  // ---------- Which page is protected ----------
  // Webflow serves this page at the protected URL and puts that path in a hidden "path" field.
  const NAMES = { '/gold': 'Gold', '/iconography': 'Icons', '/icons': 'Icons', '/atm': 'ATM' };
  const pathEl = form && form.querySelector('input[name="path"]');
  const protPath = ((window.ZB_PROTECTED_PATH || (pathEl && pathEl.value) || location.pathname) + '').replace(/\/+$/, '') || '/';
  const PAGE = CONTACT ? '' : window.ZB_PROTECTED_NAME || NAMES[protPath.toLowerCase()] ||
    (protPath === '/' || protPath === '/401' ? '' : protPath.split('/').pop().replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()));
  // The case study's full name, for the access request (Zolton sees exactly which page someone asked for)
  const CASES = { '/gold': 'Bringing Gold to Wells Fargo', '/iconography': 'Drawing One Cohesive System', '/icons': 'Drawing One Cohesive System', '/atm': 'A Teaching Machine' };
  const CASE = CONTACT ? '' : (CASES[protPath.toLowerCase()] || PAGE || 'a protected page');
  // One line on what's inside, so the password screen gives a reason to stay (people were leaving Gold's in 4 seconds)
  const TEASERS = {
    '/gold': 'How I made gold feel like gold: a premium Wells Fargo loader, rebuilt from a flat swatch into real, reflective material.',
    '/iconography': 'The grid, the rules and the hand-drawn icons that turned a patchwork icon set into one system.',
    '/icons': 'The grid, the rules and the hand-drawn icons that turned a patchwork icon set into one system.',
    '/atm': 'A few seconds of motion that teach people to tap to pay, fitted to every ATM reader Wells Fargo runs.' };
  const TEASER = CONTACT ? '' : (TEASERS[protPath.toLowerCase()] || '');
  // GA4 events for the access-request funnel: the page path only, never anything a visitor typed.
  const track = (name, extra) => { try { if (typeof window.gtag === 'function') window.gtag('event', name, Object.assign({ page_path: protPath }, extra || {})); } catch (e) {} };
  if (!CONTACT) {
    const h = card.querySelector('h1, h2, h3');
    // Site type: mono eyebrow + display title (Schibsted Grotesk 900), per the Portfolio 2.0 guidelines
    if (h) {
      h.classList.add('zb-pw-title'); h.textContent = PAGE || 'Protected page';
      const eb = document.createElement('div'); eb.className = 'zb-pw-eyebrow'; eb.textContent = PAGE ? 'Protected page' : 'zoltonbaize.com';
      h.parentNode.insertBefore(eb, h);
      const help = document.createElement('p'); help.className = 'zb-pw-help';
      help.textContent = PAGE ? 'Enter the password Zolton shared with you to view this case study.' : 'Enter the password Zolton shared with you.';
      h.after(help);
      if (TEASER) { const tz = document.createElement('p'); tz.className = 'zb-pw-teaser'; tz.textContent = TEASER; h.after(tz); }
    }
    if (PAGE) document.title = PAGE + ' is a protected page';
  }
  // Passwords are all lowercase: lowercase what's typed (Caps Lock and phone auto-capitals can't break it).
  if (input) {
    input.setAttribute('autocapitalize', 'none'); input.setAttribute('autocorrect', 'off'); input.spellcheck = false;
    input.addEventListener('input', () => { const v = input.value, l = v.toLowerCase(); if (v !== l) { const a = input.selectionStart, b = input.selectionEnd; input.value = l; try { input.setSelectionRange(a, b); } catch (e) {} } });
  }

  // ---------- Styles ----------
  const css = document.createElement('style');
  css.textContent = `
  :root { --zb-ease: cubic-bezier(.2,.8,.2,1); --zb-ink: #07283D; --zb-muted: #2A5570; }
  .zb-pw-raise { position: relative; z-index: 1; }
  .zb-pw-card.zb-glass:not(.zb-on-sky) { border-radius: 38px; background: var(--_zb-mode---mode--glass-bg, rgba(255,255,255,.62)); border: 1px solid var(--_zb-mode---mode--glass-border, rgba(255,255,255,.9)); box-shadow: 0 22px 50px -26px rgba(8,60,95,.45), inset 0 0 2px 1px rgba(255,255,255,.35), inset 0 0 10px 4px rgba(255,255,255,.15); backdrop-filter: blur(22px) saturate(160%); -webkit-backdrop-filter: blur(22px) saturate(160%); }
  .zb-glass { position: relative; border-radius: 28px; overflow: visible;
    background: linear-gradient(135deg, rgba(255,255,255,.22), rgba(255,255,255,.04) 55%, rgba(255,255,255,.12));
    border: 1px solid rgba(255,255,255,.62);
    box-shadow: inset 0 1.5px 0 rgba(255,255,255,.95), inset 0 -1px 0 rgba(255,255,255,.3), inset 0 0 24px rgba(255,255,255,.18), 0 30px 60px -30px rgba(4,34,58,.5);
    backdrop-filter: blur(9px) saturate(130%); -webkit-backdrop-filter: blur(9px) saturate(130%); }
  .zb-glass.zb-on-sky { background: transparent; border-color: transparent; box-shadow: none; backdrop-filter: none; -webkit-backdrop-filter: none; }
  .zb-pw-card { padding: 32px 28px; }
  .zb-pw-card .zb-pw-teaser { margin: 0 0 10px; max-width: 32ch; font: 600 17px/1.4 'Schibsted Grotesk', system-ui, sans-serif; color: var(--_zb-mode---mode--ink, #07283D); text-wrap: pretty; }
  /* Card content in the site's own styles (field, field_label, btn btn--primary, label-mono, type is--h1) */
  .zb-pw-page .zb-pw-card { width: min(340px, calc(100vw - 32px)); max-width: none; box-sizing: border-box; padding: clamp(26px,4vw,40px); text-align: left; font-family: 'Schibsted Grotesk', system-ui, sans-serif; color: var(--_zb-mode---mode--ink, #07283D); }
  .zb-pw-card form { display: flex; flex-direction: column; align-items: stretch; gap: 0; }
  .zb-pw-eyebrow { margin: 0 0 10px; font: 400 11px/1.4 'JetBrains Mono', ui-monospace, monospace; letter-spacing: .18em; text-transform: uppercase; color: var(--_zb-mode---mode--accent, #0A5C86); }
  .zb-pw-help { margin: 0 0 24px; max-width: 30ch; font: 400 15px/1.5 'Schibsted Grotesk', system-ui, sans-serif; color: var(--_zb-mode---mode--muted, #2A5570); text-wrap: pretty; }
  .zb-pw-card .zb-pw-title { margin: 0 0 12px; font: 900 clamp(38px, 5vw, 48px)/.98 'Schibsted Grotesk', system-ui, sans-serif; letter-spacing: -.035em; color: var(--_zb-mode---mode--ink, #07283D); text-wrap: balance; }
  .zb-pw-card label { display: block; margin: 0 0 8px; font: 400 11px/1.4 'JetBrains Mono', ui-monospace, monospace; letter-spacing: .1em; text-transform: uppercase; color: var(--_zb-mode---mode--muted, #2A5570); }
  .zb-pw-card input[type="password"] { box-sizing: border-box; width: 100%; min-height: 48px; margin: 0 0 14px; padding: 0 14px; border: 1px solid var(--_zb-mode---mode--glass-border, rgba(255,255,255,.9)); border-radius: 16px; background: var(--_zb-mode---mode--field-bg, rgba(255,255,255,.78)); font: 400 15px 'Schibsted Grotesk', system-ui, sans-serif; color: var(--_zb-mode---mode--ink, #07283D); box-shadow: none; outline: none; transition: box-shadow 220ms cubic-bezier(.2,0,0,1), border-color 220ms cubic-bezier(.2,0,0,1); }
  .zb-pw-card input[type="password"]::placeholder { color: var(--_zb-mode---mode--muted, #2A5570); opacity: .7; }
  .zb-pw-card input[type="password"]:focus-visible { border-color: var(--_zb-mode---mode--accent, #0A5C86); box-shadow: 0 0 0 3px var(--_zb-mode---mode--ghost-wash, rgba(1,151,128,.12)); }
  .zb-pw-card input[type="submit"], .zb-pw-card button[type="submit"] { -webkit-appearance: none; appearance: none; width: 100%; min-height: 48px; margin: 0; padding: 0 22px; border: 0; border-radius: 18px; background: var(--_zb-mode---mode--btn-primary-bg, #06222F); color: var(--_zb-mode---mode--btn-primary-ink, #EAFBF6); font: 700 15px 'Schibsted Grotesk', system-ui, sans-serif; cursor: pointer; transition: background-color 220ms cubic-bezier(.2,0,0,1), transform 220ms cubic-bezier(.2,0,0,1); }
  .zb-pw-card input[type="submit"]:active { transform: scale(.98); }
  .zb-pw-card input[type="submit"]:focus-visible { outline: 2px solid var(--_zb-mode---mode--accent, #0A5C86); outline-offset: 3px; }
  .zb-pw-card .w-form-fail { margin: 14px 0 0; padding: 12px 14px; border-radius: 16px; background: var(--_zb-mode---mode--danger-ink, #FFF4F2); color: var(--_zb-mode---mode--danger-bg, #A32718); font: 400 14px/1.4 'Schibsted Grotesk', system-ui, sans-serif; text-align: left; }
  /* Night: the site's dark-mode tokens (same values as the Webflow mode variables) */
  :root.zb-night, .zb-night body { --_zb-mode---mode--ink: #EAF6FD; --_zb-mode---mode--muted: #B3D3E5; --_zb-mode---mode--accent: #5FDBFF; --_zb-mode---mode--live: #00E0B8; --_zb-mode---mode--glass-bg: rgba(10,28,48,.58); --_zb-mode---mode--glass-border: rgba(160,220,250,.22); --_zb-mode---mode--hair: rgba(160,220,250,.16); --_zb-mode---mode--btn-primary-bg: #00E0B8; --_zb-mode---mode--btn-primary-ink: #03231D; --_zb-mode---mode--btn-secondary-bg: rgba(160,205,240,.13); --_zb-mode---mode--ghost-wash: rgba(0,224,184,.14); --_zb-mode---mode--danger-bg: #FF8474; --_zb-mode---mode--danger-ink: #2B0904; --_zb-mode---mode--liquid-bg: rgba(10,28,48,.42); --_zb-mode---mode--mark: #EAF6FD; --_zb-mode---mode--field-bg: rgba(3,15,26,.5); --_zb-mode---mode--btn-secondary-border: rgba(180,220,248,.26); }
  .zb-pw-dock.zb-waiting { pointer-events: none; }
  .zb-pw-dock.zb-hero-wait { opacity: 0; pointer-events: none; }
  .zb-pw-dock.zb-in-hero .zb-pw-bubble { left: auto; right: 84%; top: 16%; width: max-content; white-space: nowrap; border-radius: 18px 18px 6px 18px; transform-origin: 100% 100%; }
  @media (max-width: 819px) { .zb-pw-dock.zb-late.zb-in-hero .zb-pw-bubble { left: 0; right: 0; top: -2%; bottom: auto; height: auto; margin: 0 auto; border-radius: 18px; transform-origin: 50% 100%; } }
  @media (max-width: 819px) { .zb-pw-dock.zb-late, .zb-pw-dock.zb-contact { width: 190px; height: 190px; } .zb-pw-dock.zb-late .zb-pw-bubble { left: 0; right: 0; top: -6%; margin: 0 auto; width: max-content; white-space: nowrap; border-radius: 18px; transform-origin: 50% 100%; } }
  /* light mode: a white robot on the near-white page needs an outline, so a sky-blue edge and glow */
  :root:not(.zb-night) .zb-pw-dock.zb-late canvas, :root:not(.zb-night) .zb-pw-dock.zb-contact canvas { filter: drop-shadow(0 0 1px rgba(40,130,210,.7)) drop-shadow(0 8px 20px rgba(90,170,240,.55)); }
  :root:not(.zb-night) .zb-pw-dock.zb-late .zb-pw-bubble, :root:not(.zb-night) .zb-pw-dock.zb-contact .zb-pw-bubble { box-shadow: 0 6px 18px -6px rgba(60,150,230,.5); border-color: rgba(60,150,230,.3); }
  .zb-puff { position: fixed; z-index: 5; width: 260px; height: 160px; margin: -80px 0 0 -130px; border-radius: 50%; pointer-events: none; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,.6) 45%, rgba(255,255,255,0)); opacity: 0; transform: scale(.4); }
  .zb-night .zb-puff { background: radial-gradient(closest-side, rgba(150,175,210,.7), rgba(120,145,185,.35) 45%, rgba(120,145,185,0)); }
  .zb-puff.go { animation: zb-puff 1.4s cubic-bezier(.2,.8,.2,1) forwards; }
  @keyframes zb-puff { 0% { opacity: 0; transform: scale(.4); } 18% { opacity: 1; } 100% { opacity: 0; transform: scale(1.9) translateY(-30px); } }
  .zb-pw-dock { position: fixed; left: 0; top: 0; width: 320px; height: 320px; z-index: 6; cursor: pointer; border-radius: 50%; will-change: transform; -webkit-tap-highlight-color: transparent; }
  .zb-pw-dock:focus-visible { outline: 2px solid #0A5C86; outline-offset: -20px; }
  /* The 3D canvas overhangs the dock on every side so banking rotors, the flame and the exhaust are never cropped */
  .zb-pw-dock canvas { position: absolute; left: -35%; top: -30%; width: 170%; height: 170%; display: block; pointer-events: none; }
  .zb-pw-dock.zb-comic canvas, :root:not(.zb-night) .zb-pw-dock.zb-late.zb-comic canvas, :root:not(.zb-night) .zb-pw-dock.zb-contact.zb-comic canvas { filter: drop-shadow(2.5px 1px 0 rgba(255,64,110,.5)) drop-shadow(-2px -1px 0 rgba(0,180,255,.45)); }
  .zb-pw-bubble { position: absolute; left: 76%; top: 26%; white-space: nowrap; padding: 9px 14px; border-radius: 18px 18px 18px 6px; font: 600 13px system-ui, -apple-system, sans-serif; color: var(--zb-ink);
    opacity: 0; transform: translateY(6px) scale(.96); transform-origin: 0 100%; transition: opacity 300ms var(--zb-ease), transform 300ms var(--zb-ease); pointer-events: none; }
  .zb-pw-bubble.on { opacity: 1; transform: none; }
  /* Dec 2026: testers didn't know he was tappable. The bubble is now clickable (it used to let taps fall through) and carries a real-looking
     Chat button; it lifts on hover, presses on tap, and nudges once a few seconds after it appears. */
  .zb-pw-bubble.on { pointer-events: auto; cursor: pointer; }
  .zb-pw-bubble.zb-b2 { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 11px 12px 12px 14px; }
  .zb-b-cta { display: inline-flex; align-items: center; gap: 7px; min-height: 34px; padding: 0 15px 0 11px; border-radius: 999px; background: #06222F; color: #EAFBF6; font: 600 13px/1 system-ui, -apple-system, sans-serif; transition: transform 200ms var(--zb-ease), box-shadow 200ms var(--zb-ease); }
  .zb-b-cta i { font-size: 17px; line-height: 1; }
  .zb-night .zb-b-cta { background: #EAF6FD; color: #07283D; }
  @media (hover: hover) { .zb-pw-dock:hover .zb-pw-bubble.on { transform: translateY(-3px); } .zb-pw-dock:hover .zb-b-cta { box-shadow: 0 8px 18px -8px rgba(6,34,47,.6); } }
  .zb-pw-dock:active .zb-b-cta { transform: scale(.96); }
  .zb-pw-bubble.zb-nudge { animation: zb-nudge 900ms var(--zb-ease) 1; }
  @keyframes zb-nudge { 0%, 100% { transform: none; } 30% { transform: translateY(-7px) scale(1.05); } 62% { transform: translateY(1px) scale(.99); } }
  @media (prefers-reduced-motion: reduce) { .zb-pw-bubble.zb-nudge { animation: none; } }
  /* hero: the taller bubble grows up from his side, clear of the headline */
  .zb-pw-dock.zb-in-hero .zb-pw-bubble.zb-b2 { top: auto; bottom: 62%; }
  /* phones: he sits left of centre and the bubble sits beside his face, clear of the light/dark toggle (it used to hide the word "chat") */
  @media (max-width: 819px) { .zb-pw-dock.zb-late .zb-pw-bubble.zb-b2, .zb-pw-dock.zb-late.zb-in-hero .zb-pw-bubble.zb-b2 { left: 80%; right: auto; top: 22%; bottom: auto; margin: 0; border-radius: 18px 18px 18px 6px; transform-origin: 0 100%; } }
  /* About (contact card, not late): phones get the same small dock and side bubble; the greeting wraps, the button never does */
  .zb-b-cta { white-space: nowrap; }
  @media (max-width: 819px) { .zb-pw-dock.zb-contact .zb-pw-bubble.zb-b2 { left: 80%; right: auto; top: 22%; bottom: auto; margin: 0; width: max-content; max-width: 168px; white-space: normal; line-height: 1.3; border-radius: 18px 18px 18px 6px; transform-origin: 0 100%; } }
  .zb-chat { position: fixed; z-index: 5; width: 340px; display: flex; flex-direction: column; color: var(--zb-ink); font: 14px/1.45 system-ui, -apple-system, sans-serif;
    opacity: 0; transform: translateY(10px) scale(.98); pointer-events: none; transition: opacity 300ms var(--zb-ease), transform 300ms var(--zb-ease); }
  .zb-chat.open { opacity: 1; transform: none; pointer-events: auto; }
  .zb-chat-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 14px 16px 10px 18px; border-bottom: 1px solid rgba(7,40,61,.1); }
  .zb-chat-head strong { display: block; font-size: 15px; }
  .zb-chat-head span { font-size: 12px; color: var(--zb-muted); }
  .zb-chat-x { border: 0; background: rgba(255,255,255,.55); color: var(--zb-ink); width: 32px; height: 32px; border-radius: 50%; font-size: 18px; line-height: 1; cursor: pointer; }
  .zb-chat-log { flex: 1; overflow-y: auto; padding: 14px 14px 6px; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
  .zb-msg { max-width: 85%; padding: 9px 12px; border-radius: 16px; white-space: pre-wrap; word-wrap: break-word; }
  .zb-msg.zb-rr { padding: 6px; width: 100%; max-width: 100%; box-sizing: border-box; }
  .zb-msg.zb-rr iframe { display: block; width: 100%; aspect-ratio: 16 / 9; border: 0; border-radius: 12px; }
  .zb-pw-dock.zb-dancing::before, .zb-pw-dock.zb-dancing::after { content: '♪'; position: absolute; top: 4%; left: 12%; font: 700 28px/1 system-ui, sans-serif; color: #fff; text-shadow: 0 2px 8px rgba(4,34,58,.35); pointer-events: none; animation: zbNote 1.6s ease-out infinite; z-index: 3; }
  .zb-pw-dock.zb-dancing::after { content: '♫'; left: auto; right: 14%; animation-delay: .8s; }
  @keyframes zbNote { 0% { opacity: 0; transform: translateY(10px) rotate(-10deg) scale(.8); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(-60px) rotate(14deg) scale(1.15); } }
  @media (prefers-reduced-motion: reduce) { .zb-pw-dock.zb-dancing::before, .zb-pw-dock.zb-dancing::after { animation: none; opacity: .9; } }
  .zb-msg.bot { align-self: flex-start; background: rgba(255,255,255,.72); border-bottom-left-radius: 6px; }
  .zb-msg.me { align-self: flex-end; background: #06222F; color: #EAFBF6; border-bottom-right-radius: 6px; }
  .zb-msg.typing { display: inline-flex; gap: 5px; padding: 12px 14px; }
  .zb-msg.typing i { width: 7px; height: 7px; border-radius: 50%; background: #2A5570; opacity: .35; animation: zb-dot 1s infinite; }
  .zb-msg.typing i:nth-child(2) { animation-delay: .15s; } .zb-msg.typing i:nth-child(3) { animation-delay: .3s; }
  @keyframes zb-dot { 0%,60%,100% { opacity: .3; transform: none; } 30% { opacity: 1; transform: translateY(-3px); } }
  .zb-msg.note { align-self: center; max-width: 100%; font-size: 12px; color: var(--zb-muted); background: none; padding: 2px 0; }
  .zb-chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 14px 8px; }
  .zb-chip { border: 1px solid rgba(7,40,61,.16); background: rgba(255,255,255,.6); color: var(--zb-ink); border-radius: 999px; padding: 6px 11px; font: 600 12px system-ui, sans-serif; cursor: pointer; }
  .zb-chat-form { display: flex; gap: 8px; padding: 10px 12px 12px; border-top: 1px solid rgba(7,40,61,.1); }
  .zb-chat-form input { flex: 1; min-width: 0; font: 14px system-ui, sans-serif; padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(7,40,61,.14); background: rgba(255,255,255,.8); color: var(--zb-ink); }
  .zb-chat-form button { border: 0; border-radius: 12px; padding: 0 14px; background: #06222F; color: #EAFBF6; font: 600 13px system-ui, sans-serif; cursor: pointer; }
  .zb-chat button:focus-visible, .zb-chat input:focus-visible { outline: 2px solid #0A5C86; outline-offset: 2px; }
  @keyframes zb-shake { 0%,100% { transform: translateX(0); } 15% { transform: translateX(-11px); } 30% { transform: translateX(9px); } 45% { transform: translateX(-7px); } 60% { transform: translateX(5px); } 75% { transform: translateX(-3px); } }
  .zb-shake { animation: zb-shake 520ms var(--zb-ease); }
  .zb-right { box-shadow: 0 0 0 3px var(--_zb-mode---mode--ghost-wash, rgba(1,151,128,.12)) !important; border-color: var(--_zb-mode---mode--live, #017465) !important; }
  .zb-wrong { box-shadow: 0 0 0 3px rgba(163,39,24,.16) !important; border-color: var(--_zb-mode---mode--danger-bg, #A32718) !important; }
  @media (prefers-reduced-motion: reduce) { .zb-shake { animation: none; } }
  .zb-pw-sky { position: fixed; inset: 0; z-index: 0; pointer-events: none; background: linear-gradient(178deg,#1E7FC4 0%,#7FD0F0 46%,#CFEBF9 74%,#F6E9D2 100%); }
  /* Site nav and footer on the password page: nav stays fixed at the top (thumb bar at the bottom on phones), footer pins to the bottom */
  @media (min-width: 768px) { .zb-pw-page .utility-page-wrap { box-sizing: border-box; height: auto; min-height: 100vh; max-height: none; padding-top: 108px; padding-bottom: 64px; } }   /* card never slides under the nav or footer */
  .zb-pw-page .page_footer { position: fixed; left: clamp(20px,4vw,48px); right: clamp(20px,4vw,48px); bottom: 18px; margin: 0; padding-top: 14px; z-index: 2; }
  @media (max-width: 767px) {
    .zb-pw-page .page_footer { bottom: 96px; justify-content: center; text-align: center; }
    .zb-has-thumb .zb-chat { bottom: 92px !important; height: min(52vh, 420px) !important; }
    .zb-pw-page.zb-has-thumb .zb-chat.zb-peek { bottom: 12px !important; height: auto !important; z-index: 22; }   /* short help card sits over the thumb nav so the password field stays clear */
  }
  /* Keyboard open on a phone: the card slides up so the field and Submit sit just above the keyboard; nav, toggle and bubble step aside */
  .zb-pw-card { transition: transform 260ms var(--zb-ease); }
  .zb-kb .nav_thumb, .zb-kb .theme_toggle, .zb-kb .zb-pw-bubble, .zb-kb .page_footer { opacity: 0 !important; pointer-events: none !important; transition: opacity 160ms; }
  .zb-kb .zb-pw-help, .zb-kb .zb-pw-teaser, .zb-kb .zb-pw-eyebrow, .zb-kb .pw_help, .zb-kb .pw_eyebrow { display: none !important; }   /* compact card so Zoltbot fits above it */
  .zb-kb .zb-pw-card { padding-top: 22px; padding-bottom: 22px; }
  .zb-kb .zb-pw-dock { width: 190px !important; height: 190px !important; }   /* smaller Zoltbot so he fits above the keyboard too */
  .zb-kb .zb-pw-card .zb-pw-title { font-size: 30px; margin-bottom: 14px; }
  .zb-pw-sky canvas { position: absolute; inset: 0; width: 100%; height: 100%; transition: opacity 420ms; }
  .zb-pw-sky { transition: background 420ms; }
  /* Night (dark mode): deep sky, smoky glass, light ink */
  .zb-night { --zb-ink: #EAF6FD; --zb-muted: #9CC3DC; }
  .zb-night .zb-pw-sky { background: linear-gradient(178deg,#040D1C 0%,#0B2340 44%,#13375C 76%,#1E4E72 100%); }
  .zb-night .zb-pw-sky canvas { opacity: .09; }
  .zb-night .zb-glass:not(.zb-on-sky):not(.zb-pw-card) { background: linear-gradient(135deg, rgba(148,196,232,.16), rgba(148,196,232,.04) 55%, rgba(148,196,232,.1)); border-color: rgba(180,220,248,.3); box-shadow: inset 0 1.5px 0 rgba(215,238,255,.32), 0 30px 60px -30px rgba(0,0,0,.7); }
  .zb-night .zb-chat { background: rgba(10,30,50,.62); }
  .zb-night .zb-msg.bot, .zb-night .zb-chip, .zb-night .zb-chat-x, .zb-night .zb-chat-form input { background: rgba(255,255,255,.1); border-color: rgba(180,220,248,.22); color: var(--zb-ink); }
  .zb-night .zb-chat-head, .zb-night .zb-chat-form { border-color: rgba(180,220,248,.16); }
  .zb-night .zb-msg.me, .zb-night .zb-chat-form button { background: #EAF6FD; color: #07283D; }
  /* Password pages: Zoltbot's speech bubble becomes a small card, "Need access? Have a question?" with a Request access button */
  .zb-pw-bubble.zb-bubble-swap { visibility: hidden; }   /* the plain bubble stays in place (it's what the card lines up with) */
  .zb-req { position: fixed; left: 0; top: 0; z-index: 7; display: flex; flex-direction: column; align-items: flex-start; gap: 9px; max-width: 236px;
    padding: 11px 12px 12px 14px; border-radius: 18px 18px 18px 6px; color: var(--zb-ink);
    opacity: 0; pointer-events: none; transition: opacity 300ms var(--zb-ease); will-change: transform; }
  .zb-req.on { opacity: 1; pointer-events: auto; }
  .zb-req-q { border: 0; background: none; padding: 0; margin: 0; color: inherit; font: 600 13px/1.3 system-ui, -apple-system, sans-serif; text-align: left; cursor: pointer; }
  .zb-req-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 14px; border: 1.5px solid #06222F; border-radius: 999px; background: rgba(255,255,255,.55); color: #06222F;
    font: 700 13px 'Schibsted Grotesk', system-ui, sans-serif; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background 160ms, color 160ms; }
  .zb-req-btn i { font-size: 15px; }
  .zb-req-btn:hover { background: #06222F; color: #EAFBF6; }
  .zb-req-btn:active { transform: scale(.97); }
  .zb-req-btn:focus-visible, .zb-req-q:focus-visible, .zb-msg-link:focus-visible { outline: 2px solid #0A5C86; outline-offset: 3px; }
  .zb-night .zb-req-btn { border-color: #EAF6FD; background: rgba(255,255,255,.08); color: #EAF6FD; }
  .zb-night .zb-req-btn:hover { background: #EAF6FD; color: #07283D; }
  .zb-night .zb-req-btn:focus-visible, .zb-night .zb-req-q:focus-visible, .zb-night .zb-msg-link:focus-visible { outline-color: #5FDBFF; }
  .zb-kb .zb-req { opacity: 0 !important; pointer-events: none !important; }   /* phone keyboard up: step aside like the bubble */
  .zb-msg-link { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; padding: 9px 14px; border-radius: 999px; background: #06222F; color: #EAFBF6; font: 700 13px system-ui, sans-serif; text-decoration: none; }
  .zb-night .zb-msg-link { background: #EAF6FD; color: #07283D; }
  @media (max-width: 819px) {
    .zb-pw-card { margin-top: 176px; }
    .zb-pw-page .utility-page-wrap { box-sizing: border-box; height: auto; min-height: 100vh; min-height: 100svh; max-height: none; padding-bottom: 104px; }   /* keep the card clear of the bottom thumb nav */
    .zb-pw-help { margin-bottom: 18px; }
    .zb-pw-dock { width: 260px; height: 260px; }
    .zb-pw-bubble { left: 60%; top: -6px; width: 128px; white-space: normal; line-height: 1.3; }
    .zb-chat.zb-peek { height: auto !important; }
    .zb-chat.zb-peek .zb-chat-form, .zb-chat.zb-peek .zb-chat-head span { display: none; }
    .zb-chat.zb-peek .zb-chat-log { flex: none; }
    .zb-chat { left: 12px !important; right: 12px; bottom: 12px; top: auto !important; width: auto; height: min(60vh, 480px) !important; background: rgba(238,247,253,.88); }
    .zb-night .zb-chat { background: rgba(10,30,50,.9); }
  }`;
  document.head.appendChild(css);

  // ---------- Sky, glass card ----------
  if (!CONTACT) {
    wrap.classList.add('zb-pw-raise');
    card.classList.add('zb-glass', 'zb-pw-card');
    document.documentElement.classList.add('zb-pw-page');
  }
  if (document.querySelector('.nav_thumb')) document.documentElement.classList.add('zb-has-thumb');
  // Dark mode: follows the site's night sky (zb-sky[night]) or a dark theme class, else the system setting.
  let forcedNight = null, ownSky = null;
  const mqDark = matchMedia('(prefers-color-scheme: dark)');
  function isNight() {
    if (forcedNight !== null) return forcedNight;
    const de = document.documentElement, other = [...document.querySelectorAll('zb-sky')].find(x => x !== ownSky);
    if (other && other.hasAttribute('night')) return !/^(0|false)$/.test(other.getAttribute('night'));
    if (de.getAttribute('data-mode')) return de.getAttribute('data-mode') === 'dark';   // zb-theme.js, the site-wide setting
    if (de.classList.contains('dark') || de.dataset.theme === 'dark' || document.body.classList.contains('dark')) return true;
    try { const t = localStorage.getItem('zb-home-mode') || localStorage.getItem('zbTheme'); if (t) return t === 'dark'; } catch (e) {}
    return false;   // the site is a day sky by default; night only when the visitor picks it with the toggle
  }
  function applyNight() {
    const n = isNight(); document.documentElement.classList.toggle('zb-night', n);
    if (ownSky) ownSky.setAttribute('night', n ? '1' : '0');
  }
  window.zbPasswordNight = (on) => { forcedNight = on == null ? null : !!on; applyNight(); };
  if (mqDark.addEventListener) mqDark.addEventListener('change', applyNight);
  if (hasSky) {
    const sky = document.createElement('zb-sky'); sky.setAttribute('fixed', ''); ownSky = sky;
    document.body.insertBefore(sky, document.body.firstChild);
    if (skyGlass) { card.classList.add('zb-on-sky'); card.setAttribute('data-zb-glass', ''); card.setAttribute('data-zb-radius', '38'); }
  } else if (!CONTACT) {
    paintSky();
  }
  applyNight();
  setInterval(applyNight, 1000);   // follow the site's theme toggle
  addEventListener('zb-theme', applyNight);
  function paintSky() {
    const sky = document.createElement('div'); sky.className = 'zb-pw-sky';
    const c = document.createElement('canvas'); sky.appendChild(c);
    document.body.insertBefore(sky, document.body.firstChild);
    const g = c.getContext('2d');
    const puff = (seed) => {
      const pc = document.createElement('canvas'); pc.width = 640; pc.height = 360;
      const q = pc.getContext('2d'); let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 9; i++) {
        const x = 200 + r() * 240, y = 190 + r() * 40 - (i < 4 ? 40 : 0), rad = 50 + r() * 60;
        const gr = q.createRadialGradient(x, y - rad * 0.2, 0, x, y, rad);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        q.fillStyle = gr; q.beginPath(); q.arc(x, y, rad, 0, Math.PI * 2); q.fill();
      }
      q.globalCompositeOperation = 'source-atop';
      const sh = q.createLinearGradient(0, 200, 0, 330); sh.addColorStop(0, 'rgba(170,200,225,0)'); sh.addColorStop(1, 'rgba(150,185,215,.55)');
      q.fillStyle = sh; q.fillRect(0, 0, 640, 360);
      return pc;
    };
    const puffs = [puff(7), puff(91), puff(303)];
    const items = Array.from({ length: 9 }, (_, i) => ({ p: puffs[i % 3], x: Math.random(), y: 0.08 + (i / 9) * 0.85, s: 0.45 + Math.random() * 0.8, v: 0.004 + Math.random() * 0.008 }));
    const draw = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      items.forEach(it => {
        if (!reduce) it.x += it.v / 60;
        if (it.x > 1.25) it.x = -0.35;
        const cw = 640 * it.s * Math.max(0.7, w / 1400), ch = cw * 360 / 640;
        g.globalAlpha = 0.92; g.drawImage(it.p, it.x * w - cw / 2, it.y * h - ch / 2, cw, ch);
      });
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  // ---------- Dock (Zoltbot lives here, outside the card) ----------
  const img = form && form.querySelector('img'); if (img) img.style.display = 'none';
  const dock = document.createElement('div');
  dock.className = 'zb-pw-dock';
  if (CHAT) { dock.setAttribute('role', 'button'); dock.setAttribute('tabindex', '0'); dock.setAttribute('aria-label', 'Chat with Zoltbot, Zolton’s sidekick robot'); }
  else { dock.setAttribute('role', 'img'); dock.setAttribute('aria-label', 'Zoltbot, Zolton’s sidekick robot'); }
  // He and his chat live in the page's own layer (inside .page_root, under its nav at z-index 20), so the nav always stays on top
  const LAYER = (CONTACT && document.querySelector('.page_root')) || document.body;
  LAYER.appendChild(dock);
  if (CONTACT && !LATE) dock.classList.add('zb-contact');   // About: the contact card at the end of the page
  // The dock follows its anchor: the card's top-right corner, or the top of the chat panel when it is open.
  (function follow() {
    let cx = null, cy = null, last = performance.now();
    function anchor() {
      const s = dock.offsetWidth || 320, r = card.getBoundingClientRect(), mobile = innerWidth < 820;
      const chatUp = bus.chatOpen && chat && !chat.el.classList.contains('zb-peek');
      if (bus.anchor) { const a = bus.anchor(s, chatUp); if (a) return a; }
      // chat open: he flies to the chat window and perches on its top edge, riding along with it (it's fixed, so it stays put on scroll)
      if (chatUp) { const p = chat.el.getBoundingClientRect(), k = chatScale(mobile); return [p.left + p.width / 2 - s / 2, p.top - s * k * 0.22 - s / 2]; }
      if (HERO && !bus.arrived) return heroSpot(s, mobile);
      if (LATE && !bus.arrived) return [innerWidth * 0.62 - s / 2, innerHeight + s * 0.55];   // waiting below the screen, in the clouds
      if (CONTACT && !chatUp) {   // landed (or About, which has no late arrival): just past the end of the Contact heading, kept on screen
        // where the text really ends (the heading box is full width): beside the heading if there's room, else beside the line under it
        const textBox = el => { if (!el) return null; const rg = document.createRange(); rg.selectNodeContents(el); const b = rg.getBoundingClientRect(); return b.width ? b : el.getBoundingClientRect(); };
        const room = innerWidth - (mobile ? 8 : 170), hd = textBox(host.querySelector('h1, h2, h3')), pp = textBox(host.querySelector('p'));
        if (mobile && !LATE) {   // About on phones: the card is the last thing on the page, so there's no room above it; he waits just under it, bubble beside him
          const cx = Math.min(innerWidth / 2, Math.max(s * 0.62 + 4, innerWidth * 0.3));
          return [cx - s / 2, r.bottom + s * 0.08];
        }
        if (mobile || !hd) {   // phones: centred in the gap between the logo strip and the Contact heading, bubble above his head
          const q = (hd || host.getBoundingClientRect()), sb = document.querySelector('.zbx-strip'), top = sb ? sb.getBoundingClientRect().bottom : q.top - 170;
          const cx = Math.min(innerWidth / 2, Math.max(s * 0.62 + 4, innerWidth * 0.3));   // left of centre: his Chat bubble sits to his right
          return [cx - s / 2, (top + q.top) / 2 - s * 0.46];   // in the gap
        }
        const xr = Math.max(hd.right, pp ? pp.right : 0);   // About: the line under the heading is the wider one, so clear that too
        if (xr + s * 0.75 <= room) return [xr > hd.right ? xr + s * 0.04 : hd.right - s * 0.12, hd.top + hd.height / 2 - s * 0.5];
        const q = pp || hd; return [Math.min(q.right + 24 - s * 0.22, room - s * 0.8), hd.bottom - s * 0.16];   // under the heading, right of the copy
      }
      if (mobile) return [r.left + r.width / 2 - s / 2, r.top - s * (document.documentElement.classList.contains('zb-kb') ? 0.84 : 0.7)];   // keyboard up: hover just above the compact card
      return [r.right - s * 0.56, r.top - s * 0.44];   // tucked in over the card's top-right corner, clear of the nav
    }
    // Hero spot: in the open sky beside the headline (desktop), or centred above it (phones). s is his unscaled size.
    function heroSpot(s, mobile) {
      const h1 = HERO_EL.querySelector('h1'), rg = document.createRange(); if (h1) rg.selectNodeContents(h1);
      const hb = h1 ? rg.getBoundingClientRect() : HERO_EL.getBoundingClientRect(), r = HERO_EL.getBoundingClientRect(), k = heroScale(mobile);
      if (mobile) {   // phones: centred just above the eyebrow, moving with the hero, so he scrolls up and out of view with it
        const first = HERO_EL.querySelector('.label-mono, h1') || h1, top = first ? first.getBoundingClientRect().top : hb.top;
        const cx = Math.min(innerWidth / 2, Math.max(s * k * 0.5 + 4, innerWidth * 0.28));   // left of centre: his bubble sits to his right
        return [cx - s / 2, top - s * k * 0.5 - 14 - s / 2];
      }
      // his centre: clear of the headline, in the open sky on the right, leaving room for his speech bubble
      const mid = Math.min(Math.max(hb.right + s * k * 0.78, r.left + r.width * 0.68), innerWidth - s * k * 0.62 - 24);   // bubble sits above him here
      return [mid - s / 2, hb.top + hb.height / 2 - s / 2 - s * 0.08];
    }
    const num = (v, d) => (v != null && isFinite(v) ? +v : d) * (window.ZB_BOT_SIZE != null && isFinite(window.ZB_BOT_SIZE) ? +window.ZB_BOT_SIZE : 1);   // Draft Controls: Work · Zoltbot · His size
    function heroScale(mobile) { return num(window.ZB_BOT_HERO_SCALE, mobile ? 1.1 : 1.65); }   // phones 1.3 -> 1.1 so his Chat bubble fits beside him
    function chatScale(mobile) { return num(window.ZB_BOT_CHAT_SCALE, mobile ? 0.9 : 1.02); }
    function baseScale(mobile) { return CONTACT ? num(window.ZB_BOT_SCALE, mobile ? 1.1 : 1.25) : 1; }   // Work Contact panel, About
    let sc = 1;   // his scale: big in the hero, normal elsewhere, a speck at the start of the fly-in
    // Spring-damper flight: he accelerates toward his spot, overshoots a touch and settles.
    // Velocity and acceleration feed the 3D side (banking, thruster flame, exhaust that stays behind).
    let vx = 0, vy = 0;
    const K = 70, C = 2 * Math.sqrt(K) * 0.62;
    function step(now) {
      const total = Math.min(0.25, (now - last) / 1000); last = now;
      const [tx, ty] = anchor();
      const mobileNow = innerWidth < 820, inHero = HERO && !bus.arrived && !(bus.chatOpen && chat && !chat.el.classList.contains('zb-peek'));
      const chatNow = bus.chatOpen && chat && !chat.el.classList.contains('zb-peek');
      const tS = chatNow ? chatScale(mobileNow) : inHero ? heroScale(mobileNow) : baseScale(mobileNow);
      if (inHero !== bus.inHeroCls) { bus.inHeroCls = inHero; dock.classList.toggle('zb-in-hero', inHero); }
      if (HERO && bus.flyT0 != null) {   // the fly-in from the distance: a scripted arc that ends exactly on his hero spot
        const D = 2600, u = Math.min(1, (now - bus.flyT0) / D), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        const sx0 = innerWidth * (mobileNow ? 0.78 : 0.86) - (dock.offsetWidth || 320) / 2, sy0 = innerHeight * 0.16 - (dock.offsetWidth || 320) / 2;
        const nx = sx0 + (tx - sx0) * e, ny = sy0 + (ty - sy0) * e - Math.sin(Math.PI * e) * innerHeight * 0.08;
        if (cx !== null && total > 0) { vx = (nx - cx) / total; vy = (ny - cy) / total; if (window.__zbBus) { const b = window.__zbBus; b.vx = vx * 0.6; b.vy = vy * 0.6; b.ax = 0; b.ay = 0; b.mdx += nx - cx; b.mdy += ny - cy; } }
        cx = nx; cy = ny; sc = 0.035 + (tS - 0.035) * Math.pow(e, 1.5);
        if (u >= 1) { bus.flyT0 = null; vx = vy = 0; bus.flyDone = true; if (bus.onFlyDone) bus.onFlyDone(); }
        dock.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) scale(' + sc.toFixed(3) + ')';
        requestAnimationFrame(step); return;
      }
      sc += (tS - sc) * Math.min(1, total * 5);
      if (bus.teleport) { cx = tx; cy = ty; vx = vy = 0; bus.teleport = false; }
      if (cx === null || reduce) { cx = tx; cy = ty; vx = vy = 0; }
      else {
        // fixed 1/60 s substeps, so a slow frame (heavy page, busy phone) never leaves him trailing behind
        const n = Math.max(1, Math.ceil(total / 0.0167)), dt = total / n;
        let ax = 0, ay = 0, sx = 0, sy = 0;
        for (let k = 0; k < n; k++) {
          ax = K * (tx - cx) - C * vx; ay = K * (ty - cy) - C * vy;
          vx += ax * dt; vy += ay * dt;
          const dx = vx * dt, dy = vy * dt; cx += dx; cy += dy; sx += dx; sy += dy;
        }
        if (window.__zbBus) { const b = window.__zbBus; b.vx = vx; b.vy = vy; b.ax = ax; b.ay = ay; b.mdx += sx; b.mdy += sy; }
      }
      dock.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)' + (Math.abs(sc - 1) > 0.002 ? ' scale(' + sc.toFixed(3) + ')' : '');
      { const ss = (dock.offsetWidth || 320) * Math.max(1, sc); bus.onscreen = !dock.classList.contains('zb-hero-wait') && cx > -ss * 1.2 && cy > -ss * 1.2 && cx < innerWidth + ss * 0.2 && cy < innerHeight + ss * 0.2; }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  })();
  let bubble = null, nudged = false;
  // greeting + a Chat button (the whole bubble opens the chat: it sits inside his button)
  function setBubble(greet) { if (!bubble) return; bubble.classList.add('zb-b2'); bubble.innerHTML = '<span class="zb-b-t"></span><span class="zb-b-cta" aria-hidden="true"><i class="ph ph-chat-circle-dots"></i>Chat with me</span>'; bubble.firstChild.textContent = greet; }
  // show it; the first time, nudge it once a few seconds later if the chat hasn't been opened (he hops, the bubble bounces)
  function showBubble() {
    if (!bubble) return; bubble.classList.add('on');
    if (nudged || !bubble.classList.contains('zb-b2')) return; nudged = true;
    let seen = 0;   // About loads him at the end of a long page: wait until he's actually on screen, then a beat more
    const tryNudge = () => { const b = window.__zbBus; if (!bubble.classList.contains('on') || (b && b.chatOpen)) return;
      if (b && !b.onscreen) { seen = 0; return setTimeout(tryNudge, 800); }
      if (!seen) { seen = 1; return setTimeout(tryNudge, 2600); }
      if (b) { b.mood = 'happy'; b.moodUntil = performance.now() / 1000 + 1.4; b.hopReq = true; }
      bubble.classList.add('zb-nudge'); setTimeout(() => bubble.classList.remove('zb-nudge'), 1000); };
    setTimeout(tryNudge, 1900);
  }
  if (CHAT) {
    bubble = document.createElement('div'); bubble.className = 'zb-pw-bubble zb-glass';
    if (HERO || CONTACT) setBubble(HERO ? 'Hi, I’m Zoltbot!' : LATE ? 'Sorry I’m late!' : 'Say hi? Have a question?');
    else bubble.textContent = 'Need access? Have a question?';
    dock.appendChild(bubble);
    if (!LATE) setTimeout(showBubble, 1400);
  }
  // ---------- Password pages: his speech bubble with a Request access button in it ----------
  // The question opens the chat as usual; the button opens it straight into the access-request questions for this case study.
  let req = null;
  if (CHAT && !CONTACT) {
    req = document.createElement('div'); req.className = 'zb-req zb-glass';
    req.setAttribute('role', 'group'); req.setAttribute('aria-label', 'Zoltbot');
    const rq = document.createElement('button'); rq.type = 'button'; rq.className = 'zb-req-q'; rq.textContent = 'Need access? Have a question?';
    rq.setAttribute('aria-label', 'Chat with Zoltbot');
    const rb = document.createElement('button'); rb.type = 'button'; rb.className = 'zb-req-btn';
    rb.innerHTML = '<i class="ph ph-key" aria-hidden="true"></i><span>Request access</span>';
    rb.setAttribute('aria-label', 'Request access to ' + CASE + ' (opens a chat with Zoltbot)');
    req.append(rq, rb);
    rq.addEventListener('click', () => { if (chat) chat.open(); });
    rb.addEventListener('click', () => { track('request_access_click'); if (chat) chat.request(); });
    if (bubble) bubble.classList.add('zb-bubble-swap');
    LAYER.appendChild(req);
    // Takes the bubble's place beside him (bottom edges lined up, so it grows up and away from his face) and rides along
    // with him; hidden while the chat is open, while a phone keyboard is up, or once the page unlocks.
    (function placeReq() {
      let shown = false;
      function frame() {
        const hide = bus.chatOpen || bus.unlocked || dock.classList.contains('zb-waiting');
        const b = (bubble || dock).getBoundingClientRect(), d = dock.getBoundingClientRect(), w = req.offsetWidth || 200, h = req.offsetHeight || 90;
        const narrow = innerWidth < 820;   // phones: lined up with the bubble's right edge, clear of his face
        let x = bubble ? (narrow ? b.right - w : b.left) : d.left + d.width * 0.6, y = bubble ? b.bottom - h : d.top + d.height * 0.3 - h;
        x = Math.max(12, Math.min(x, innerWidth - w - 12));
        y = Math.max(12, y);
        req.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
        if (shown === hide) {
          shown = !hide; req.classList.toggle('on', shown);
          req.setAttribute('aria-hidden', shown ? 'false' : 'true');
          req.querySelectorAll('button').forEach(n => { n.tabIndex = shown ? 0 : -1; });
        }
        requestAnimationFrame(frame);
      }
      req.querySelectorAll('button').forEach(n => { n.tabIndex = -1; });
      setTimeout(() => requestAnimationFrame(frame), 1400);   // when his bubble would have appeared
    })();
  }

  // ---------- Shared state between the bot and the chat ----------
  const bus = window.__zbBus = { vx: 0, vy: 0, ax: 0, ay: 0, mdx: 0, mdy: 0, busy: false, scanning: false, unlocked: false, checkUntil: 0, hopReq: false, mood: 'idle', moodUntil: 0, talkUntil: 0, chatOpen: false, poke: -1, shakeReq: false, thinking: false, chatKey: -9, chatInput: null, chatLog: null, egg: null, fastUntil: 0, pixelUntil: 0 };
  // Page hooks (the 404 page): window.__zbHooks set before this script runs can supply anchor(s, chatUp) -> [x, y] or null,
  // face(g, W, H, c, t) -> true when it drew the visor, faceCol [r, g, b], greet(say, setChips) and onSend(text, say, setChips) -> true when handled.
  if (window.__zbHooks) Object.assign(bus, window.__zbHooks);
  // ---------- Late arrival: stay at the footer ZB_BOT_LATE ms and he flies up out of the clouds ----------
  if (LATE) {
    dock.classList.add('zb-late');
    bus.arrived = false;
    // Hero fly-in: hidden until the splash is gone, then he comes in from far off in the sky
    function startFly() {
      dock.classList.remove('zb-hero-wait');
      if (reduce) { bus.flyDone = true; if (bus.onFlyDone) bus.onFlyDone(); return; }
      bus.flyDone = false; bus.flyT0 = performance.now();
    }
    if (HERO) {
      bus.onFlyDone = () => { bus.mood = 'happy'; bus.moodUntil = performance.now() / 1000 + 2; bus.hopReq = true; if (bubble) setTimeout(() => { if (!bus.chatOpen && !bus.arrived) showBubble(); }, 500); };
      dock.classList.add('zb-hero-wait');
      const splashGone = () => !document.getElementById('zb-splash') && !document.documentElement.classList.contains('zb-splash-pending');
      const t0 = performance.now(), poll = () => { if (splashGone() || performance.now() - t0 > 9000) setTimeout(startFly, 250); else setTimeout(poll, 120); };
      poll();
    }
    if (!HERO) { dock.classList.add('zb-waiting'); dock.setAttribute('aria-hidden', 'true'); dock.tabIndex = -1; }
    const foot = document.querySelector('footer, .page_footer') || host;
    let timer = 0;
    const arrive = () => {
      if (bus.arrived) return;
      bus.arrived = true; dock.classList.remove('zb-waiting'); dock.removeAttribute('aria-hidden'); if (CHAT) dock.tabIndex = 0;
      if (HERO) setBubble('Caught up with you!');   // he follows you down from the hero
      else {
        const puff = document.createElement('div'); puff.className = 'zb-puff';
        puff.style.left = (innerWidth * 0.62) + 'px'; puff.style.top = (innerHeight - 30) + 'px';
        document.body.appendChild(puff); requestAnimationFrame(() => puff.classList.add('go')); setTimeout(() => puff.remove(), 1600);
      }
      bus.mood = 'happy'; bus.moodUntil = performance.now() / 1000 + 2; bus.hopReq = true;
      if (bubble) setTimeout(() => { if (!bus.chatOpen) showBubble(); }, 900);
    };
    const wait = () => { const v = window.ZB_BOT_LATE; return v != null && isFinite(v) ? +v : 6000; };
    const io = new IntersectionObserver(es => {
      const on = es[0].isIntersecting;
      clearTimeout(timer);
      if (on && !bus.arrived) timer = setTimeout(arrive, wait());
    }, { threshold: 0.25 });
    io.observe(foot);
    // replay (tuning panel): back into the clouds, and the wait starts again if the footer is on screen
    window.zbBotReplay = () => {
      if (HERO) { bus.arrived = false; if (bubble) { bubble.classList.remove('on'); setBubble('Hi, I’m Zoltbot!'); } if (chat && bus.chatOpen && chat.close) chat.close(); startFly(); clearTimeout(timer); io.unobserve(foot); io.observe(foot); return; }
      bus.arrived = false; bus.teleport = true; dock.classList.add('zb-waiting'); dock.tabIndex = -1; if (bubble) bubble.classList.remove('on');
      if (chat && bus.chatOpen && chat.close) chat.close();
      clearTimeout(timer); io.unobserve(foot); io.observe(foot);
    };
  }

  // Wrong password: the text field shakes and gets a red ring; Zoltbot looks at it, shakes his head and goes sad.
  function wrongPassword() {
    if (input) { input.classList.add('zb-wrong'); input.classList.remove('zb-shake'); void input.offsetWidth; input.classList.add('zb-shake'); }
    bus.mood = 'sad'; bus.moodUntil = performance.now() / 1000 + 2.6; bus.shakeReq = true;
    // After the head shake, Zoltbot pops the chat open to offer help (once per visit; focus stays on the password field).
    if (chat && !bus.chatOpen && !bus.offeredHelp) { bus.offeredHelp = true; setTimeout(() => { if (!bus.chatOpen && !bus.unlocked) chat.open('wrong'); }, 1300); }
  }
  window.zbPasswordWrong = wrongPassword;
  // Correct password: check it in the background (same request Webflow makes), celebrate, then push forward into the page.
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const submitBtn = form && form.querySelector('[type="submit"]');
  const btnLabel = submitBtn ? (submitBtn.value || submitBtn.textContent) : '';
  const setBtn = (txt) => { if (!submitBtn) return; if ('value' in submitBtn && submitBtn.tagName === 'INPUT') submitBtn.value = txt; else submitBtn.textContent = txt; };
  // Submitting: Webflow does the login itself (its own handler or a normal form post) — we never intercept it,
  // because re-sending the password ourselves broke Webflow's redirect. We only react to the outcome:
  //   wrong password -> Webflow shows .w-form-fail (same page) or reloads this page with it showing -> head shake
  //   right password -> Webflow navigates to the protected page -> the "unlock" flight plays on arrival.
  const UNLOCK = 'zbUnlock';
  const setFlag = (v) => { try { v ? sessionStorage.setItem(UNLOCK, '1') : sessionStorage.removeItem(UNLOCK); } catch (err) {} };
  setFlag(false);   // we are on the password page, so any earlier attempt did not get in
  const failShowing = () => !!(failEl && getComputedStyle(failEl).display !== 'none');
  let watching = false;
  function watchOutcome() {
    if (watching || !failEl) return; watching = true;
    const t0 = performance.now(), was = failShowing();
    const check = () => {
      if (!watching) return;
      const now = failShowing();
      // a fresh failure: the message appears, or it was already up and Webflow re-shows it after the request
      if ((now && !was) || (now && performance.now() - t0 > 1500)) { watching = false; onWrong(); return; }
      if (performance.now() - t0 > 12000) { watching = false; resetBtn(); return; }   // nothing happened: give the button back
      requestAnimationFrame(check);
    };
    if (was) failEl.style.display = 'none';   // hide the old message so a new one is visible as new
    requestAnimationFrame(check);
  }
  function resetBtn() { bus.scanning = false; bus.busy = false; setBtn(btnLabel); }
  function onWrong() {
    setFlag(false); resetBtn();
    if (failEl) failEl.style.display = 'block';
    wrongPassword(); if (input) { input.value = ''; input.focus(); }
  }
  if (form) form.addEventListener('submit', async (e) => {
    if (DEMO) {   // preview only: simulate both outcomes without a real login
      e.preventDefault(); if (bus.busy) return;
      bus.busy = true; bus.scanning = true; setBtn('Checking…');
      await wait(950); bus.scanning = false;
      if (input && input.value.trim().toLowerCase() === 'zolton') {
        if (failEl) failEl.style.display = 'none';
        if (input) { input.classList.remove('zb-wrong'); input.classList.add('zb-right'); }
        setBtn('Unlocked');
        bus.unlocked = true; bus.checkUntil = performance.now() / 1000 + 0.75; bus.mood = 'unlocked'; bus.moodUntil = performance.now() / 1000 + 4; bus.hopReq = true;
        await wait(1250); window.dispatchEvent(new CustomEvent('zb:unlocked'));
      } else onWrong();
      return;
    }
    // Live: let Webflow handle it. Show the scanner while it checks.
    bus.busy = true; bus.scanning = true; setBtn('Checking…');
    setFlag(true);        // if this navigates to the protected page, it arrives with the unlock flight
    watchOutcome();
  });
  // Leaving for the protected page: a quick celebration frame on the way out.
  addEventListener('pagehide', () => { if (bus.busy) { bus.scanning = false; bus.unlocked = true; bus.mood = 'unlocked'; } });
  if (input) input.addEventListener('input', () => input.classList.remove('zb-wrong'));
  if (failed) setTimeout(wrongPassword, 500);

  // ---------- Phone keyboard ----------
  // iOS keeps the layout viewport the same size when the keyboard opens and only shrinks the visual viewport,
  // so fixed things and centred content end up behind the keyboard. While the password field has focus,
  // slide the card so its bottom sits just above the keyboard (Zoltbot follows the card above it).
  (function keyboard() {
    const vv = window.visualViewport;
    if (!vv || !input) return;
    let shift = 0, raf = 0;
    function layout() {
      raf = 0;
      // iOS reports innerHeight as the visible height, so the keyboard can't be detected by size alone:
      // on a touch device, a focused password field means the keyboard is up.
      const open = document.activeElement === input && (touch || (innerHeight - vv.height) > 120);
      document.documentElement.classList.toggle('zb-kb', open);
      let want = 0;
      if (open) {
        // measure without our own shift (read the live, possibly mid-transition, translate from the computed style)
        const tf = getComputedStyle(card).transform, cur = tf && tf !== 'none' ? new DOMMatrixReadOnly(tf).m42 : 0;
        const r = card.getBoundingClientRect(), baseTop = r.top - cur, baseBottom = r.bottom - cur;
        const visTop = vv.offsetTop, visBottom = vv.offsetTop + vv.height;
        // card bottom just above the keyboard; the field and Submit live at the bottom of the card, so they always show
        want = (visBottom - 12) - baseBottom;
        if (baseTop + want > visTop + 200) want = (visTop + 200) - baseTop;   // short card on a tall screen: don't drop it lower than needed
      }
      if (Math.abs(want - shift) > 0.5) { shift = want; card.style.transform = shift ? 'translate3d(0,' + shift.toFixed(1) + 'px,0)' : ''; }
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(layout); };
    vv.addEventListener('resize', kick); vv.addEventListener('scroll', kick); addEventListener('scroll', kick, { passive: true });
    input.addEventListener('focus', () => { kick(); setTimeout(kick, 300); setTimeout(kick, 650); });
    input.addEventListener('blur', () => setTimeout(kick, 50));
  })();

  // ---------- Chat UI ----------
  // ---------- Easter eggs: type a trigger in the chat ----------
  // Each egg: re (matched against the trimmed, lower-case message), dur (s the face/motion run), col (LED colour while it runs),
  // face(g, W, H, c, t, u) draws his visor (512x320 canvas, u = seconds since it started), move(bot, head, u, m) adds head
  // motion on top of his idle, run(x) does the chat side: x.say, x.later(ms, fn), x.chips, x.link, x.embed, x.undo.
  // No hands: every reaction is his face, his head and the chat. "rickroll" is handled separately (above, in send).
  const FONT = "'Schibsted Grotesk', system-ui, sans-serif", MONO = "'JetBrains Mono', ui-monospace, monospace";
  const txt = (g, s, size, y, font, x) => { g.font = '900 ' + size + 'px ' + (font || FONT); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x == null ? 256 : x, y); };
  const clamp01 = v => Math.max(0, Math.min(1, v)), easeIO = v => v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2;
  const MAIL = () => window.ZB_MAILTO || 'hello@zoltonbaize.com';
  const SECRETS = window.ZB_SECRETS || [
    'The gold cube in the Gold case study isn’t a video. It’s a real Blender model, exported frame by frame and spun live in your browser.',
    'My face is a 512 × 320 drawing, pushed through a dot-matrix mask every frame. That’s why I look like an LED sign.',
    'The clouds on the About page aren’t pictures. They’re raymarched live, and every cloud has its own random shape.',
    'The case studies are behind passwords on purpose: Zolton likes to walk people through them himself.'];
  const CASES_LIST = [['Bringing Gold to Wells Fargo', '/gold'], ['A Teaching Machine (ATM)', '/atm'], ['Drawing One Cohesive System (Icons)', '/iconography']];
  let redPill = 0;
  function pageBounce() {
    if (reduce) return;
    const els = Array.from(document.querySelectorAll('h1, h2, h3, p, img, a.btn, .btn, button, .work_card, .nf_btn')).filter(n => !n.closest('.zb-chat, .zb-pw-dock')).slice(0, 160);
    els.forEach((n, i) => { try { n.animate([{ transform: 'none' }, { transform: 'translateY(-18px) scale(1.04)' }, { transform: 'none' }, { transform: 'translateY(-7px)' }, { transform: 'none' }], { duration: 900, delay: (i % 12) * 40, easing: 'cubic-bezier(.3,.7,.4,1)' }); } catch (e) {} });
  }
  function pageSpin() { if (!reduce) try { document.body.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 1200, easing: 'cubic-bezier(.65,0,.35,1)' }); } catch (e) {} }
  function burst(n, colors) {
    if (reduce) return;
    const r = dock.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'), a = Math.random() * 6.283, d = 80 + Math.random() * 180, c = colors[i % colors.length];
      p.className = 'zb-bit'; p.style.cssText = 'left:' + x + 'px;top:' + y + 'px;background:' + c + ';--dx:' + (Math.cos(a) * d | 0) + 'px;--dy:' + ((Math.sin(a) * d - 60) | 0) + 'px;--r:' + ((Math.random() * 720 - 360) | 0) + 'deg';
      document.body.appendChild(p); setTimeout(() => p.remove(), 1500);
    }
  }
  function embers(sec) {
    if (reduce) return;
    const end = performance.now() + sec * 1000;
    (function one() {
      if (performance.now() > end) return;
      const r = dock.getBoundingClientRect(), p = document.createElement('i');
      p.className = 'zb-ember'; p.style.left = (r.left + r.width * (0.3 + Math.random() * 0.4)) + 'px'; p.style.top = (r.top + r.height * 0.35) + 'px';
      p.style.setProperty('--dx', ((Math.random() - 0.5) * 60 | 0) + 'px');
      document.body.appendChild(p); setTimeout(() => p.remove(), 1600); setTimeout(one, 90 + Math.random() * 120);
    })();
  }
  function flyAvatar() {   // "beam me up": the jet-pack avatar crosses the screen (window.ZB_AVATAR_IMG: a transparent PNG of him)
    if (reduce) return false;
    const src = window.ZB_AVATAR_IMG; if (!src) return false;
    const im = document.createElement('img'); im.src = src; im.alt = ''; im.className = 'zb-flyby';
    document.body.appendChild(im); setTimeout(() => im.remove(), 3400); return true;
  }
  const pong = (g, u) => {
    const bx = 256 + 170 * Math.sin(u * 3.1), by = 160 + 95 * Math.sin(u * 4.7);
    g.fillRect(70, by - 34 + Math.sin(u * 2) * 10, 16, 68); g.fillRect(426, 160 + 95 * Math.sin(u * 4.7 - 0.3) - 34, 16, 68);
    for (let y = 40; y < 290; y += 28) g.fillRect(253, y, 6, 14);
    g.fillRect(bx - 11, by - 11, 22, 22);
  };
  // ---- Egg hunt: which eggs count, hints for the ones not found yet, and what's been found in this browser ----
  const HUNT = ['hired', 'hire', 'tps', 'pcload', 'mondays', 'hello', 'dark', 'coffee', 'robot', 'bsod', 'clippy', 'konami',
    'apple', 'google', 'tesla', 'netflix', 'anthropic', 'oura', 'openart'];   // find all of these and the red stapler unlocks
  const HINTS = {
    hired: 'Tell me I got the job.', hire: 'Got root? Ask for Zolton the Linux way.', tps: 'Did you get the memo about the cover sheets?',
    pcload: 'The office printer is showing a cryptic error. Read it to me.', mondays: 'Sounds like somebody’s got a case of… what day?',
    hello: 'Every programmer’s first two words.', dark: 'Flip the lights.', coffee: 'I run on electricity. And one other thing.',
    robot: 'Ask me what I really am.', bsod: 'Crash me. The bluer, the better.', clippy: 'An old office assistant made of bent wire.',
    konami: '↑ ↑ ↓ ↓ ← → ← → … you know the rest.', apple: 'Think different. Think fruit.', google: 'Where would you go to look me up?',
    tesla: 'An electric car with a ludicrous setting.', netflix: 'Name a streaming service. Ta-dum.', anthropic: 'Say the name of the company behind my brain.',
    oura: 'A ring that knows how well you slept.', openart: 'An AI art studio. It might get me painting.',
    stapler: 'The last one: think Office Space, think red, think office supplies.' };
  const found = new Set(); let guessUntil = 0;
  const says = { phase: '', game: '', i: -1, score: 0, t0: 0, rounds: [] };   // state for Zoltbot's arcade games
  let eggText = '';   // the words that set off the last Easter egg
  try { JSON.parse(localStorage.getItem('zbEggsFound') || '[]').forEach(id => found.add(id)); } catch (e) {}
  const saveFound = () => { try { localStorage.setItem('zbEggsFound', JSON.stringify(Array.from(found))); } catch (e) {} };
  function confettiRain(n, colors) {   // confetti dropping from the top of the screen
    if (reduce) return; colors = colors || ['#5ff4ff', '#ff5cd6', '#ffe254', '#60ff96', '#ff9640', '#b080ff'];
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'); p.className = 'zb-drop';
      p.style.cssText = 'left:' + (Math.random() * 100).toFixed(1) + 'vw;background:' + colors[i % colors.length] + ';--dx:' + ((Math.random() - 0.5) * 160 | 0) + 'px;--r:' + ((Math.random() * 900 - 450) | 0) + 'deg;animation-delay:' + (Math.random() * 700 | 0) + 'ms;animation-duration:' + (1800 + Math.random() * 1400 | 0) + 'ms';
      document.body.appendChild(p); setTimeout(() => p.remove(), 4000);
    }
  }
  function ludicrous(sec) {   // everything on the page runs fast for a moment
    bus.ludicrousUntil = performance.now() / 1000 + sec;
    if (reduce) return;
    const anims = document.getAnimations ? document.getAnimations() : []; anims.forEach(a => { try { a.playbackRate = 4; } catch (e) {} });
    document.documentElement.classList.add('zb-ludicrous');
    setTimeout(() => { anims.forEach(a => { try { a.playbackRate = 1; } catch (e) {} }); document.documentElement.classList.remove('zb-ludicrous'); }, sec * 1000);
  }
  function blueScreen(ms) {   // a fake full-screen blue screen; any click or key ends it early
    const o = document.createElement('div'); o.className = 'zb-bsod'; o.setAttribute('role', 'alert');
    o.innerHTML = '<div class="zb-bsod-in"><div class="zb-bsod-face">:(</div><p>Zoltbot encountered a designer too good to ignore.</p><p class="zb-bsod-s">We’re just collecting his portfolio, and then we’ll restart for you.</p><p class="zb-bsod-p"><span>0</span>% complete</p><p class="zb-bsod-s">Stop code: DESIGNER_TOO_GOOD_TO_IGNORE</p></div>';
    document.body.appendChild(o); const pct = o.querySelector('.zb-bsod-p span'), t0 = performance.now();
    const tick = setInterval(() => { pct.textContent = Math.min(100, Math.round((performance.now() - t0) / (ms - 300) * 100)); }, 120);
    const end = () => { clearInterval(tick); o.remove(); removeEventListener('keydown', end, true); };
    o.addEventListener('click', end); addEventListener('keydown', end, true); setTimeout(end, ms);
  }
  function flickerTheme() {   // light/dark flips a few times, then settles back where it was
    const T = window.zbTheme, de = document.documentElement, was = T ? T.isDark() : de.classList.contains('zb-night');
    const set = v => { if (T) T.set(v); else de.classList.toggle('zb-night', v); };
    [0, 260, 420, 760, 880, 1260, 1360].forEach((ms, i) => setTimeout(() => set(i % 2 ? was : !was), ms));
    setTimeout(() => set(was), 1900);
  }
  // "OpenArt": his own portrait, one brushstroke at a time ([colour, width, points])
  const PORTRAIT = [
    ['#7fd8ff', 16, [[256, 40], [342, 62], [386, 140], [372, 226], [300, 280], [212, 280], [140, 226], [126, 140], [170, 62], [256, 40]]],
    ['#7fd8ff', 10, [[256, 40], [256, 14]]], ['#ffe254', 18, [[256, 10], [258, 12]]],
    ['#9fb6ff', 22, [[160, 116], [352, 116], [360, 202], [152, 202], [160, 116]]],
    ['#5ff4ff', 20, [[204, 150], [222, 150]]], ['#5ff4ff', 20, [[290, 150], [308, 150]]],
    ['#ff5cd6', 12, [[214, 240], [236, 254], [276, 254], [298, 240]]],
    ['#ffffff', 6, [[420, 268], [436, 256], [444, 272], [460, 258], [470, 270]]] ];
  function brush(g, color, w, pts, p) {   // a bristly stroke drawn up to fraction p of its length
    const seg = []; let L = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
    const stop = L * p; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
    [[0, 0, 1], [-w * 0.3, -w * 0.25, 0.55], [w * 0.3, w * 0.2, 0.55]].forEach(([ox, oy, a]) => {
      g.globalAlpha = a; g.lineWidth = w * (a < 1 ? 0.45 : 1); g.beginPath(); g.moveTo(pts[0][0] + ox, pts[0][1] + oy); let acc = 0;
      for (let i = 1; i < pts.length; i++) { const d = seg[i - 1]; if (acc + d >= stop) { const f = (stop - acc) / (d || 1); g.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f + ox, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f + oy); break; } g.lineTo(pts[i][0] + ox, pts[i][1] + oy); acc += d; }
      g.stroke(); });
    g.globalAlpha = 1;
  }
  const EGGS = [
    { id: 'hire', re: /^sudo\s+hire\s+zolton$/, dur: 3.4, col: [80, 255, 120],
      face: (g, W, H, c, t, u) => { txt(g, 'ACCESS', 70, 116, MONO); if (u > 0.5) txt(g, 'GRANTED', 70, 206, MONO); if (Math.sin(t * 10) > 0) g.fillRect(420, 236, 30, 8); },
      move: (b, h, u) => { h.rotation.x += Math.sin(clamp01(u / 1.2) * Math.PI * 2) * 0.22; },
      run: x => { x.say('ACCESS GRANTED. Here’s how to reach Zolton:'); x.link('Email Zolton', 'mailto:' + MAIL()); x.say('Senior product designer, Bay Area.'); x.chips(['Send Zolton a message', 'Tell Zolton about the role']); } },
    // ---- Egg hunt (2026-12): the eggs below count toward "Easter eggs" (the hint command); the red stapler unlocks once all are found.
    { id: 'hints', re: /^(easter\s*eggs?|eggs?|hint|hints|give\s+me\s+a\s+hint|egg\s+hunt)$/, dur: 2.4, col: [255, 226, 84],
      face: (g, W, H, c, t, u) => { const y = 168 + Math.abs(Math.sin(u * 5)) * -26; g.save(); g.translate(256, y); g.rotate(Math.sin(u * 7) * 0.18); g.beginPath(); g.ellipse(0, 0, 70, 92, 0, 0, 6.283); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 12; g.beginPath(); g.moveTo(-70, -4); for (let k = 0; k <= 7; k++) g.lineTo(-70 + k * 20, k % 2 ? 14 : -10); g.stroke(); g.restore(); },
      run: x => {
        const left = HUNT.filter(id => !found.has(id)), n = HUNT.length - left.length + (found.has('stapler') ? 1 : 0);
        x.say('Egg hunt: you’ve found ' + n + ' of ' + (HUNT.length + 1) + '.');
        if (!left.length && found.has('stapler')) { x.later(700, () => x.say('You found them all. Absolute legend. 🏆')); return; }
        const id = left.length ? left[Math.floor(Math.random() * left.length)] : 'stapler';
        x.later(700, () => { x.say('Hint: ' + HINTS[id]); guessUntil = performance.now() + 120000; }); } },
    { id: 'hired', re: /^(you'?re|you\s+are|ur)\s+hired$/, dur: 4.6, col: [80, 255, 140],
      face: (g, W, H, c, t, u) => {
        if (u < 1.6 || (u < 3.8 && Math.sin(u * 14) < -0.2)) {   // big grin: happy ^ ^ eyes and a wide smile
          g.lineWidth = 22; [-1, 1].forEach(s => { g.beginPath(); g.arc(256 + s * 112, 168, 46, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); });
          g.beginPath(); g.moveTo(160, 220); g.quadraticCurveTo(256, 312, 352, 220); g.closePath(); g.fill(); return; }
        txt(g, 'OFFER', 84, 112, MONO); txt(g, 'ACCEPTED', 76, 210, MONO); },
      move: (b, h, u) => { b.position.y += Math.abs(Math.sin(u * 7)) * 0.08 * Math.max(0, 1 - u / 4.6); },
      run: x => { x.later(1500, () => { confettiRain(90); bus.hopReq = true; }); x.later(1600, () => x.say('OFFER ACCEPTED! 🎉 I’ll tell Zolton to clear his calendar.')); x.later(2600, () => x.chips(['Send Zolton a message', 'Tell Zolton about the role'])); } },
    { id: 'tps', re: /\btps\s+reports?\b/, dur: 4,
      face: (g, W, H, c, t, u) => {   // a report, then a fresh cover sheet slides down over it
        g.lineWidth = 10; g.strokeRect(156, 40, 200, 250); for (let k = 0; k < 6; k++) g.fillRect(186, 150 + k * 22, 140 - (k % 3) * 30, 8);
        const s = easeIO(clamp01((u - 0.8) / 0.8)), y = -220 + 260 * s; g.fillRect(156, y, 200, 110); g.globalCompositeOperation = 'destination-out'; txt(g, 'TPS', 64, y + 56, MONO); g.globalCompositeOperation = 'source-over'; },
      run: x => { x.say('Did you get the memo? Every TPS report gets the new cover sheet now.'); x.later(1600, () => x.say('I’ll go ahead and send you another copy of that memo.')); } },
    { id: 'pcload', re: /^pc\s*load\s*letter$/, dur: 4.2, col: [255, 196, 80],
      face: (g, W, H, c, t, u) => {   // a printer with a blinking error, and a very confused robot
        g.lineWidth = 10; g.strokeRect(116, 120, 280, 120); g.fillRect(166, 70, 180, 54); g.fillRect(146, 236, 220, 16);
        if (Math.sin(t * 9) > -0.3) { g.font = '700 30px ' + MONO; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PC LOAD LETTER', 256, 180); }
        if (u > 1.2) { const k = clamp01((u - 1.2) / 0.4); g.globalAlpha = k; txt(g, '?', 120, 70, FONT, 440); txt(g, '?', 80, 92, FONT, 72); g.globalAlpha = 1; } },
      move: (b, h, u) => { h.rotation.z += 0.22 * clamp01((u - 1.2) / 0.5); },
      run: x => x.later(1300, () => x.say('PC LOAD LETTER?! I’m literally a computer and even I don’t know what that means.')) },
    { id: 'mondays', re: /case\s+of\s+(the\s+)?mondays?|^(the\s+)?mondays?$/, dur: 4, col: [150, 175, 255],
      face: (g, W, H, c, t, u) => {   // heavy eyelids, flat mouth
        [-1, 1].forEach(s => { const ex = 256 + s * 112; g.beginPath(); g.arc(ex, 150, 58, 0.15, Math.PI - 0.15); g.fill(); g.lineWidth = 14; g.beginPath(); g.moveTo(ex - 64, 150); g.lineTo(ex + 64, 150); g.stroke(); });
        g.lineWidth = 14; g.beginPath(); g.moveTo(206, 262); g.lineTo(306, 256); g.stroke(); },
      move: (b, h, u) => { h.rotation.x += 0.16 * clamp01(u / 1.2); b.position.y -= 0.05 * clamp01(u / 1.2); },
      run: x => { x.say('Uh-oh. Somebody’s got a case of the Mondays.'); x.later(1500, () => { x.say('Want a coffee? I hear it helps.'); x.chips(['coffee']); }); } },
    { id: 'robot', re: /^are\s+you\s+(a\s+|an\s+)?(robot|bot|ai|machine|android)$|^(a\s+)?robot$/, dur: 4.4,
      face: (g, W, H, c, t, u) => {
        if (u < 1.1) {   // glitch: torn slices of his eyes, colour-split noise
          for (let k = 0; k < 14; k++) { const y = 40 + Math.random() * 240, off = (Math.random() - 0.5) * 120; g.fillStyle = k % 3 === 0 ? '#ff4adf' : k % 3 === 1 ? '#3ef0ff' : c; g.fillRect(70 + off, y, 372, 6 + Math.random() * 18); }
          return; }
        const v = u - 1.1, dart = Math.sin(v * 9) * 16;   // tiny nervous eyes, a smile that takes its time
        [-1, 1].forEach(s => { g.beginPath(); g.arc(256 + s * 112 + dart, 140, 24, 0, 6.283); g.fill(); });
        const p = easeIO(clamp01(v / 2)); g.lineWidth = 14; g.beginPath(); g.moveTo(196, 238);
        for (let k = 0; k <= 20 * p; k++) { const xx = 196 + k * 6, yy = 238 + Math.sin(k / 20 * Math.PI) * 26 + Math.sin(k * 2.3 + t * 30) * 2.5; g.lineTo(xx, yy); } g.stroke();
        if (v > 1.2) { const dy = ((v - 1.2) * 70) % 90; g.beginPath(); g.moveTo(436, 60 + dy); g.quadraticCurveTo(452, 92 + dy, 436, 100 + dy); g.quadraticCurveTo(420, 92 + dy, 436, 60 + dy); g.fill(); } },
      move: (b, h, u) => { if (u < 1.1) { h.rotation.y += (Math.random() - 0.5) * 0.3; h.rotation.z += (Math.random() - 0.5) * 0.16; } },
      run: x => x.later(1700, () => x.say('Me? A robot? Ha. No. Beep. I mean… no.')) },
    { id: 'clippy', re: /^(clippy|clippit|clip\s*it|(a\s+)?paper\s*clip)$/, dur: 5,
      face: (g, W, H, c, t, u) => {   // a plain paperclip pops up from the bottom of the visor and wobbles
        const y = 330 - 210 * easeIO(clamp01(u / 0.7)) + Math.sin(u * 6) * 6; g.save(); g.translate(256, y); g.rotate(-0.18 + Math.sin(u * 3) * 0.05); g.lineWidth = 16; g.beginPath();
        g.moveTo(20, 150); g.lineTo(20, -40); g.arc(-6, -40, 26, 0, Math.PI, true); g.lineTo(-32, 120); g.arc(-4, 120, 28, Math.PI, 0, true); g.lineTo(24, -10); g.arc(4, -10, 20, 0, Math.PI, true); g.lineTo(-16, 100); g.stroke(); g.restore(); },
      run: x => x.later(600, () => x.card('zb-tip', '<strong>It looks like you’re hiring a designer.</strong><br>Want help?', [['Yes, please', 'mailto:' + MAIL() + '?subject=' + encodeURIComponent('Hiring a designer')], ['Show me his work', '/']])) },
    // Company eggs: playful homages drawn in his own LED style (no real logos).
    { id: 'apple', re: /^(apple|mac|macintosh|think\s+different)$/, dur: 5.4,
      face: (g, W, H, c, t, u) => {
        if (u < 2.2) {   // a round fruit with a leaf, striped like a rainbow
          const S = ['#61bb46', '#fdb827', '#f5821f', '#e03a3e', '#963d97', '#009ddc'];
          g.save(); g.beginPath(); g.arc(226, 178, 84, 0, 6.283); g.arc(286, 178, 84, 0, 6.283); g.clip();
          S.forEach((col, i) => { g.fillStyle = col; g.fillRect(130, 92 + i * 30, 252, 31); }); g.restore();
          g.fillStyle = '#61bb46'; g.beginPath(); g.ellipse(292, 70, 30, 14, -0.6, 0, 6.283); g.fill(); g.fillStyle = '#c98a4b'; g.fillRect(250, 66, 10, 34); return; }
        g.fillStyle = '#ffffff'; const p = clamp01((u - 2.2) / 2.2); g.save(); g.beginPath(); g.rect(40, 0, 432 * p, 320); g.clip();
        g.font = 'italic 400 132px "Snell Roundhand", "Brush Script MT", "Segoe Script", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('hello', 256, 160); g.restore(); },
      run: x => x.later(2400, () => x.say('hello. 🍎 Zolton’s first computer was a Mac too, probably.')) },
    { id: 'google', re: /^(google|google\s+zolton(\s+baize)?|search)$/, dur: 4,
      face: (g, W, H, c, t, u) => {
        const L = 'Zoogle', C = ['#4285f4', '#ea4335', '#fbbc05', '#4285f4', '#34a853', '#ea4335']; g.font = '900 78px ' + FONT; g.textBaseline = 'middle'; g.textAlign = 'left';
        let xx = 256 - g.measureText(L).width / 2; for (let i = 0; i < L.length; i++) { g.fillStyle = C[i]; g.fillText(L[i], xx, 110); xx += g.measureText(L[i]).width; }
        g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(80, 186, 352, 56); const q = 'Zolton Baize'.slice(0, Math.floor(clamp01((u - 0.8) / 1.6) * 12));
        g.fillStyle = '#ffffff'; g.font = '700 30px ' + MONO; g.fillText(q + (Math.sin(t * 8) > 0 ? '|' : ''), 100, 215); },
      run: x => x.later(2500, () => x.card('zb-zoogle', '<div class="zb-zg-logo"><b>Z</b><b>o</b><b>o</b><b>g</b><b>l</b><b>e</b></div><div class="zb-zg-box">Zolton Baize</div>',
        [['Zoogle Search', 'https://www.google.com/search?q=' + encodeURIComponent('Zolton Baize product designer')], ['I’m Feeling Lucky', '/#contact']])) },
    { id: 'tesla', re: /^(tesla|ludicrous(\s+mode)?|plaid(\s+mode)?)$/, dur: 4.6, col: [255, 70, 70],
      face: (g, W, H, c, t, u) => {
        if (u < 1.6) { g.fillRect(150, 70, 212, 30); g.fillRect(238, 100, 36, 170); g.lineWidth = 10; g.beginPath(); g.moveTo(130, 60); g.quadraticCurveTo(256, 20, 382, 60); g.stroke(); return; }   // a sleek LED "T"
        for (let k = 0; k < 16; k++) { const y = 40 + (k * 53) % 240, x0 = 470 - ((u * 1400 + k * 137) % 560); g.fillRect(x0, y, 90 + (k % 4) * 30, 6); }   // speed lines
        txt(g, 'LUDICROUS', 62, 160, MONO); },
      move: (b, h, u) => { if (u > 1.6) { b.position.y += Math.sin(u * 40) * 0.02; h.rotation.z += Math.sin(u * 33) * 0.04; } },
      run: x => x.later(1600, () => { ludicrous(3.2); bus.fastUntil = performance.now() / 1000 + 60; x.say('Ludicrous mode engaged. Zero to portfolio in 1.9 seconds. ⚡'); }) },
    { id: 'netflix', re: /^(netflix|ta[\s-]*dum|tudum)$/, dur: 4.2, col: [229, 9, 20],
      face: (g, W, H, c, t, u) => {   // a ribbon "Z" that zooms in, then the title card
        if (u < 2.2) { const k = 0.25 + 0.75 * easeIO(clamp01(u / 1.2)), glow = u > 1.4 ? 1 - (u - 1.4) / 0.8 : 1; g.save(); g.translate(256, 160); g.scale(k, k); g.globalAlpha = Math.max(0, glow);
          g.fillRect(-80, -110, 160, 40); g.fillRect(-80, 70, 160, 40); g.beginPath(); g.moveTo(40, -70); g.lineTo(80, -70); g.lineTo(-40, 70); g.lineTo(-80, 70); g.closePath(); g.fill(); g.restore(); return; }
        g.font = '700 30px ' + MONO; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NOW STREAMING', 256, 100); txt(g, 'ZOLTON', 76, 172); txt(g, 'PORTFOLIO', 50, 236); },
      run: x => x.later(2300, () => x.card('zb-flix', '<div class="zb-fx-k">Now streaming</div><div class="zb-fx-t">Zolton’s portfolio</div><div class="zb-fx-m">Limited series · Product design · 98% match</div>', [['▶ Play', '/']])) },
    { id: 'anthropic', re: /^(anthropic|claude)$/, dur: 5.2, col: [232, 132, 92],
      face: (g, W, H, c, t, u) => {   // a warm, glowing spark that grows out of his face
        const k = easeIO(clamp01(u / 1.2)), pulse = 1 + 0.06 * Math.sin(t * 4); g.save(); g.translate(256, 160); g.rotate(t * 0.25); g.lineCap = 'round';
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, len = (i % 2 ? 92 : 120) * k * pulse; g.lineWidth = i % 2 ? 18 : 24; g.beginPath(); g.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); g.lineTo(Math.cos(a) * len, Math.sin(a) * len); g.stroke(); }
        g.beginPath(); g.arc(0, 0, 26 * k, 0, 6.283); g.fill(); g.restore(); },
      move: (b, h, u) => { h.rotation.x += Math.sin(clamp01(u / 1.5) * Math.PI) * 0.1; },
      run: x => x.later(1300, () => x.say('Hello, Claude. Zolton built me with your help.')) },
    { id: 'oura', re: /^(oura|oura\s+ring|readiness)$/, dur: 4.6, col: [220, 235, 255],
      face: (g, W, H, c, t, u) => {   // a ring draws itself around his face, then the score
        const p = easeIO(clamp01(u / 1.5)); g.lineWidth = 14; g.beginPath(); g.ellipse(256, 160, 220, 138, 0, -Math.PI / 2, -Math.PI / 2 + p * 6.283); g.stroke();
        if (u > 1.4) { const a = clamp01((u - 1.4) / 0.5); g.globalAlpha = a; g.font = '700 24px ' + MONO; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('READINESS', 256, 92);
          txt(g, String(Math.round(100 * clamp01((u - 1.4) / 1.2))), 120, 182); g.globalAlpha = 1; } },
      run: x => x.later(2700, () => { x.say('Readiness: 100. Zolton is ready to start.'); x.chips(['Tell Zolton about the role']); }) },
    { id: 'openart', re: /^(open\s*art|paint|paint\s+(me|yourself)|self[\s-]*portrait)$/, dur: 6.4,
      face: (g, W, H, c, t, u) => { const n = PORTRAIT.length, per = 5 / n; PORTRAIT.forEach((s, i) => { const p = clamp01((u - i * per) / per); if (p > 0) brush(g, s[0], s[1], s[2], p); }); },
      move: (b, h, u) => { if (u < 5) h.rotation.z += Math.sin(u * 3) * 0.05; },
      run: x => { x.say('Hold still… actually, I’ll paint me.'); x.later(5300, () => x.say('Done. “Self-Portrait with LEDs,” 2026. 🎨')); } },
    { id: 'stapler', re: /^(the\s+|my\s+|a\s+)?red\s+stapler$/, dur: 4.6, col: [255, 60, 60],
      when: () => HUNT.every(id => found.has(id)),
      face: (g, W, H, c, t, u) => {   // a red stapler, chomping
        const open = Math.max(0, Math.sin(u * 5)) * 0.35; g.fillRect(110, 236, 300, 34); g.fillRect(372, 196, 38, 50);
        g.save(); g.translate(392, 204); g.rotate(-open); g.fillRect(-286, -34, 300, 44); g.restore(); },
      run: x => { x.later(300, () => confettiRain(70, ['#ff3b3b', '#ffffff', '#ffb0b0'])); x.say('Excuse me… that’s my stapler. 🔴'); x.later(1600, () => x.say('You found every single egg. Zolton owes you a coffee.'));
        x.later(2400, () => x.link('Tell Zolton you found them all', 'mailto:' + MAIL() + '?subject=' + encodeURIComponent('I found all of Zoltbot’s Easter eggs'))); } },
    { id: 'staplerLocked', re: /^(the\s+|my\s+|a\s+)?red\s+stapler$/,
      run: x => { const n = HUNT.filter(id => found.has(id)).length; x.say('That one’s locked in the basement. Find all the others first (' + n + ' of ' + HUNT.length + ').'); x.chips(['Easter eggs']); } },
    { id: 'rmrf', re: /\brm\s+-rf\b/, dur: 2.6,
      face: (g, W, H, c, t, u) => {
        if (u < 1.4) { for (let i = 0; i < 90; i++) { g.globalAlpha = Math.random(); g.fillRect(40 + Math.random() * 432, 30 + Math.random() * 260, 6 + Math.random() * 40, 4 + Math.random() * 10); } g.globalAlpha = 1; return; }
        g.lineWidth = 20; g.beginPath(); g.arc(144, 150, 50, Math.PI * 1.15, Math.PI * 1.85); g.stroke();   // ;)
        g.beginPath(); g.arc(368, 140, 46, 0, 6.283); g.fill();
        g.beginPath(); g.moveTo(200, 240); g.quadraticCurveTo(256, 290, 312, 240); g.stroke(); },
      move: (b, h, u) => { if (u < 1.4) { h.rotation.y += Math.sin(u * 60) * 0.12; h.rotation.z += Math.sin(u * 47) * 0.08; } },
      run: x => x.later(1500, () => x.say('Just kidding.')) },
    { id: 'undo', re: /^(ctrl|cmd|command|⌘)\s*[-+]?\s*z$|^undo$/, dur: 1.5,
      face: (g) => { [[150, 0], [256, 0]].forEach(([x0]) => { g.beginPath(); g.moveTo(x0 + 90, 90); g.lineTo(x0, 160); g.lineTo(x0 + 90, 230); g.closePath(); g.fill(); }); g.fillRect(118, 90, 18, 140); },
      move: (b, h, u) => { h.rotation.y -= easeIO(clamp01(u / 1.2)) * Math.PI * 2; },
      run: x => { const gone = x.undo(); x.say(gone ? 'Undone.' : 'Nothing to undo yet.'); } },
    { id: 'ping', re: /^ping$/, dur: 4, face: (g, W, H, c, t, u) => pong(g, u), run: x => x.later(500, () => x.say('Pong')) },
    { id: 'hello', re: /^hello,?\s*world$/, dur: 5.2,
      face: (g, W, H, c, t, u) => {   // an old marquee sign: chasing bulbs round the edge, the words scrolling through
        for (let i = 0; i < 34; i++) { const on = (i + Math.floor(t * 10)) % 3 === 0; g.globalAlpha = on ? 1 : 0.25; const q = i / 34, px = q < 0.5 ? 46 + q * 2 * 420 : 466 - (q - 0.5) * 2 * 420, py = q < 0.5 ? 34 : 286; g.beginPath(); g.arc(px, py, 8, 0, 6.283); g.fill(); }
        g.globalAlpha = 1; g.font = '900 120px ' + MONO; g.textAlign = 'left'; g.textBaseline = 'middle'; const msg = 'HELLO, WORLD!', w = g.measureText(msg).width; g.fillText(msg, 512 - (u / 4.6) * (w + 512), 164); },
      run: x => x.later(4800, () => x.say('Hello, world! 👋 Every program’s first words. Mine too.')) },
    { id: 'bsod', re: /\b(blue\s*screen(\s+of\s+death)?|bsod)\b/, dur: 5, col: [60, 130, 255],
      face: (g, W, H, c, t, u) => { g.fillRect(40, 30, 432, 260); g.globalCompositeOperation = 'destination-out'; txt(g, ':(', 150, 150); g.fillRect(90, 236, 330 * clamp01(u / 4.4), 14); g.globalCompositeOperation = 'source-over'; },
      run: x => { blueScreen(4600); x.later(4900, () => x.say('Sorry about that. Rebooted. Where were we?')); } },
    { id: 'loading', re: /^loading$/, dur: 4.8,
      face: (g, W, H, c, t) => { g.lineWidth = 22; g.beginPath(); g.arc(256, 160, 80, t * 6, t * 6 + 4.2); g.stroke(); },
      run: x => x.later(4900, () => x.say('Just kidding.')) },
    { id: 'matrix', re: /^(the\s+)?matrix$/, dur: 5, col: [70, 255, 120],
      face: (g, W, H, c, t, u) => { g.font = '700 30px ' + MONO; g.textAlign = 'center'; for (let cx = 56; cx < 470; cx += 34) { const sp = 90 + (cx * 37 % 70), off = (u * sp + cx * 13) % 330; for (let k = 0; k < 6; k++) { g.globalAlpha = 1 - k / 6; g.fillText('01ZB7'[(cx + k + Math.floor(u * 8)) % 5], cx, 30 + off - k * 30); } } g.globalAlpha = 1; },
      run: x => { redPill = performance.now() + 120000; x.say('Wake up… Type “red pill” if you dare.'); x.chips(['red pill', 'blue pill']); } },
    { id: 'redpill', re: /^red\s*pill$/, when: () => performance.now() < redPill || document.documentElement.classList.contains('zb-matrix'), dur: 1.5, col: [70, 255, 120],
      face: (g, W, H, c, t, u) => { g.beginPath(); g.ellipse(256, 160, 70, 40, -0.5, 0, 6.283); g.fill(); },
      run: x => { document.documentElement.classList.add('zb-matrix'); x.say('Welcome to the real world.'); x.chips(['blue pill']); } },
    { id: 'bluepill', re: /^blue\s*pill$/, when: () => performance.now() < redPill || document.documentElement.classList.contains('zb-matrix'),
      run: x => { document.documentElement.classList.remove('zb-matrix'); redPill = 0; x.say('The story ends. Everything’s back to normal.'); } },
    { id: 'fine', re: /^this\s+is\s+fine$/, dur: 6,
      face: (g, W, H, c, t) => {
        for (let i = 0; i < 9; i++) { const fx = 70 + i * 47, fh = 60 + 34 * Math.abs(Math.sin(t * 7 + i * 1.7)); g.fillStyle = i % 2 ? '#ff8a1e' : '#ffd23c'; g.beginPath(); g.moveTo(fx - 22, 292); g.quadraticCurveTo(fx - 18, 292 - fh * 0.6, fx, 292 - fh); g.quadraticCurveTo(fx + 18, 292 - fh * 0.6, fx + 22, 292); g.fill(); }
        g.fillStyle = '#ffffff'; g.fillRect(206, 96, 84, 100); g.lineWidth = 14; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(296, 140, 26, -1.3, 1.3); g.stroke();
        g.lineWidth = 6; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(222 + k * 26, 82); g.quadraticCurveTo(232 + k * 26 + Math.sin(t * 4 + k) * 8, 62, 222 + k * 26, 44); g.stroke(); } },
      move: (b, h, u) => { h.rotation.z += Math.sin(u * 1.6) * 0.06; },
      run: x => { embers(5); x.say('This is fine.'); x.embed('https://giphy.com/embed/QMHoU66sBXqqLqYvGO', '“This is fine” on GIPHY (comic by KC Green)', 200); } },
    { id: 'pop', re: /^make\s+it\s+pop$/, dur: 2.6,
      face: (g, W, H, c, t, u) => { [-1, 1].forEach(s => { const ex = 256 + s * 112; g.lineWidth = 12; g.beginPath(); g.arc(ex, 140, 62, 0, 6.283); g.stroke(); const a = -Math.PI / 2 + u * 7; g.beginPath(); g.arc(ex + Math.cos(a) * 30, 140 + Math.sin(a) * 30, 22, 0, 6.283); g.fill(); }); g.lineWidth = 12; g.beginPath(); g.moveTo(210, 262); g.lineTo(302, 262); g.stroke(); },
      move: (b, h, u) => { if (u > 0.9) b.position.y += Math.abs(Math.sin((u - 0.9) * 9)) * 0.2 * Math.max(0, 1 - (u - 0.9) / 1.7); },
      run: x => x.later(900, () => { pageBounce(); x.say('Popping. Happy now?'); }) },
    { id: 'life', re: /meaning\s+of\s+life/, dur: 3, face: (g) => txt(g, '42', 170, 165), run: x => x.say('42, but good design is a close second.') },
    // "nex" / "game on": Zoltbot's arcade. Four short motion games that take turns: Zoltbot Says (follow the arrows),
    // Copycat (repeat a growing arrow sequence), Quick Draw (tap the instant he says TAP) and Sweet Spot (tap when the marker is in the green).
    // Swipes and taps work anywhere on a phone; mouse, drag and arrow keys or space on a computer.
    { id: 'nex', re: /^(nex|nex\s*playground|play\s*nex|game\s*on|let'?s\s*play|play(\s*a)?(\s*game)?|play\s*again|(another|new|next|different)\s*game|zoltbot\s*says|simon\s*says|copy\s*cat|memory(\s*game)?|quick\s*draw|reaction(\s*game)?|sweet\s*spot|timing(\s*game)?)$/, dur: 90, col: [95, 244, 255],
      face: (g, W, H, c) => {
        const G = says, now = performance.now() / 1000, RED = '#ff4a5a', GREEN = '#60ff96';
        const arrow = (dir, col, size, cy) => { g.save(); g.translate(256, cy || 160); g.rotate({ up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[dir]); g.fillStyle = col;
          g.beginPath(); g.moveTo(-size, -size * 0.32); g.lineTo(size * 0.15, -size * 0.32); g.lineTo(size * 0.15, -size * 0.75); g.lineTo(size, 0); g.lineTo(size * 0.15, size * 0.75); g.lineTo(size * 0.15, size * 0.32); g.lineTo(-size, size * 0.32); g.closePath(); g.fill(); g.restore(); };
        const check = () => { g.save(); g.strokeStyle = GREEN; g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(170, 168); g.lineTo(232, 228); g.lineTo(350, 96); g.stroke(); g.restore(); };
        const cross = () => { g.save(); g.strokeStyle = RED; g.lineWidth = 34; g.lineCap = 'round'; [[180, 80, 332, 232], [332, 80, 180, 232]].forEach(([a, b, x2, y2]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(x2, y2); g.stroke(); }); g.restore(); };
        const label = s => { g.save(); g.font = '700 30px ' + MONO; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 256, 74); g.restore(); };
        const dots = (n, k) => { for (let i = 0; i < n; i++) { g.save(); g.globalAlpha = i < k ? 1 : 0.28; g.beginPath(); g.arc(256 + (i - (n - 1) / 2) * 36, 258, 10, 0, 6.283); g.fill(); g.restore(); } };
        const colTxt = (col, s, size, y) => { g.save(); g.fillStyle = col; txt(g, s, size, y, MONO); g.restore(); };
        const bar = (p, mark) => { const X = 76, Wd = 360; g.save(); g.globalAlpha = 0.3; g.fillRect(X, 136, Wd, 56); g.globalAlpha = 1; g.fillStyle = GREEN; g.shadowColor = GREEN; g.shadowBlur = 18; g.fillRect(X + Wd * (G.zc - G.zw / 2), 136, Wd * G.zw, 56); g.shadowBlur = 0; g.fillStyle = mark || '#ffffff'; g.fillRect(X + Wd * p - 8, 108, 16, 112); g.restore(); };
        if (G.phase === 'intro') { const n = 3 - Math.floor(now - G.t0 - 0.9); if (now - G.t0 < 0.9) txt(g, 'READY?', 92, 160, MONO); else txt(g, String(Math.max(1, n)), 190, 165, MONO); return; }
        if (G.phase === 'end') {
          if (G.game === 'copycat') { label('BEST STREAK'); txt(g, String(G.best), 140, 180, MONO); }
          else if (G.game === 'quickdraw') { label('BEST TIME'); txt(g, G.ms ? G.ms + 'ms' : '--', 104, 175, MONO); }
          else { label('SCORE'); txt(g, G.score + '/' + (G.game === 'says' ? G.rounds.length : 5), 130, 180, MONO); }
          return;
        }
        if (G.game === 'says') {
          if (G.phase === 'round') { const r = G.rounds[G.i], left = 1 - (now - G.t0) / r.time;
            arrow(r.dir, r.trick ? RED : c, 120);
            if (r.trick) { g.save(); g.strokeStyle = RED; g.lineWidth = 16; g.beginPath(); g.arc(256, 160, 138, 0, 6.283); g.stroke(); g.beginPath(); g.moveTo(158, 258); g.lineTo(354, 62); g.stroke(); g.restore(); }
            g.fillRect(56, 300, 400 * Math.max(0, left), 10); }
          else if (G.phase === 'hit') check(); else if (G.phase === 'miss') cross();
        } else if (G.game === 'copycat') {
          const n = G.seq.length;
          if (G.phase === 'show') { label('WATCH'); if (!G.blank) arrow(G.seq[G.k], c, 84, 168); dots(n, G.k + 1); }
          else if (G.phase === 'input') { label('YOUR TURN'); if (G.flash && now - G.flash.t < 0.3) arrow(G.flash.dir, GREEN, 84, 168); else txt(g, '?', 130, 170, MONO); dots(n, G.pos); }
          else if (G.phase === 'hit') { check(); } else if (G.phase === 'miss') cross();
        } else if (G.game === 'quickdraw') {
          label('ROUND ' + (G.i + 1) + '/3');
          if (G.phase === 'wait') txt(g, 'WAIT' + '...'.slice(0, 1 + Math.floor(now * 3) % 3), 92, 172, MONO);
          else if (G.phase === 'go') colTxt(GREEN, 'TAP!', 150, 172);
          else if (G.phase === 'result') txt(g, G.lastMs + 'ms', 104, 170, MONO);
          else if (G.phase === 'early') colTxt(RED, 'TOO SOON', 68, 170);
          else if (G.phase === 'slow') colTxt(RED, 'TOO SLOW', 68, 170);
        } else if (G.game === 'sweetspot') {
          label('ROUND ' + (G.i + 1) + '/5');
          if (G.phase === 'round') bar(G.pos());
          else if (G.phase === 'hit') bar(G.p, GREEN); else if (G.phase === 'miss') bar(G.p, RED);
        }
      },
      move: (b, h, u, m) => { if (/^(miss|early|slow)$/.test(says.phase)) h.rotation.y += Math.sin(u * 40) * 0.12 * (m || 1); },
      run: x => {
        const G = says; if (G.stop) G.stop();
        const GAMES = ['says', 'copycat', 'quickdraw', 'sweetspot'], t = eggText;
        let last = ''; try { last = localStorage.getItem('zbGame') || ''; } catch (e) {}
        const named = /says/.test(t) ? 'says' : /copy|memory/.test(t) ? 'copycat' : /quick|reaction/.test(t) ? 'quickdraw' : /sweet|timing/.test(t) ? 'sweetspot' : '';
        const game = named || (/again/.test(t) && GAMES.includes(last) ? last : GAMES[(GAMES.indexOf(last) + 1) % GAMES.length]);
        try { localStorage.setItem('zbGame', game); } catch (e) {}
        const tok = G.tok = (G.tok || 0) + 1, sec = () => performance.now() / 1000;
        Object.assign(G, { game, phase: 'intro', i: -1, score: 0, t0: sec(), rounds: [], seq: [], k: 0, blank: false, pos: 0, best: 0, ms: 0, lastMs: 0, times: [], flash: null, zc: 0.5, zw: 0.2, sp: 1, p: 0 });
        bus.says = G;
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // so keys play instead of typing in the chat box
        const timers = new Set(), T = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; }, clr = id => { clearTimeout(id); timers.delete(id); };
        const dirs = ['up', 'down', 'left', 'right'], rnd = () => dirs[Math.floor(Math.random() * 4)];
        const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        const tapGame = game === 'quickdraw' || game === 'sweetspot', live = () => G.tok === tok && G.phase && G.phase !== 'end';
        const H = { swipe: () => {}, tap: () => {}, flick: () => false };
        let sx = null, sy = null, ax = 0, ay = 0, lx = null, ly = null, tx = null, ty = null;
        const resetFlick = () => { ax = ay = 0; lx = ly = null; };
        // ---- the four games ----
        const starts = {
          says: () => {
            G.rounds = [1.9, 1.7, 1.5, 1.35, 1.2, 1.1].map((time, i) => ({ dir: rnd(), time, trick: i === 3 || i === 5 ? Math.random() < 0.6 : false }));
            let timer = 0;
            const next = ok => {
              if (G.i >= 0) { G.phase = ok ? 'hit' : 'miss'; if (ok) bus.hopReq = true; }
              T(G.i >= 0 ? 520 : 0, () => {
                G.i++; if (G.i >= G.rounds.length) return finish();
                G.phase = 'round'; G.t0 = sec(); resetFlick(); const r = G.rounds[G.i];
                timer = T(r.time * 1000, () => { if (G.phase !== 'round') return; if (r.trick) G.score++; next(!!r.trick); });   // a red arrow left alone is a win
              });
            };
            H.swipe = dir => { if (G.phase !== 'round') return; clr(timer); const r = G.rounds[G.i], ok = !r.trick && dir === r.dir; if (ok) G.score++; next(ok); };
            H.flick = () => G.phase === 'round';
            next(true);
          },
          copycat: () => {
            let len = 3, timer = 0;
            const miss = () => { G.phase = 'miss'; T(800, finish); };
            const step = () => {
              if (G.k >= G.seq.length) { G.phase = 'input'; G.pos = 0; G.flash = null; timer = T(4000, miss); return; }
              G.blank = false; T(600, () => { G.blank = true; T(200, () => { G.k++; step(); }); });
            };
            const show = () => { G.seq = []; for (let i = 0; i < len; i++) { let d; do d = rnd(); while (i && d === G.seq[i - 1] && Math.random() < 0.6); G.seq.push(d); } G.k = 0; G.phase = 'show'; step(); };
            H.swipe = dir => {
              if (G.phase !== 'input') return; clr(timer);
              if (dir !== G.seq[G.pos]) return miss();
              G.flash = { dir, t: sec() }; G.pos++;
              if (G.pos < G.seq.length) { timer = T(4000, miss); return; }
              G.best = len; G.phase = 'hit'; bus.hopReq = true;
              if (len >= 7) return T(800, finish);
              len++; T(900, show);
            };
            show();
          },
          quickdraw: () => {
            let timer = 0;
            const wait = () => {
              G.i++; if (G.i >= 3) return finish();
              G.phase = 'wait';
              timer = T(1300 + Math.random() * 2000, () => { G.phase = 'go'; G.goAt = performance.now();
                timer = T(2000, () => { G.phase = 'slow'; G.times.push(null); T(1000, wait); }); });
            };
            H.tap = () => {
              if (G.phase === 'wait') { clr(timer); G.phase = 'early'; G.times.push(null); T(1100, wait); }
              else if (G.phase === 'go') { clr(timer); G.lastMs = Math.round(performance.now() - G.goAt); G.times.push(G.lastMs); G.phase = 'result'; bus.hopReq = true; T(1200, wait); }
            };
            wait();
          },
          sweetspot: () => {
            const zw = [0.24, 0.2, 0.16, 0.13, 0.11], sp = [0.8, 0.95, 1.1, 1.25, 1.4]; let timer = 0;
            G.pos = () => { const ph = ((sec() - G.t0) * G.sp) % 2; return ph < 1 ? ph : 2 - ph; };
            const round = () => {
              G.i++; if (G.i >= 5) return finish();
              G.zc = 0.22 + Math.random() * 0.56; G.zw = zw[G.i]; G.sp = sp[G.i]; G.phase = 'round'; G.t0 = sec();
              timer = T(7000, () => { G.p = G.pos(); G.phase = 'miss'; T(800, round); });
            };
            H.tap = () => {
              if (G.phase !== 'round') return; clr(timer); G.p = G.pos();
              const ok = Math.abs(G.p - G.zc) <= G.zw / 2 + 0.012; if (ok) { G.score++; bus.hopReq = true; }
              G.phase = ok ? 'hit' : 'miss'; T(800, round);
            };
            round();
          }
        };
        // ---- input: swipes and taps anywhere on a phone; arrow keys, space, drags, flicks and clicks on a computer ----
        const onKey = e => {
          if (!live()) return;
          const d = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
          if (d && !tapGame) { e.preventDefault(); H.swipe(d); }
          else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (tapGame && !e.repeat) H.tap(); }
        };
        const onDown = e => { if (e.pointerType === 'touch' || !live()) return; if (tapGame) { if (e.button === 0) H.tap(); return; } sx = e.clientX; sy = e.clientY; };
        const onUp = e => { if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = sy = null; if (Math.hypot(dx, dy) > 40) H.swipe(dirOf(dx, dy)); };
        const onMove = e => { if (e.pointerType !== 'mouse' || tapGame || sx !== null || !H.flick()) return; if (lx !== null) { ax += e.clientX - lx; ay += e.clientY - ly; } lx = e.clientX; ly = e.clientY; if (Math.hypot(ax, ay) > 150) { const d = dirOf(ax, ay); resetFlick(); H.swipe(d); } };
        const onTs = e => { if (!live()) return; const p = e.changedTouches[0]; tx = p.clientX; ty = p.clientY; if (tapGame) H.tap(); };
        const onTm = e => { if (live() && e.cancelable) e.preventDefault(); };   // the page and chat don't scroll while a game runs
        const onTe = e => { if (tx === null) return; const p = e.changedTouches[0], dx = p.clientX - tx, dy = p.clientY - ty; tx = ty = null; if (live() && e.cancelable) e.preventDefault(); if (!tapGame && Math.hypot(dx, dy) > 30) H.swipe(dirOf(dx, dy)); };
        const onClick = e => { if (live()) { e.preventDefault(); e.stopPropagation(); } };   // taps play the game; they don't follow links or open things
        const L = [['keydown', onKey, true], ['touchstart', onTs, { passive: true }], ['touchmove', onTm, { passive: false }], ['touchend', onTe, { passive: false }],
          ['pointerdown', onDown, { passive: true }], ['pointerup', onUp, { passive: true }], ['pointermove', onMove, { passive: true }], ['click', onClick, true]];
        L.forEach(([n, f, o]) => addEventListener(n, f, o)); document.documentElement.classList.add('zb-saying');
        const cleanup = () => { L.forEach(([n, f, o]) => removeEventListener(n, f, o)); timers.forEach(clearTimeout); timers.clear(); document.documentElement.classList.remove('zb-saying'); if (G.stop === stop) G.stop = null; };
        const stop = () => { cleanup(); G.phase = ''; }; G.stop = stop;
        const finish = () => {
          cleanup(); G.phase = 'end'; let line, perfect = false;
          if (game === 'says') { const n = G.score, of = G.rounds.length; perfect = n === of;
            line = perfect ? 'Perfect ' + n + '/' + of + '! Your reflexes are game-ready. 🏆' : n >= of - 2 ? n + '/' + of + '. Nice moves! One more round?' : n + '/' + of + '. That was the warm-up. Run it back?'; }
          else if (game === 'copycat') { const n = G.best; perfect = n >= 7;
            line = perfect ? 'Seven in a row! A memory of steel. 🏆' : n ? 'You copied ' + n + ' in a row. Can you beat it?' : 'Sneaky arrows! Run it back?'; }
          else if (game === 'quickdraw') { const ok = G.times.filter(v => v != null); G.ms = ok.length ? Math.min.apply(null, ok) : 0; perfect = ok.length === 3 && G.ms < 300;
            line = !ok.length ? 'Too quick on the trigger! Try again?' : 'Best time: ' + G.ms + ' ms. ' + (G.ms < 260 ? 'Lightning reflexes. ⚡🏆' : G.ms < 360 ? 'Sharp! One more?' : 'Not bad. Want another shot?'); }
          else { const n = G.score; perfect = n === 5;
            line = perfect ? '5/5, right in the sweet spot every time. 🎯🏆' : n >= 3 ? n + '/5. Nice timing! One more?' : n + '/5. Timing is everything. Run it back?'; }
          if (perfect) { confettiRain(70, ['#5ff4ff', '#60ff96', '#ffe254', '#ff5cd6']); bus.hopReq = true; }
          x.say(line);
          x.later(900, () => { if (G.tok !== tok) return; x.say('Zolton designs play like this: motion, timing, feedback you can feel. Want to see more?'); x.chips(['play again', 'another game', 'Show me his work', 'Send Zolton a message']); });
          setTimeout(() => { if (G.tok !== tok) return; if (bus.egg && bus.egg.def.id === 'nex') bus.egg = null; G.phase = ''; }, 3200);
        };
        const phone = matchMedia('(pointer: coarse)').matches;
        x.say({
          says: phone ? 'Zoltbot Says! Swipe the way my arrow points, anywhere on the screen. Red arrow? Don’t move. 🎮' : 'Zoltbot Says! Follow my arrows: flick your mouse or use the arrow keys. Red arrow? Don’t move. 🎮',
          copycat: phone ? 'Copycat! Watch my arrows, then swipe them back in the same order. It gets longer every round. 🧠' : 'Copycat! Watch my arrows, then repeat them with the arrow keys (or click and drag). It gets longer every round. 🧠',
          quickdraw: phone ? 'Quick Draw! When my screen says TAP, tap anywhere as fast as you can. Not before! ⚡' : 'Quick Draw! When my screen says TAP, click anywhere or hit space as fast as you can. Not before! ⚡',
          sweetspot: phone ? 'Sweet Spot! Tap anywhere when the white marker is in the green zone. Five rounds, each one trickier. 🎯' : 'Sweet Spot! Click or hit space when the white marker is in the green zone. Five rounds, each one trickier. 🎯'
        }[game]);
        T(3900, starts[game]);
      } },
    { id: 'night', re: /^(night\s*mode|lights?\s*off|good\s*evening)$/, dur: 3, col: [190, 215, 255],   // switches the site to night and stays there
      face: (g) => { [-1, 1].forEach(s => { const ex = 256 + s * 112; g.beginPath(); g.arc(ex, 150, 62, 0, 6.283); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(ex + 30, 132, 56, 0, 6.283); g.fill(); g.globalCompositeOperation = 'source-over'; }); },
      move: (b, h, u) => { h.rotation.x += 0.12 * clamp01(u / 0.6); },
      run: x => { if (window.zbTheme) window.zbTheme.set(true); else document.documentElement.classList.add('zb-night'); x.say('Lights off. Welcome back to the night sky. 🌙'); } },
    { id: 'dark', re: /^dark\s*mode$/, dur: 3.4, col: [190, 215, 255],
      face: (g, W, H, c, t, u) => {   // squinting: narrow slits that clench tighter each time the lights flip
        const flick = Math.abs(Math.sin(u * 8)); g.lineWidth = 16;
        [-1, 1].forEach(s => { const ex = 256 + s * 112, gap = 6 + 16 * flick; g.beginPath(); g.moveTo(ex - 62, 150 - gap); g.lineTo(ex + 62, 150 - gap + s * 8); g.stroke(); g.beginPath(); g.moveTo(ex - 62, 150 + gap); g.lineTo(ex + 62, 150 + gap - s * 4); g.stroke(); });
        g.lineWidth = 12; g.beginPath(); g.moveTo(206, 256); for (let k = 0; k <= 10; k++) g.lineTo(206 + k * 10, 256 + (k % 2 ? 10 : 0)); g.stroke(); },
      move: (b, h, u) => { h.rotation.x += 0.1 * clamp01(u / 0.4); },
      run: x => { flickerTheme(); x.later(2600, () => x.say('Whoa, who’s playing with the light switch? Okay. Back to normal.')); x.later(3000, () => x.chips(['light mode', 'dark mode'])); } },
    { id: 'light', re: /^(light\s*mode|day\s*mode|lights?\s*on)$/, dur: 2.5, col: [255, 226, 84],
      face: (g, W, H, c, t) => { [-1, 1].forEach(s => { const ex = 256 + s * 112; g.beginPath(); g.arc(ex, 150, 36, 0, 6.283); g.fill(); g.lineWidth = 10; for (let k = 0; k < 8; k++) { const a = k * 0.785 + t; g.beginPath(); g.moveTo(ex + Math.cos(a) * 50, 150 + Math.sin(a) * 50); g.lineTo(ex + Math.cos(a) * 70, 150 + Math.sin(a) * 70); g.stroke(); } }); },
      run: x => { if (window.zbTheme) window.zbTheme.set(false); else document.documentElement.classList.remove('zb-night'); x.say('Good morning, sunshine. ☀️'); } },
    { id: 'gold', re: /^show\s+me\s+the\s+gold$/, dur: 3.6, col: [255, 196, 60],
      face: (g, W, H, c, t, u) => { [-1, 1].forEach((s, i) => { const ex = 256 + s * 112, sp = u < 2.4 ? 14 - u * 4 : 0, ph = u < 2.4 ? u * sp + i : 0, rx = 62 * Math.max(0.12, Math.abs(Math.cos(ph))); g.beginPath(); g.ellipse(ex, 150, rx, 62, 0, 0, 6.283); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 7; g.beginPath(); g.ellipse(ex, 150, rx * 0.72, 44, 0, 0, 6.283); g.stroke(); if (rx > 30) txt(g, 'Z', 54, 152, FONT, ex); g.globalCompositeOperation = 'source-over'; }); },
      run: x => x.later(2500, () => { x.say('Jackpot! The real gold is in the Gold case study.'); x.link('See the Gold case study', '/gold'); }) },
    { id: 'beam', re: /^beam\s+me\s+up(,?\s*scotty)?$/, dur: 3,
      face: (g, W, H, c, t) => { for (let i = 0; i < 40; i++) { const x0 = 60 + ((i * 97) % 392), y0 = (t * 260 + i * 53) % 280 + 20; g.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 9 + i)); g.fillRect(x0, y0, 8, 22); } g.globalAlpha = 1; },
      move: (b, h, u) => { b.position.y += Math.sin(clamp01(u / 3) * Math.PI) * 0.12; },
      run: x => { const flew = flyAvatar(); x.say(flew ? 'Energizing!' : 'Energizing… (Zolton’s still in the hangar. Try again soon.)'); } },
    { id: 'finnish', re: /^(finnish|finland|suomi|moi)$/, dur: 4.2,
      face: (g, W, H, c, t, u) => {
        if (u < 2.2) { g.fillStyle = '#ffffff'; g.fillRect(50, 46, 412, 228); g.fillStyle = '#2f6cff'; g.fillRect(170, 46, 64, 228); g.fillRect(50, 128, 412, 64); return; }
        g.fillStyle = '#ffffff'; for (let k = 0; k < 5; k++) { const v = (u - 2.2) * 50 + k * 40, r = 26 + k * 6; g.globalAlpha = Math.max(0, 1 - k / 5); g.beginPath(); g.arc(256 + Math.sin(u * 2 + k) * 50, 250 - v % 220, r, 0, 6.283); g.fill(); } g.globalAlpha = 1; },
      run: x => { x.say('Moi! 🇫🇮'); x.later(2300, () => x.say('Sauna’s warm. Löyly time.')); } },
    { id: 'merica', re: /^'?merica$|^(god bless )?america$|^usa( usa)*$/, dur: 4.5,
      face: (g, W, H, c, t, u) => {   // a waving flag: 13 stripes, blue canton with stars, drawn in thin columns so it ripples
        const X0 = 50, Y0 = 50, FW = 412, FH = 220, S = FH / 13, CW = FW * 0.42, CH = S * 7;
        for (let x = 0; x < FW; x += 6) {
          const dy = Math.sin(x * 0.03 - t * 6) * 9 * (x / FW + 0.2);
          for (let k = 0; k < 13; k++) { g.fillStyle = k % 2 ? '#ffffff' : '#ff3b3b'; g.fillRect(X0 + x, Y0 + k * S + dy, 6, S + 0.6); }
          if (x < CW) { g.fillStyle = '#2f5bff'; g.fillRect(X0 + x, Y0 + dy, 6, CH); }
        }
        g.fillStyle = '#ffffff';
        for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) { const sx = X0 + 14 + q * 28 + (r % 2) * 14, sy = Y0 + 12 + r * 18 + Math.sin(sx * 0.03 - t * 6) * 9 * ((sx - X0) / FW + 0.2); if (sx < X0 + CW - 8) g.fillRect(sx - 4, sy - 4, 8, 8); }
      },
      move: (b, h, u) => { h.rotation.x += Math.sin(clamp01(u / 1.4) * Math.PI) * 0.18; b.position.y += Math.abs(Math.sin(u * 4)) * 0.05; },
      run: x => { x.later(300, () => burst(54, ['#ff3b3b', '#ffffff', '#2f5bff'])); x.later(1500, () => burst(40, ['#ff3b3b', '#ffffff', '#2f5bff'])); x.say('’MERICA! 🦅🇺🇸'); x.later(2400, () => x.say('Land of the free, home of the brave, birthplace of the cheeseburger.')); } },
    { id: 'cat', re: /^(cat|cats|kitty|meow)$/, dur: 3.6,
      face: (g, W, H, c, t, u) => {
        const y = 230 - Math.abs(Math.sin(u * Math.PI / 1.2)) * 150, P = 14, M = ['1000001', '1100011', '1111111', '1101011', '1111111', '0111110', '0111110', '0110110'];
        M.forEach((row, j) => row.split('').forEach((v, i) => { if (v === '1') g.fillRect(256 - 3.5 * P + i * P, y - 4 * P + j * P, P - 2, P - 2); }));
        g.fillRect(60, 292, 392, 6); },
      run: x => x.say('That one’s for Zolton’s cat, a champion high jumper.') },
    { id: 'burn', re: /^burning\s*man$/, dur: 5.5,
      face: (g, W, H, c, t) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 10; j++) { const v = Math.sin(i * 0.5 + t * 3) + Math.sin(j * 0.6 - t * 2) + Math.sin((i + j) * 0.3 + t); g.fillStyle = 'hsl(' + ((v * 60 + t * 120) % 360) + ',100%,60%)'; g.fillRect(40 + i * 27, 30 + j * 26, 25, 24); } },
      run: x => x.say('See you on the playa. ✨') },
    { id: 'beat', re: /^drop\s+(a|the)\s+beat$/, dur: 6,
      face: (g, W, H, c, t) => { for (let i = 0; i < 12; i++) { const hgt = 30 + 190 * Math.abs(Math.sin(t * (4 + i * 0.7) + i)) * (0.5 + 0.5 * Math.abs(Math.sin(t * 2.1))); g.fillRect(64 + i * 33, 280 - hgt, 24, hgt); } },
      move: (b, h, u) => { const bt = u * Math.PI * 2 * 1.6; b.position.y += Math.abs(Math.sin(bt)) * 0.08; h.rotation.x += Math.sin(bt) * 0.08; },
      run: x => { const clip = window.ZB_BEAT_CLIP; if (clip) x.embed(clip, 'A track from Zolton’s hip hop group', 152); else x.say('♪ boom-tss, boom-boom-tss ♪'); } },
    { id: 'secret', re: /tell\s+me\s+a\s+secret/, dur: 2.6,
      face: (g, W, H, c, t, u) => { const lk = Math.sin(u * 6) > 0 ? 1 : -1; [-1, 1].forEach(s => { const ex = 256 + s * 112; g.fillRect(ex - 66, 128, 132, 44); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(ex + lk * 30, 150, 18, 0, 6.283); g.fill(); g.globalCompositeOperation = 'source-over'; }); },
      move: (b, h, u) => { h.rotation.y += Math.sin(u * 6) > 0 ? 0.25 : -0.25; },
      run: x => x.later(900, () => x.say('Psst… ' + SECRETS[Math.floor(Math.random() * SECRETS.length)])) },
    { id: 'human', re: /^are\s+you\s+(a\s+)?(human|real|alive|a\s+person)$/, run: x => x.say('No, but my creator mostly is.') },
    { id: 'love', re: /^(i\s+)?(love|luv)\s+(you|u)$|^ily$/, dur: 3.6, col: [255, 110, 170],
      face: (g, W, H, c, t) => { const k = 1 + 0.12 * Math.abs(Math.sin(t * 6)); [-1, 1].forEach(s => { const ex = 256 + s * 112; g.save(); g.translate(ex, 150); g.scale(k, k); g.beginPath(); g.moveTo(0, 40); g.bezierCurveTo(-80, -10, -40, -70, 0, -30); g.bezierCurveTo(40, -70, 80, -10, 0, 40); g.fill(); g.restore(); g.globalAlpha = 0.45; g.beginPath(); g.ellipse(ex + s * 40, 250, 34, 16, 0, 0, 6.283); g.fill(); g.globalAlpha = 1; }); },
      run: x => x.say('Aww. ♥ Beep boop.') },
    { id: 'konami', re: /^(konami(\s+code)?|up\s*up\s*down\s*down\s*left\s*right\s*left\s*right\s*b\s*a)$/, dur: 5, col: [255, 226, 84],
      face: (g, W, H, c, t) => { const P = 16; const F1 = ['01110110010101', '10000101010111', '10000101010111', '10000101010101', '01110111010101']; F1.forEach((row, j) => row.split('').forEach((v, i) => { if (v === '1' && Math.sin(t * 8) > -0.6) g.fillRect(256 - 7 * P + i * P, 120 + j * P, P - 3, P - 3); })); },
      run: x => { bus.pixelUntil = performance.now() / 1000 + 5; x.say('+30 LIVES. Secret bonus unlocked:'); x.later(1400, () => x.say('🔓 ' + SECRETS[Math.floor(Math.random() * SECRETS.length)])); x.later(2400, () => { const left = HUNT.filter(id => !found.has(id) && id !== 'konami'); if (left.length) x.say('Bonus hint: ' + HINTS[left[Math.floor(Math.random() * left.length)]]); }); } },
    { id: 'coffee', re: /^(coffee|espresso|latte|cappuccino|caffeine)$/, dur: 4.6,
      face: (g, W, H, c, t, u) => {
        if (u < 1.3) { const lv = clamp01(u / 1.1); g.lineWidth = 14; g.strokeRect(186, 90, 120, 160); g.beginPath(); g.arc(316, 160, 34, -1.3, 1.3); g.stroke(); g.fillRect(193, 243 - 146 * lv, 106, 146 * lv); return; }
        const jx = (Math.random() - 0.5) * 14, jy = (Math.random() - 0.5) * 10;   // wide, buzzing eyes
        [-1, 1].forEach(s => { const ex = 256 + s * 112 + jx, ey = 148 + jy; g.lineWidth = 12; g.beginPath(); g.arc(ex, ey, 74, 0, 6.283); g.stroke(); g.beginPath(); g.arc(ex + (Math.random() - 0.5) * 10, ey, 20, 0, 6.283); g.fill();
          g.lineWidth = 6; for (let k = 0; k < 8; k++) { const a = k * 0.785 + t * 20, r0 = 86 + Math.random() * 6; g.beginPath(); g.moveTo(ex + Math.cos(a) * r0, ey + Math.sin(a) * r0); g.lineTo(ex + Math.cos(a) * (r0 + 14), ey + Math.sin(a) * (r0 + 14)); g.stroke(); } });
        g.lineWidth = 10; g.beginPath(); g.moveTo(206 + jx, 266); for (let k = 0; k <= 12; k++) g.lineTo(206 + jx + k * 8.4, 266 + (k % 2 ? -9 : 9)); g.stroke(); },
      move: (b, h, u) => { if (u > 1.3) { h.rotation.y += (Math.random() - 0.5) * 0.14; h.rotation.z += (Math.random() - 0.5) * 0.08; b.position.y += (Math.random() - 0.5) * 0.03; } },
      run: x => x.later(1400, () => { bus.fastUntil = performance.now() / 1000 + 120; x.say('OKAY. I’m awake. VERY awake. Ask me anything, I’m fast now. ☕⚡'); }) },
    { id: 'sleep', re: /^(sleep|go to sleep|nap|take a nap|good\s*night)$/, dur: 600, wake: true,
      face: (g, W, H, c, t, u) => { g.lineWidth = 18; [-1, 1].forEach(s => { g.beginPath(); g.moveTo(256 + s * 112 - 50, 160); g.lineTo(256 + s * 112 + 50, 160); g.stroke(); }); for (let k = 0; k < 3; k++) { const ph = (u * 0.6 + k / 3) % 1; g.globalAlpha = Math.sin(ph * Math.PI); txt(g, k % 2 ? 'z' : 'Z', 40 + 30 * ph, 250 - ph * 200, FONT, 330 + ph * 90); } g.globalAlpha = 1; },
      move: (b, h, u) => { b.position.y -= 0.22 * clamp01(u / 1.5); h.rotation.x += 0.18 * clamp01(u / 1.5); },
      run: x => x.say('Zzz… (type anything to wake me)') },
    { id: 'roll', re: /^(do\s+a\s+)?barrel\s*roll$/, dur: 1.4,
      move: (b, h, u) => { b.rotation.z = u >= 1.2 ? 0 : easeIO(clamp01(u / 1.2)) * Math.PI * 2; },
      run: x => { pageSpin(); x.later(1300, () => x.say('Wheee!')); } },
    { id: '42', re: /^42$/, dur: 3, face: (g) => txt(g, '42', 170, 165), run: x => x.say('Don’t panic.') },
    { id: 'hack', re: /^hack\s+the\s+planet$/, dur: 4.2, col: [255, 70, 220],
      face: (g, W, H, c, t, u) => { g.font = '700 26px ' + MONO; g.textAlign = 'left'; for (let r = 0; r < 8; r++) { g.fillStyle = r % 2 ? '#3ef0ff' : '#ff4adf'; let s = ''; for (let k = 0; k < 24; k++) s += '0123456789ABCDEF<>/{}'[(k * 7 + r * 13 + Math.floor(u * 12)) % 21]; g.fillText(s, 60 - ((u * 140 * (r % 3 + 1)) % 60), 52 + r * 31); } },
      run: x => x.later(1800, () => x.say('Access denied. Nice try.')) },
    { id: 'figma', re: /^figma$/, dur: 4,
      face: (g, W, H, c, t, u) => {
        const p = clamp01(u / 2.4), A = [90, 230], B = [422, 110], C1 = [170, 40], C2 = [330, 300];
        g.lineWidth = 12; g.beginPath(); g.moveTo(A[0], A[1]);
        for (let s = 0; s <= 1.0001; s += 0.02) { if (s > p) break; const q = 1 - s, x0 = q * q * q * A[0] + 3 * q * q * s * C1[0] + 3 * q * s * s * C2[0] + s * s * s * B[0], y0 = q * q * q * A[1] + 3 * q * q * s * C1[1] + 3 * q * s * s * C2[1] + s * s * s * B[1]; g.lineTo(x0, y0); }
        g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(C1[0], C1[1]); g.stroke(); g.fillRect(A[0] - 12, A[1] - 12, 24, 24); g.beginPath(); g.arc(C1[0], C1[1], 9, 0, 6.283); g.fill();
        if (p >= 1) { g.beginPath(); g.moveTo(B[0], B[1]); g.lineTo(C2[0], C2[1]); g.stroke(); g.fillRect(B[0] - 12, B[1] - 12, 24, 24); g.beginPath(); g.arc(C2[0], C2[1], 9, 0, 6.283); g.fill(); } },
      run: x => x.later(2600, () => x.say('Perfect curve. First try.')) },
    { id: '404', re: /^404$/, dur: 3.6,
      face: (g) => { txt(g, '4', 172, 150, FONT, 128); txt(g, '4', 172, 150, FONT, 384); g.lineWidth = 20; g.beginPath(); g.ellipse(256, 212, 26, 44, 0, 0, 6.283); g.stroke(); },
      move: (b, h, u) => { h.rotation.y += Math.sin(u * 3.2) * 0.6; h.rotation.x += 0.08; },
      run: x => x.later(1200, () => x.say('Page not found… wait. Is it me? Am I lost?')) },
    { id: 'weather', re: /^(weather|storm|what'?s\s+the\s+weather)$/, dur: 4.2,
      face: (g, W, H, c, t, u) => { [[200, 130, 56], [262, 108, 66], [322, 132, 52], [262, 150, 60]].forEach(([x0, y0, r]) => { g.beginPath(); g.arc(x0, y0, r, 0, 6.283); g.fill(); }); if (Math.sin(u * 9) > 0.55) { g.fillStyle = '#fff6a0'; g.beginPath(); g.moveTo(268, 190); g.lineTo(234, 250); g.lineTo(262, 250); g.lineTo(240, 300); g.lineTo(300, 230); g.lineTo(270, 230); g.lineTo(292, 190); g.closePath(); g.fill(); } },
      run: x => x.say('Stormy, with a chance of great design. There’s a storm on the About page too.') },
    { id: 'boom', re: /^self[\s-]*destruct$/, dur: 6.4,
      face: (g, W, H, c, t, u) => { if (u < 5) txt(g, String(5 - Math.floor(u)), 190, 165); else { g.lineWidth = 14; for (let k = 0; k < 12; k++) { const a = k * 0.5236, r0 = 30 + (u - 5) * 120; g.beginPath(); g.moveTo(256 + Math.cos(a) * r0, 160 + Math.sin(a) * r0); g.lineTo(256 + Math.cos(a) * (r0 + 40), 160 + Math.sin(a) * (r0 + 40)); g.stroke(); } } },
      move: (b, h, u) => { const k = u < 5 ? u / 5 : 0; h.rotation.y += Math.sin(u * 50) * 0.1 * k; h.rotation.z += Math.sin(u * 43) * 0.08 * k; },
      run: x => { x.say('Self-destruct in 5…'); x.later(5100, () => { burst(48, ['#5ff4ff', '#ff5cd6', '#ffe254', '#60ff96', '#ff9640']); bus.hopReq = true; }); x.later(5900, () => x.say('Just kidding. You can’t get rid of me that easily.')); } },
    { id: 'bored', re: /^(i'?m\s+|i\s+am\s+)?(so\s+)?bored$/,
      run: x => { const c = CASES_LIST[Math.floor(Math.random() * CASES_LIST.length)]; x.say('Try this one:'); x.link(c[0], c[1]); } }
  ];
  const eggFor = text => { const t = text.toLowerCase().replace(/[’']/g, "'").replace(/[.!?…]+$/, '').trim(); const e = EGGS.find(e => e.re.test(t) && (!e.when || e.when())); if (e) eggText = t; return e; };
  function playEgg(egg, x) {
    bus.egg = egg.dur ? { def: egg, t0: performance.now() / 1000, x } : null;
    if (egg.dur) bus.talkUntil = 0;
    guessUntil = 0;
    try { if (egg.run) egg.run(x); } catch (e) { console.warn('[zb] egg ' + egg.id, e); }
    track('zoltbot_egg', { egg: egg.id });
    if ((HUNT.includes(egg.id) || egg.id === 'stapler') && !found.has(egg.id)) {   // first time: count it
      found.add(egg.id); saveFound();
      const n = HUNT.filter(id => found.has(id)).length + (found.has('stapler') ? 1 : 0);
      x.later(Math.min(5200, (egg.dur || 1) * 1000) + 400, () => x.note(egg.id === 'stapler' ? '🥚 20 of 20 eggs found. You beat the hunt!' : n === HUNT.length ? '🥚 ' + n + ' of 20 found. One left… and it’s locked no more.' : '🥚 Egg found: ' + n + ' of 20. Type “Easter eggs” for a hint.'));
    }
  }
  // the Konami code typed anywhere on the page (outside text fields)
  (function konamiKeys() {
    const K = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let i = 0;
    addEventListener('keydown', e => {
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      i = (e.key === K[i] || e.key.toLowerCase() === K[i]) ? i + 1 : (e.key === K[0] ? 1 : 0);
      if (i === K.length) { i = 0; if (chat) { chat.open(); setTimeout(() => chat.egg('konami code'), 400); } }
    });
  })();
  const eggCss = document.createElement('style');
  eggCss.textContent = `
  .zb-bit { position: fixed; z-index: 30; width: 9px; height: 9px; margin: -4px 0 0 -4px; border-radius: 2px; pointer-events: none; animation: zb-bit 1.2s cubic-bezier(.2,.8,.3,1) forwards; }
  @keyframes zb-bit { to { transform: translate(var(--dx), calc(var(--dy) + 140px)) rotate(var(--r)); opacity: 0; } }
  .zb-ember { position: fixed; z-index: 30; width: 5px; height: 5px; border-radius: 50%; pointer-events: none; background: #ffb13a; box-shadow: 0 0 8px 2px rgba(255,140,30,.8); animation: zb-ember 1.5s ease-out forwards; }
  @keyframes zb-ember { to { transform: translate(var(--dx), -140px); opacity: 0; } }
  .zb-flyby { position: fixed; z-index: 30; left: 0; top: 30vh; width: 220px; pointer-events: none; animation: zb-flyby 3.2s cubic-bezier(.45,.05,.55,.95) forwards; }
  @keyframes zb-flyby { from { transform: translate(-260px, 30vh) rotate(-12deg); } to { transform: translate(calc(100vw + 40px), -40vh) rotate(-24deg); } }
  html.zb-matrix { filter: sepia(1) hue-rotate(65deg) saturate(3.2) brightness(.92); }
  .zb-msg.zb-embed { padding: 0; overflow: hidden; }
  .zb-drop { position: fixed; z-index: 2147483000; top: -14px; width: 9px; height: 13px; border-radius: 2px; pointer-events: none; animation: zb-drop 2.4s cubic-bezier(.3,.1,.6,1) forwards; }
  @keyframes zb-drop { to { transform: translate(var(--dx), 106vh) rotate(var(--r)); } }
  .zb-bsod { position: fixed; inset: 0; z-index: 2147483600; background: #0a6fd8; color: #fff; display: flex; align-items: center; cursor: pointer; font: 400 clamp(16px, 2.2vw, 24px)/1.45 'Segoe UI', system-ui, sans-serif; }
  .zb-bsod-in { max-width: 820px; padding: 0 8vw; }
  .zb-bsod-face { font-size: clamp(80px, 12vw, 150px); line-height: 1; margin-bottom: .3em; }
  .zb-bsod p { margin: 0 0 1em; } .zb-bsod-s { font-size: .7em; opacity: .9; }
  html.zb-ludicrous .zb-pw-dock { filter: drop-shadow(0 0 14px rgba(255,70,70,.9)); }
  .zb-msg.zb-card { padding: 12px 14px; }
  html.zb-saying, html.zb-saying body { overscroll-behavior: none; -webkit-user-select: none; user-select: none; }
  .zb-card-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  .zb-card-row a { font: 600 13px/1 system-ui, sans-serif; padding: 8px 12px; border-radius: 6px; text-decoration: none; background: rgba(255,255,255,.9); color: #1a2a3a; border: 1px solid rgba(0,0,0,.12); }
  .zb-msg.zb-tip { background: #fff8c4; color: #2a2500; border: 1px solid #d8c75a; border-radius: 10px; }
  .zb-msg.zb-zoogle { background: #fff; color: #202124; text-align: center; }
  .zb-zg-logo { font: 800 28px/1 system-ui, sans-serif; letter-spacing: -.5px; }
  .zb-zg-logo b:nth-child(1), .zb-zg-logo b:nth-child(4) { color: #4285f4; } .zb-zg-logo b:nth-child(2), .zb-zg-logo b:nth-child(6) { color: #ea4335; } .zb-zg-logo b:nth-child(3) { color: #fbbc05; } .zb-zg-logo b:nth-child(5) { color: #34a853; }
  .zb-zg-box { margin: 10px auto 0; padding: 8px 14px; border: 1px solid #dfe1e5; border-radius: 22px; box-shadow: 0 1px 6px rgba(32,33,36,.18); text-align: left; font: 15px system-ui, sans-serif; }
  .zb-msg.zb-zoogle .zb-card-row { justify-content: center; } .zb-msg.zb-zoogle .zb-card-row a { background: #f8f9fa; color: #3c4043; border-color: #f8f9fa; }
  .zb-msg.zb-flix { background: #141414; color: #fff; }
  .zb-fx-k { font: 700 11px/1 system-ui, sans-serif; letter-spacing: .14em; text-transform: uppercase; color: #e50914; }
  .zb-fx-t { font: 800 20px/1.2 system-ui, sans-serif; margin: 6px 0 4px; } .zb-fx-m { font: 12px/1.3 system-ui, sans-serif; color: #b3b3b3; }
  .zb-msg.zb-flix .zb-card-row a { background: #fff; color: #000; border: 0; }
  .zb-msg.zb-embed iframe { display: block; width: 100%; border: 0; }`;
  document.head.appendChild(eggCss);

  let chat = null;
  if (CHAT) chat = buildChat();
  function buildChat() {
    const el = document.createElement('div');
    el.className = 'zb-chat zb-glass'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Chat with Zoltbot'); el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="zb-chat-head"><div><strong>Zoltbot</strong><span>Zolton’s sidekick robot</span></div><button class="zb-chat-x" type="button" aria-label="Close chat">×</button></div>' +
      '<div class="zb-chat-log" aria-live="polite"></div><div class="zb-chips"></div>' +
      '<form class="zb-chat-form"><label for="zb-chat-in" style="position:absolute;left:-9999px">Message Zoltbot</label><input id="zb-chat-in" type="text" autocomplete="off" placeholder="Ask Zoltbot…" maxlength="500"><button type="submit">Send</button></form>';
    if (skyGlass) { el.classList.add('zb-on-sky'); el.setAttribute('data-zb-glass', ''); el.setAttribute('data-zb-radius', '28'); }
    LAYER.appendChild(el);
    const log = el.querySelector('.zb-chat-log'), chips = el.querySelector('.zb-chips'), f = el.querySelector('form'), inp = el.querySelector('input');
    const history = [];
    let greeted = false;
    bus.chatInput = inp; bus.chatLog = log;
    inp.addEventListener('input', () => { bus.chatKey = performance.now() / 1000; });
    let typingEl = null;
    const showTyping = () => { if (typingEl) return; typingEl = document.createElement('div'); typingEl.className = 'zb-msg bot typing'; typingEl.setAttribute('aria-label', 'Zoltbot is typing'); typingEl.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(typingEl); log.scrollTop = log.scrollHeight; bus.thinking = true; };
    const hideTyping = () => { if (typingEl) { typingEl.remove(); typingEl = null; } bus.thinking = false; };
    const say = (text, who, priv) => { if (who === 'bot') hideTyping(); const m = document.createElement('div'); m.className = 'zb-msg ' + who; m.textContent = text; log.appendChild(m); log.scrollTop = log.scrollHeight; if (who === 'bot') { if (!priv) history.push({ role: 'assistant', content: text }); bus.talkUntil = performance.now() / 1000 + Math.min(2.4, 0.4 + text.length * 0.03); } };
    const setChips = (list) => { chips.innerHTML = ''; list.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.className = 'zb-chip'; b.textContent = t; b.onclick = () => send(t); chips.appendChild(b); }); };
    // Keep the whole panel (and its Send button) inside the viewport: right of the card if it fits, else left of it,
    // else pinned to the right edge; shrink before it ever runs off the bottom, leaving room for the footer.
    function place() {
      if (innerWidth < 820) return;
      if (CONTACT) {   // contact: a corner panel, bottom right, whatever the scroll
        // sit above the light/dark button (bottom right) so it stays visible and clickable
        const tg = document.querySelector('.theme_toggle'), tr = tg && tg.getClientRects().length ? tg.getBoundingClientRect() : null;   // (fixed elements have no offsetParent)
        const gap = tr && tr.right > innerWidth - 24 - (el.offsetWidth || 340) && tr.top > innerHeight * 0.5 ? innerHeight - tr.top + 14 : 24;
        const W = el.offsetWidth || 340, h = Math.min(480, innerHeight - 216 - gap);
        el.style.left = (innerWidth - 24 - W) + 'px'; el.style.top = (innerHeight - gap - h) + 'px'; el.style.height = h + 'px'; return;
      }
      const r = card.getBoundingClientRect(), W = el.offsetWidth || 340, M = 16, FOOT = 56;
      let left = r.right + 40;
      if (left + W > innerWidth - M) left = (r.left - 40 - W >= M) ? r.left - 40 - W : innerWidth - M - W;
      let top = Math.max(250, Math.round(r.top + 60));
      let h = Math.min(460, innerHeight - top - FOOT);
      if (h < 280) { h = Math.max(240, Math.min(460, innerHeight - 200 - FOOT)); top = Math.max(110, innerHeight - FOOT - h); }
      el.style.left = Math.round(Math.max(M, left)) + 'px';
      el.style.top = Math.round(top) + 'px';
      el.style.height = Math.round(Math.min(h, innerHeight - top - M)) + 'px';
    }
    function open(reason) {
      bus.chatOpen = true; place(); el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
      if (bubble) bubble.classList.remove('on');
      if (reason === 'wrong') {
        if (innerWidth < 820) el.classList.add('zb-peek');   // phone: a short card that leaves the password field visible
        greeted = true; bus.mood = 'curious'; bus.moodUntil = performance.now() / 1000 + 2;
        setTimeout(() => { say(history.length ? 'Still no luck with the password? I can help.' : 'Hmm, that password didn’t work' + (PAGE ? ' for ' + PAGE : '') + '. Need access? Have a question? I’m Zoltbot, Zolton’s sidekick robot, and I can help.', 'bot'); setChips(['Request access', 'I have a question', 'I’ll try again']); }, 250);
        return;   // leave focus on the password field so they can retry
      }
      if (reason === 'request' && !CONTACT) {   // the "Request access" chip: straight into the questions for this case study
        greeted = true;
        if (astep < 0) setTimeout(startAccess, 250);
        setTimeout(() => inp.focus(), 320);
        return;
      }
      if (!greeted && CONTACT && bus.greet) { greeted = true; setTimeout(() => bus.greet(say, setChips), 250); }
      else if (!greeted && CONTACT) { greeted = true; setTimeout(() => { say('Hi! I’m Zoltbot, Zolton’s sidekick robot. Got a role for Zolton, a question, or a message? I can pass it on, or tell you about him and his work.', 'bot'); setChips(['Tell Zolton about the role', 'Send Zolton a message', 'What does he work on?']); }, 250); }
      if (!greeted) { greeted = true; setTimeout(() => { say('Hi! I’m Zoltbot, Zolton’s sidekick robot. ' + (PAGE ? PAGE + ' is a password-protected page.' : 'This part of the site is password-protected.') + ' Need access? Have a question? I can tell you about Zolton’s work, or help you ask him for access.', 'bot'); setChips(['Request access', 'What’s behind the password?', 'Who is Zolton?']); }, 250); }
      setTimeout(() => inp.focus(), 320);
    }
    function close() { stopRickroll(); bus.chatOpen = false; el.classList.remove('open', 'zb-peek'); el.setAttribute('aria-hidden', 'true'); dock.focus(); }
    el.querySelector('.zb-chat-x').onclick = close;
    el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    addEventListener('resize', () => { if (bus.chatOpen) place(); });
    f.addEventListener('submit', e => { e.preventDefault(); const t = inp.value.trim(); if (t) { inp.value = ''; send(t); } });

    inp.addEventListener('focus', () => el.classList.remove('zb-peek'));
    // Easter egg: type "rickroll" and he plays the official video (YouTube embed, so the music stays YouTube's) and dances to it.
    let rrMsg = null;
    function stopRickroll() { if (rrMsg) { rrMsg.remove(); rrMsg = null; } bus.danceUntil = 0; dock.classList.remove('zb-dancing'); }
    function rickroll() {
      stopRickroll();
      rrMsg = document.createElement('div'); rrMsg.className = 'zb-msg bot zb-rr';
      const fr = document.createElement('iframe');
      fr.src = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&playsinline=1&rel=0';
      fr.title = 'Rick Astley, Never Gonna Give You Up (official video)';
      fr.allow = 'autoplay; encrypted-media; picture-in-picture'; fr.allowFullscreen = true;
      rrMsg.appendChild(fr); log.appendChild(rrMsg);   // created inside the Send click, so the browser lets it play with sound
      say('You asked for it. Dance break! ♪', 'bot', true);
      bus.danceUntil = performance.now() / 1000 + 214; dock.classList.add('zb-dancing');
      setChips(['Stop the music']); log.scrollTop = log.scrollHeight;
    }
    async function send(text) {
      if (bus.onSend && bus.onSend(text, say, setChips)) return;
      if (/^I’ll try again$/.test(text) && el.classList.contains('zb-peek')) { close(); if (input) input.focus(); return; }
      if (/\brick\s*-?\s*roll(ed|ing)?\b/i.test(text)) { el.classList.remove('zb-peek'); say(text, 'me', true); setChips([]); rickroll(); return; }
      const egg = eggFor(text);
      if (egg) { el.classList.remove('zb-peek'); say(text, 'me', true); setChips([]); playEgg(egg, eggCtx); return; }
      if (performance.now() < guessUntil && !/\?/.test(text) && text.trim().split(/\s+/).length <= 5) {   // just asked for a hint: a short miss is a guess
        guessUntil = 0; el.classList.remove('zb-peek'); say(text, 'me', true); say('Nice try, keep digging. 🥚', 'bot', true); bus.shakeReq = true; setChips(['Easter eggs']); return; }
      if (text === 'Stop the music' && rrMsg) { say(text, 'me', true); stopRickroll(); say('Okay, okay. Back to business. What would you like to know about Zolton?', 'bot', true); setChips(CONTACT ? ['Tell Zolton about the role', 'Send Zolton a message'] : ['Who is Zolton?']); return; }
      el.classList.remove('zb-peek');
      say(text, 'me'); if (astep < 0) history.push({ role: 'user', content: text }); setChips([]);
      setTimeout(showTyping, 200);
      await wait((900 + Math.min(900, text.length * 12)) * (performance.now() / 1000 < bus.fastUntil ? 0.25 : 1));   // after "coffee" he answers fast
      if (!(await treeReply(text))) await offTrack();
      hideTyping();
    }
    const post = async (body) => {
      const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
      return r.json();
    };
    function aiLeft() {   // AI answers left today in this browser (window.ZB_AI_REPLIES, default 100); the server has its own cap too
      const max = window.ZB_AI_REPLIES != null && isFinite(window.ZB_AI_REPLIES) ? +window.ZB_AI_REPLIES : 100;
      let used = 0; try { used = +localStorage.getItem('zbAI:' + new Date().toISOString().slice(0, 10)) || 0; } catch (e) {}
      return used < max;
    }
    // Off the tree: ask the model (live), or say what the live version would do (preview).
    async function offTrack() {
      if (!ENDPOINT) {
        say('Good question. I don’t know that one yet, but I can pass it to Zolton.', 'bot');
        if (!MAILTO) say('In the live version I’ll answer this with AI. For this preview, try the buttons.', 'note');
        setChips(CONTACT ? [ASK, 'Who is Zolton?'] : ['Request access', 'What’s behind the password?']); return;
      }
      // AI answers a day (window.ZB_AI_REPLIES, default 100, set in Draft Controls); the server has its own cap too.
      // As they run out he steers back to the script, and after the last one he only offers the scripted paths.
      const max = window.ZB_AI_REPLIES != null && isFinite(window.ZB_AI_REPLIES) ? +window.ZB_AI_REPLIES : 100;
      const dayKey = 'zbAI:' + new Date().toISOString().slice(0, 10); let used = 0; try { used = +localStorage.getItem(dayKey) || 0; } catch (e) {}
      if (used >= max) {
        say('That’s a great one for Zolton himself. Want me to pass it on? I can also tell you about his work.', 'bot');
        setChips(CONTACT ? [ASK, 'Tell Zolton about the role', 'What does he work on?'] : ['Request access', 'What’s behind the password?']); return;
      }
      try {
        const j = await post({ type: 'chat', messages: history.slice(-12), page: CONTACT ? (location.pathname === '/' ? 'Work page contact' : 'Contact') : (PAGE || protPath) });
        try { localStorage.setItem(dayKey, String(used + 1)); } catch (e) {}
        say(j.reply || 'Hmm, I lost my signal for a second. Try asking again?', 'bot');
        const left = Math.min(max - used - 1, j.left != null ? j.left : 99);
        const back = CONTACT ? [ASK, 'Tell Zolton about the role', 'What does he work on?'] : ['Request access', 'What’s behind the password?', 'Who is Zolton?'];
        setChips(left <= 2 ? back : (Array.isArray(j.chips) && j.chips.length ? j.chips.slice(0, 3) : back));
      } catch (err) { say('Hmm, I lost my signal for a second. I can still send Zolton a ' + (CONTACT ? 'message' : 'request') + ' for you.', 'bot'); setChips([ASK]); }
    }
    // The scripted tree from the Zoltbot Brief. Returns false when the message is off the tree.
    const QS = ['What’s your name?', 'What company or team are you with?', 'What’s your role? For example, recruiter, hiring manager or designer.', CONTACT ? 'What would you like to talk to Zolton about? A job link is welcome.' : 'Is this about a specific role or project? A job link is welcome.', 'What’s the best email to reach you?', CONTACT ? 'Anything else Zolton should know? (Optional, or say “skip”.)' : 'Anything you’d like Zolton to show you first? (Optional, or say “skip”.)'];
    const ASK = CONTACT ? 'Send Zolton a message' : 'Request access';
    let step = -1; const answers = [];
    let pending = null, pwAsk = false, lastFlow = '';
    // Role intake (contact mode): scripted, so it costs nothing. Any question can be skipped.
    const RQ = ['Exciting! What’s the role title and level?', 'What company and team is it with?', 'Full-time or contract? And remote, hybrid or on-site?',
      'How would you describe the team culture?', 'Who would Zolton report to, and who’s the CEO?', 'What’s the pay range? Totally fine to skip.',
      'What’s the timeline for filling it?', 'Got a link to the job posting? (Or say “skip”.)', 'And your name?', 'What’s the best email for Zolton to reply to?'];
    const RL = ['Role', 'Company and team', 'Type and location', 'Team culture', 'Reports to / CEO', 'Pay range', 'Timeline', 'Job link'];
    let rstep = -1; const ra = []; let sideQs = 0;   // side questions asked in a row during a flow
    // Access request (password pages): one short question at a time, tied to this case study; sent to Zolton when done.
    // Zolton decides whether to share the password; Zoltbot never has it.
    const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
    const AQ = ['First, what’s your name?', 'What’s the best email to reach you?', 'What company or team are you with?',
      'And your role there?', 'How did you find Zolton’s site?', 'Last one: what are you most interested in seeing? (Optional, or say “skip”.)'];
    const AQ_CHIPS = [[], [], ['Skip'], ['Recruiter', 'Hiring manager', 'Designer', 'Skip'], ['LinkedIn', 'Google', 'A referral', 'A job application', 'Skip'], ['Skip']];
    const AL = ['Name', 'Email', 'Company', 'Role', 'Found the site via', 'Interested in'];
    let astep = -1; const aa = [];
    const firstName = n => (n || '').trim().split(/\s+/)[0];
    function startAccess() {
      astep = 0; aa.length = 0; pending = null; rstep = -1; step = -1;
      track('request_access_started');
      say('Happy to help you get into “' + CASE + '”. I’ll ask a few quick questions, one at a time, and send them to Zolton.', 'bot');
      say('Your info is only used so Zolton can reply to you.', 'note');
      say(AQ[0], 'bot'); setChips(AQ_CHIPS[0]);
    }
    const sayLink = (text, href, onClick) => {
      const a = document.createElement('a'); a.className = 'zb-msg-link'; a.href = href; a.textContent = text;
      if (onClick) a.addEventListener('click', onClick);
      log.appendChild(a); log.scrollTop = log.scrollHeight; return a;
    };
    // what an Easter egg can do in the chat
    const eggCtx = {
      note: m => say(m, 'note', true),
      card: (cls, html, links) => {   // a small styled card in the chat (fixed markup only, never visitor text)
        const m = document.createElement('div'); m.className = 'zb-msg bot zb-card ' + cls; m.innerHTML = html;
        if (links && links.length) { const row = document.createElement('div'); row.className = 'zb-card-row'; links.forEach(([t, h]) => { const a = document.createElement('a'); a.href = h; a.textContent = t; if (/^https?:/.test(h)) { a.target = '_blank'; a.rel = 'noopener'; } row.appendChild(a); }); m.appendChild(row); }
        log.appendChild(m); log.scrollTop = log.scrollHeight; bus.talkUntil = performance.now() / 1000 + 1.2; return m; },
      say: m => say(m, 'bot', true), later: (ms, fn) => setTimeout(fn, ms), chips: setChips, link: (t, h) => sayLink(t, h),
      embed: (src, title, h) => { const m = document.createElement('div'); m.className = 'zb-msg bot zb-embed'; const fr = document.createElement('iframe'); fr.src = src; fr.title = title; fr.height = h || 200; fr.loading = 'lazy'; fr.allow = 'autoplay; encrypted-media'; m.appendChild(fr); log.appendChild(m); log.scrollTop = log.scrollHeight; },
      undo: () => { const bots = Array.from(log.querySelectorAll('.zb-msg.bot:not(.typing), .zb-msg-link')); const last = bots[bots.length - 1]; if (!last) return false; last.remove(); for (let i = history.length - 1; i >= 0; i--) if (history[i].role === 'assistant') { history.splice(i, 1); break; } return true; }
    };
    function accessEmail(r) {
      const lines = AL.map((l, i) => '• ' + l + ': ' + (aa[i] || '—'));
      const body = 'Hi Zolton,\n\nI’d like the password for “' + CASE + '” (' + r.url + ').\n\n' + lines.join('\n') + '\n\nRequested ' + r.when + '\n';
      return 'mailto:' + MAILTO + '?subject=' + encodeURIComponent('Access request: ' + CASE + ' — ' + r.name + (r.company ? ' (' + r.company + ')' : '')) + '&body=' + encodeURIComponent(body);
    }
    async function submitAccess() {
      const now = new Date();
      const r = { kind: 'access', page: CASE, pagePath: protPath, url: location.origin + protPath, name: aa[0], email: aa[1], company: aa[2] || '', role: aa[3] || '',
        found: aa[4] || '', interest: aa[5] || '', about: 'Access to ' + CASE, wantsToSee: aa[5] || '', at: now.toISOString(),
        when: now.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) };
      showTyping();
      let delivered = false, dup = false;
      if (ENDPOINT) {
        try { const j = await post({ type: 'request', request: r, page: protPath }); delivered = !!(j && j.ok && j.delivered > 0); }
        catch (err) { dup = err.status === 429; }
      }
      hideTyping();
      if (delivered) {
        track('request_access_submitted', { method: 'notify' });
        bus.mood = 'happy'; bus.moodUntil = performance.now() / 1000 + 1.6; bus.hopReq = true;
        say('Done! Your request for “' + CASE + '” is on its way to Zolton. He’ll follow up at ' + r.email + '.', 'bot', true);
        setChips(['What’s behind the password?', 'Who is Zolton?']); log.scrollTop = log.scrollHeight; return;
      }
      if (dup) { say('Looks like you already sent Zolton a request today, so he has it and will follow up.', 'bot'); setChips(['Who is Zolton?']); return; }
      if (!MAILTO) { say('Thanks! That’s everything Zolton needs.', 'bot'); say('Preview only: nothing was sent.', 'note'); setChips(['Who is Zolton?']); return; }
      // No send backend (or it couldn't deliver): hand the request to their email app, all filled in.
      say('Last step: send it from your email app. Everything’s filled in, including which case study you’d like.', 'bot', true);
      sayLink('Email my request to Zolton', accessEmail(r), () => {
        track('request_access_submitted', { method: 'email' });
        setTimeout(() => { say('Thanks! Once that email’s sent, Zolton will follow up with you.', 'bot'); setChips(['Who is Zolton?']); }, 600);
      });
      setChips([]); log.scrollTop = log.scrollHeight;
    }
    const isSkip = t => /^(skip( this( one)?)?|pass|no|nope|n\/?a|none|not sure|prefer not( to say)?|rather not( say)?|-)$/i.test(t.trim());
    async function treeReply(text) {
      const t = text.toLowerCase().trim();
      // ---- During the question flows (a role, a message, a password request) ----
      const inFlow = rstep >= 0 || step >= 0 || astep >= 0;
      if (inFlow && /^(stop( the questions)?|cancel|never ?mind|quit|exit|forget it|no thanks)\b/.test(t)) {
        const wasRole = rstep >= 0 || astep >= 0; rstep = -1; step = -1; astep = -1; pending = null;
        say('No problem, I’ve dropped that' + (wasRole ? ' and nothing was sent' : '') + '. What else can I do for you?', 'bot');
        setChips(CONTACT ? ['Tell Zolton about the role', 'Send Zolton a message', 'What does he work on?'] : ['Request access', 'Who is Zolton?']); return true;
      }
      // a question or a request mid-flow isn't an answer: answer it (AI or script), then pick the questions back up
      const offTopic = inFlow && !isSkip(text) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim()) &&
        (/\?\s*$/.test(text) || /^(who|what|why|how|are you|can you|could you|do you|does he|did he|is he|will you|would you|tell me|show me|sing|rap|bust|write|make|give me|say|joke)\b/.test(t));
      if (offTopic) {
        const sr = rstep, ss = step, sa = astep; rstep = -1; step = -1; astep = -1;
        if (sa >= 0) history.push({ role: 'user', content: text });   // a question, not an answer: fine for the AI to see
        const handled = await treeReply(text);
        if (rstep < 0 && step < 0 && astep < 0) {   // (unless that started a new flow)
          if (!handled) await offTrack();
          if (++sideQs >= 2) {   // they'd rather ask than answer: park the questions instead of repeating them
            sideQs = 0; pending = null;
            await wait(600);
            say('I’ll set those questions aside. Pick them back up any time.', 'bot');
            setChips(sa >= 0 ? ['Request access', 'Who is Zolton?'] : sr >= 0 ? ['Tell Zolton about the role', 'What does he work on?'] : [ASK, 'What does he work on?']);
          } else {
            rstep = sr; step = ss; astep = sa;
            await wait(600);
            say('Back to it: ' + (sa >= 0 ? AQ[sa] : sr >= 0 ? RQ[sr] : QS[ss]), 'bot'); setChips(sa >= 0 ? AQ_CHIPS[sa].concat(['Stop the questions']) : ['Skip this one', 'Stop the questions']);
          }
        }
        return true;
      }
      if (inFlow) sideQs = 0;   // a real answer to the flow's question
      if (astep >= 0) {
        const v = text.trim(), skipped = isSkip(v);
        if (astep === 0 && (skipped || !v)) { say('I need a name so Zolton knows who’s asking. What should I call you?', 'bot'); return true; }
        if (astep === 1 && !EMAIL.test(v)) { say('That email doesn’t look quite right. Mind checking it? Something like name@company.com.', 'bot'); return true; }
        aa[astep] = skipped ? '' : v.slice(0, 300); astep++;
        if (astep < AQ.length) {
          say(astep === 1 ? 'Thanks, ' + firstName(aa[0]) + '! ' + AQ[1] : (skipped ? 'No worries. ' : '') + AQ[astep], 'bot', astep === 1);
          setChips(AQ_CHIPS[astep]); return true;
        }
        astep = -1; await submitAccess(); return true;
      }
      if (rstep >= 0) {
        if (rstep === 9 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim())) { say('That email doesn’t look quite right. Mind checking it?', 'bot'); return true; }
        if (rstep === 8 && isSkip(text)) { say('I need a name so Zolton knows who to thank. What should I call you?', 'bot'); return true; }
        const skipped = isSkip(text); ra[rstep] = skipped ? '' : text.trim(); rstep++;
        if (rstep < RQ.length) { say((skipped ? (rstep === 6 ? 'No problem at all. ' : 'No worries. ') : '') + RQ[rstep], 'bot'); return true; }
        rstep = -1;
        const lines = RL.map((l, i) => ra[i] ? '• ' + l + ': ' + ra[i] : '').filter(Boolean);
        pending = { kind: 'contact', page: 'Role', name: ra[8], company: ra[1] || '', role: ra[0] || 'a role', about: 'A role for Zolton' + (ra[0] ? ': ' + ra[0] : ''), email: ra[9], wantsToSee: '', details: lines.join('\n') };
        say('Zolton makes a huge positive impact everywhere he goes, so this could be a great fit. ' + (MAILTO ? 'Here’s the email I’ll write to Zolton for you:\n' : 'Here’s what I’ll send Zolton:\n') + lines.join('\n') + '\n• From: ' + ra[8] + ' (' + ra[9] + ')\n\n' + (MAILTO ? 'Open it in your email?' : 'Send it?'), 'bot');
        setChips(['Yes, send it', 'Start over']); return true;
      }
      if (step >= 0) {
        if (pwAsk && step === 3) { answers[3] = 'I’d like the password to see Zolton’s selected work.'; step = 4; }
        if (step === 4 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim())) { say('That email doesn’t look quite right. Mind checking it?', 'bot'); return true; }
        answers[step] = text; step++;
        if (pwAsk && step === 3) { answers[3] = 'I’d like the password to see Zolton’s selected work.'; step = 4; }
        if (step < QS.length) { say(QS[step], 'bot'); return true; }
        step = -1;
        pending = { kind: CONTACT ? 'contact' : 'access', page: CONTACT ? 'Contact' : (PAGE || protPath), name: answers[0], company: answers[1], role: answers[2], about: answers[3], email: answers[4], wantsToSee: answers[5] && !/^skip$/i.test(answers[5]) ? answers[5] : '' };
        say((MAILTO ? 'Here’s the email I’ll write to Zolton for you:\n' : 'Here’s what I’ll send Zolton:\n') + (PAGE ? '• Access to: ' + PAGE + '\n' : '') + '• ' + pending.name + ', ' + pending.role + ' at ' + pending.company + '\n• About: ' + pending.about + '\n• Email: ' + pending.email + (pending.wantsToSee ? (CONTACT ? '\n• Also: ' : '\n• Wants to see: ') + pending.wantsToSee : '') + '\n\n' + (MAILTO ? 'Open it in your email?' : 'Send it?'), 'bot');
        setChips(['Yes, send it', 'Start over']); return true;
      }
      if (/^i’ll try again$/.test(t)) { say('Go for it. I’ll be right here if you need me.', 'bot'); setChips(['Request access']); if (input) input.focus(); return true; }
      if (/^i have a question$/.test(t)) { say('Ask away! I can tell you about Zolton, his work, or how to get access.', 'bot'); setChips(['What’s behind the password?', 'Who is Zolton?', 'Request access']); inp.focus(); return true; }
      if (/^yes,? send it$/.test(t) && pending) {
        if (ENDPOINT && MAILTO) post({ type: 'request', request: pending, page: location.pathname }).catch(function () {});   // a copy for the log; the email is what reaches him
        else if (ENDPOINT) {
          try { await post({ type: 'request', request: pending, page: location.pathname }); }
          catch (err) {
            if (err.status === 429) { pending = null; say('Looks like you already sent Zolton a request today, so he has it. Anything else I can help with?', 'bot'); setChips(['Who is Zolton?']); return true; }
            say('Hmm, that didn’t go through. Mind trying again in a minute?', 'bot'); setChips(['Yes, send it', 'Start over']); return true;
          }
        }
        if (MAILTO) {
          const p = pending, access = !CONTACT;   // password pages: an access request for that case study
          const body = 'Hi Zolton,\n\n' + (access ? 'I’d like the password for ' + (PAGE || 'your case study') + '.\n\n' : '') + p.about + (p.details ? '\n\n' + p.details : '') + (p.wantsToSee ? '\n\n' + (access ? 'Hoping to see: ' : '') + p.wantsToSee : '') + '\n\n' + p.name + (p.page === 'Role' ? '' : '\n' + p.role + ', ' + p.company) + '\n' + p.email;
          const subject = access ? 'Password request' + (PAGE ? ' for ' + PAGE : '') + ' from ' + p.name : 'Hello from ' + p.name + (p.company ? ' (' + p.company + ')' : '');
          location.href = 'mailto:' + MAILTO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
          pending = null; bus.mood = 'happy'; bus.moodUntil = performance.now() / 1000 + 1.4;
          say('I’ve opened an email to Zolton with that filled in. Just hit send. If nothing opened, write to ' + MAILTO + '.', 'bot');
          setChips(['What does he work on?']); return true;
        }
        pending = null; bus.mood = 'happy'; bus.moodUntil = performance.now() / 1000 + 1.4;
        say('Done! I’ve sent that to Zolton. He’ll reply to the email you gave me.', 'bot');
        if (!ENDPOINT) say('Preview only: nothing was actually sent.', 'note');
        setChips(CONTACT ? ['What does he work on?'] : ['Who is Zolton?']); return true;
      }
      const asks = /\?\s*$/.test(text) || /^(who|what|why|how|is|are|does|do|can|could|would|will|should)\b/.test(t);   // a question, not an intent
      if (CONTACT && (/^tell zolton about (the|a) role$|^i have a role/.test(t) || (/^start over$/.test(t) && lastFlow === 'role') || (/\b(i|we)('re|’re| are| am)? (hiring|recruiting)\b|\b(i|we) (have|’ve got|'ve got|got) (an? )?(role|position|job|opening|opportunity)\b|\b(role|position|job|opening|opportunity) (for him|for zolton)\b/.test(t) && !asks && step < 0))) {
        lastFlow = 'role'; rstep = 0; ra.length = 0; pending = null; say(RQ[0], 'bot'); setChips([]); return true;
      }
      if (CONTACT && /^ask zolton for the password$|\bpassword\b/.test(t)) {
        lastFlow = 'message'; pwAsk = true; step = 0; answers.length = 0; pending = null; say('Happy to! I’ll ask Zolton to send you the password. A few quick questions first. ' + QS[0], 'bot'); return true;
      }
      if (CONTACT && (/^(start over|send zolton a message)$/.test(t) || (/\b(message|contact|reach|email him|talk to (him|zolton)|get in touch)\b/.test(t) && !asks))) {
        lastFlow = 'message'; pwAsk = false; step = 0; answers.length = 0; pending = null; say('Great, a few quick questions so Zolton knows who’s writing. ' + QS[0], 'bot'); return true;
      }
      // ---- AI first: with the backend on and answers left today, free-form messages go to the model (it knows his facts).
      // Scripted replies below still answer the chip buttons exactly, and a few things always stay scripted (privacy, pay, resume, goodbyes).
      const CHIPS = /^(what does he work on\?|what’s behind the password\?|what’s he like outside work\?|who is zolton\?|what software does he use\?|what are his skills\?|how does he use ai\?)$/;
      const FIXED = /\b(where (is|does) he (live|based)|based (in|out of)|location|located|remote|on-?site|hybrid|relocat\w*|notice|how soon|when can he|start date|address|phone( number)?|(his|your|cell) number|city|neighbou?rhood|hourly rate|day rate|rates|salary|pay range|compensation|resume|cv|linkedin (profile|page|url|link))\b|^(thanks?|thank you|thx|ty|cheers|bye|goodbye|see ya|later|cya)\b/;
      const ACCESS = !CONTACT && !/behind/.test(t) && /^(start over|request access)$|\b(request|access|let me in|get in)\b|\bpassword\b/.test(t) && !asks;   // password pages: access requests stay scripted
      if (ENDPOINT && aiLeft() && !CHIPS.test(t) && !FIXED.test(t) && !ACCESS) return false;
      if (CONTACT && /^what does he work on\?$|\b(work on|case stud|portfolio|projects?|behind)\b/.test(t)) { say('Product design with lots of motion, 3D for the web and design systems. “Bringing Gold to Wells Fargo” makes the case for rendering material in 3D, “Drawing One Cohesive System” is an icon system built on grids and rules, and “A Teaching Machine” guides people through an ATM’s hardest moments. He has a lot more to show. I can have Zolton send you the password.', 'bot'); setChips(['Ask Zolton for the password', 'Tell Zolton about the role', 'Who is Zolton?']); return true; }
      if (!CONTACT && !/behind/.test(t) && /^(start over|request access)$|\b(request|access|let me in|get in)\b|\bpassword\b/.test(t)) {
        if (/password/.test(t) && !/request|access/.test(t)) { say('I don’t have the password, and that’s on purpose. But I can send Zolton a request right now.', 'bot'); await wait(700); }
        startAccess(); return true;
      }
      if (/^what’s behind the password\?$|\b(behind|case stud|portfolio)\b/.test(t)) { say('Three case studies: “Bringing Gold to Wells Fargo” (motion, material and rendering it in 3D), “Drawing One Cohesive System” (an icon system built on grids and rules) and “A Teaching Machine” (an ATM that guides people through its hardest moments). He has a lot more to show, too.', 'bot'); setChips(['Request access', 'Who is Zolton?']); return true; }
      if (/^what’s he like outside work\?$|\b(hobb\w*|outside (of )?work|fun facts?|free time|for fun|cats?|ziggy|f45|3d print\w*|hoa)\b/.test(t)) {
        say('Outside work Zolton makes art, 3D prints, tinkers with all kinds of tech and trains at F45. His cat Ziggy supervises. He also runs his HOA’s board, and he got EV chargers set up for multiple units.', 'bot');
        setChips(CONTACT ? ['Tell Zolton about the role', 'What does he work on?'] : ['Request access', 'Who is Zolton?']); return true;
      }
      if (/^who is zolton\?$|^(who is (he|zolton)|tell me about (him|zolton))/.test(t)) { say('Zolton is a senior product designer who has been doing paid design work since 2004, with Wells Fargo, Google and Apple Retail on his list, plus Best Buy and FITLAB. He specializes in motion design, 3D for the web and design systems, and he prototypes in code with AI in his workflow.', 'bot'); setChips(CONTACT ? ['What’s he like outside work?', 'What does he work on?', ASK] : ['Request access', 'What’s behind the password?']); return true; }
      // ---- More scripted answers (no AI used). Facts only from what Zolton approved; never location, contact details or pay. ----
      const more = CONTACT ? ['Tell Zolton about the role', 'Send Zolton a message'] : ['Request access', 'Who is Zolton?'];
      const reply = (msg, chips) => { say(msg, 'bot'); setChips(chips || more); return true; };
      if (/\b(is|was) (he|zolton) (any )?(good|great|legit|talented|worth it|the real deal)\b|\bshould (i|we) hire\b|\bwhy (should (i|we) )?hire\b/.test(t))
        return reply('Honestly? He’s the real deal. Designing professionally since 2004, from Google Glass to Wells Fargo, and he makes a huge positive impact everywhere he goes. I’m biased, but I’m also right.', CONTACT ? ['Tell Zolton about the role', 'What does he work on?'] : more);
      if (/\b(who are you|what are you|your name|are you (a |an )?(bot|robot|ai|human|real))\b/.test(t))
        return reply('I’m Zoltbot, Zolton’s sidekick robot and his biggest fan. I answer quick questions about him and pass messages, roles and password requests straight to him.');
      if (/\b(what can you do|help|options|menu|how does this work)\b/.test(t))
        return reply(CONTACT ? 'I can tell you about Zolton’s work, skills and experience, take down a role for him, or pass him a message. Want to start with one?' : 'I can tell you about Zolton and what’s behind this password, or send him a request for access.', CONTACT ? ['Tell Zolton about the role', 'What does he work on?', 'Send Zolton a message'] : ['Request access', 'What’s behind the password?']);
      if (/\b(skills?|specialt\w*|strengths?|good at|expertise|what (can|does) (he|zolton) do)\b/.test(t))
        return reply('Product design, UX and UI, motion and animation, 3D for the web, design systems, illustration and storytelling. He also prototypes in code and builds AI agent workflows.', CONTACT ? ['What software does he use?', 'Tell Zolton about the role'] : more);
      if (/\b(software|tools?|stack|figma|after effects|adobe|lottie|blender|three\.?js|spline|webflow|comfy\w*|claude)\b/.test(t))
        return reply('Figma, Adobe Creative Cloud (After Effects, Illustrator, Photoshop), Lottie, Blender, three.js, Spline, Webflow, Claude Code and ComfyUI.', CONTACT ? ['How does he use AI?', 'Tell Zolton about the role'] : more);
      if (/\b(ai|a\.i\.|agents?|llm|chatgpt|gpt|machine learning)\b/.test(t))
        return reply('He works AI-native: he prototypes in code and uses AI agents to take the tedium out of design work, so more time goes to the craft. Fun fact: I’m one of his experiments.', CONTACT ? ['What does he work on?', 'Tell Zolton about the role'] : more);
      if (/\b(motion|animat\w*|lottie|3d|three dimensional|webgl)\b/.test(t))
        return reply('Motion is his thing. At Wells Fargo he shipped animations like a FICO score gauge and a confirmation checkmark, plus a Lottie pipeline that fixed export problems before handoff. On the web he builds real-time 3D with three.js, like this sky and me.', CONTACT ? ['What does he work on?', 'Tell Zolton about the role'] : more);
      if (/\b(design systems?|components?|react)\b/.test(t))
        return reply('On Wells Fargo Wire Transfers he helped deliver the move to React-based components and the design system, bringing wires in line with products like Zelle. His icon system case study goes deep on grids and rules.', more);
      if (/\b(experience|background|career|worked|companies|clients|wells fargo|google|apple|best buy|zelle|fitlab|glass)\b/.test(t))
        return reply('He’s been designing professionally since 2004: Wells Fargo (Senior Product Designer on the Premiere team), Google (a contractor on Google Glass, doing UI concepts and instructional illustrations), and Apple, where he was one of the first retail employees. Before that, Best Buy and FITLAB.', CONTACT ? ['What are his skills?', 'Tell Zolton about the role'] : more);
      if (/\b(school|educat\w*|degree|studied|study|college|aau|academy of art|general assembly)\b/.test(t))
        return reply('He studied at Academy of Art University and General Assembly.', more);
      if (/\b(address|phone( number)?|(his|your|cell) number|city|neighbou?rhood|where does he live)\b/.test(t))
        return reply('I keep the personal stuff private. The best way to reach Zolton is through me: I’ll pass your message right to him.', CONTACT ? ['Send Zolton a message'] : more);
      if (/\b(where is he( based)?|based (in|out of)|location|located|remote|on-?site|hybrid|relocat\w*)\b/.test(t))
        return reply('He’s in the SF Bay Area and open to remote or hybrid roles. Want to tell him about yours?', CONTACT ? ['Tell Zolton about the role', 'Send Zolton a message'] : more);
      if (/\b(notice|how soon|when can he|start date|start)\b/.test(t))
        return reply('He can start with two weeks’ notice, sooner if needed. Want to tell him about the role?', CONTACT ? ['Tell Zolton about the role', 'Send Zolton a message'] : more);
      if (/\b(available|availability|open to work|looking|freelance|contract|full[- ]time)\b/.test(t))
        return reply('He’s open to product designer, senior, principal and design engineer roles, especially where product, motion and AI meet. Remote or hybrid in the SF Bay Area, with two weeks’ notice. Want to tell him about yours?', CONTACT ? ['Tell Zolton about the role', 'Send Zolton a message'] : more);
      if (/\b(resume|cv|linkedin (profile|page|url|link))\b/.test(t))
        return reply('Zolton shares his resume directly. I can pass him a note and he’ll send it over.', CONTACT ? ['Send Zolton a message', 'Tell Zolton about the role'] : more);
      if (/\b(hourly rate|day rate|rates|salary|pay|pay range|compensation|equity|what does he charge)\b/.test(t))
        return reply('That’s one for Zolton himself. Tell me about the role and I’ll make sure he sees it.', CONTACT ? ['Tell Zolton about the role', 'Send Zolton a message'] : more);
      if (/\b(this site|website|built|made (this|you)|how (was|is) (this|it) made)\b/.test(t))
        return reply('Zolton built this site in Webflow with custom real-time 3D: the sky, the sea of clouds you scroll into, the splash and me. All designed and prototyped with AI in the loop.', more);
      if (/\b(joke|funny|make me laugh)\b/.test(t))
        return reply('Why did the robot go to design school? To improve its user interface. I’ll be here all week. Literally, I live here.');
      if (/^(thanks?|thank you|thx|ty|cheers|awesome|cool|great|nice)\b/.test(t))
        return reply('Anytime! Anything else I can help with?');
      if (/^(bye|goodbye|see ya|later|cya)\b/.test(t))
        return reply('Bye for now! I’ll be hovering right here if you need me.', []);
      if (/^(hi|hello|hey|yo|sup)\b/.test(t)) { say(CONTACT ? 'Hi! I’m Zoltbot, Zolton’s sidekick robot. Want to send Zolton a message, or know more about him?' : 'Hi! I’m Zoltbot, Zolton’s sidekick robot. Want to know about Zolton, or get access?', 'bot'); setChips([ASK, 'Who is Zolton?']); return true; }
      return false;
    }
    return { open, close, el, request: () => open('request'), egg: t => { const e = eggFor(t); if (e) { say(t, 'me', true); setChips([]); playEgg(e, eggCtx); } } };
  }
  window.zbChat = { open: () => chat && chat.open(), close: () => chat && chat.close() };   // e.g. a "Chat with Zoltbot" button
  const toggleChat = () => { if (!chat) { bus.poke = 0; return; } bus.chatOpen ? chat.close() : chat.open(); };
  dock.addEventListener('click', toggleChat);
  dock.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleChat(); } });

  // ---------- 3D Zoltbot ----------
  function boot() {
    const THREE = window.THREE;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); } catch (e) { return; }
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, window.zbLite ? 1 : touch ? 1.5 : 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    dock.insertBefore(renderer.domElement, dock.firstChild);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    const OVER = 1.7;   // canvas is 1.7x the dock; pull the camera back the same amount so Zoltbot stays the same size
    camera.position.set(0, 0.04 + 0.06 * OVER, 2.15 * OVER); camera.lookAt(0, 0.04, 0);
    {
      const envScene = new THREE.Scene();
      envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: 'varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0. ? mix(vec3(.85,.94,.99), vec3(.12,.45,.82), pow(h,.6)) : vec3(.95,.9,.82); c += vec3(1.) * pow(max(dot(vP, normalize(vec3(-.4,.6,.7))),0.), 40.) * 3.; gl_FragColor = vec4(c,1.); }' })));
      scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, 0.02).texture;
    }
    const hemi = new THREE.HemisphereLight(0xdff2ff, 0xe8d2b8, 0.7); scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff4ea, 1.4); key.position.set(-3, 4, 5); scene.add(key);
    const rim = new THREE.DirectionalLight(0x7fe6ff, 1.3); rim.position.set(3, 2, -4); scene.add(rim);

    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function limb(a, b, r, mat) {
      const dir = b.clone().sub(a), len = dir.length();
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, len), 6, 14), mat);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
      return m;
    }
    // ---------- Zoltbot: one sculpted shell (superellipsoid), inset visor with bezel, painted cap + seam ----------
    const shellMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0.08, sheenColor: new THREE.Color('#e6f8ff') });
    const plainMat = new THREE.MeshPhysicalMaterial({ color: '#F3F6F8', roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.1 });
    const capMat = new THREE.MeshPhysicalMaterial({ color: '#1E8FE8', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 });
    const seamMat = new THREE.MeshStandardMaterial({ color: '#B9C4CC', roughness: 0.6 });
    const bezelMat = new THREE.MeshPhysicalMaterial({ color: '#E4EAEE', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
    const metalDark = new THREE.MeshStandardMaterial({ color: '#4D5862', metalness: 0.9, roughness: 0.32 });
    const ringMat = new THREE.MeshStandardMaterial({ color: '#00D0F0', emissive: '#00BEFF', emissiveIntensity: 1.2, roughness: 0.3 });
    const thrustMat = new THREE.MeshBasicMaterial({ color: '#8FF6FF' });
    const tipMat = new THREE.MeshStandardMaterial({ color: '#00E0B8', emissive: '#00BEFF', emissiveIntensity: 1.1 });

    const bot = new THREE.Group(); scene.add(bot);
    const head = new THREE.Group(); bot.add(head);
    const P = 2.7, SX = 0.3, SY = 0.265, SZ = 0.285;
    const surf = (d, grow = 1) => {
      const k = Math.pow(Math.pow(Math.abs(d.x), P) + Math.pow(Math.abs(d.y), P) + Math.pow(Math.abs(d.z), P), -1 / P);
      return V(d.x * k * SX * grow, d.y * k * SY * grow * (d.y < 0 ? 0.93 : 1), d.z * k * SZ * grow);
    };
    const dirAE = (az, el) => V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    const capLine = d => d.y - (0.56 + 0.16 * d.z);           // cap edge sits high at the front, lower at the back
    {
      const g = new THREE.SphereGeometry(1, 128, 96), pos = g.attributes.position, cols = [];
      const white = new THREE.Color('#F4F7F9'), blue = new THREE.Color('#0E6BD3'), cc = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        const d = V(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize(), p = surf(d);
        pos.setXYZ(i, p.x, p.y, p.z);
        const t = Math.min(1, Math.max(0, (capLine(d) + 0.012) / 0.024));
        cc.copy(white).lerp(blue, t * t * (3 - 2 * t)); cols.push(cc.r, cc.g, cc.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
      head.add(new THREE.Mesh(g, shellMat));
      // seam groove along the cap edge
      const pts = [];
      for (let n = 0; n < 160; n++) {
        const th = n / 160 * Math.PI * 2; let lo = 0, hi = Math.PI / 2;
        for (let it = 0; it < 30; it++) { const e = (lo + hi) / 2; capLine(dirAE(th, e)) > 0 ? hi = e : lo = e; }
        pts.push(surf(dirAE(th, (lo + hi) / 2), 1.004));
      }
      head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, 0.004, 6, true), seamMat));
    }

    // LED face: a 2D canvas drawn every frame, glowing through a dot-matrix mask, mapped on the visor
    const FW = 512, FH = 320;
    const face = document.createElement('canvas'); face.width = FW; face.height = FH;
    const fctx = face.getContext('2d');
    const src = document.createElement('canvas'); src.width = FW; src.height = FH; const sctx = src.getContext('2d');
    const led = document.createElement('canvas'); led.width = FW; led.height = FH; const lctx = led.getContext('2d');
    const dots = document.createElement('canvas'); dots.width = FW; dots.height = FH;
    { const d = dots.getContext('2d'); d.fillStyle = '#fff'; for (let y = 4; y < FH; y += 8) for (let x = 4; x < FW; x += 8) { d.beginPath(); d.arc(x, y, 3.1, 0, Math.PI * 2); d.fill(); } }
    const faceTex = new THREE.CanvasTexture(face); faceTex.colorSpace = THREE.SRGBColorSpace;
    const GW = 256, GH = 160, glowC = document.createElement('canvas'); glowC.width = GW; glowC.height = GH; const gctx = glowC.getContext('2d');
    const glowTex = new THREE.CanvasTexture(glowC); glowTex.colorSpace = THREE.SRGBColorSpace;
    const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const MOON = new THREE.Color(0.36, 0.45, 0.6);   // body tint under the night sky
    let bodyMats = [];
    let nightF = 0, lastNight = -1, faceMat = null, thrustLight = null, flameParts = null;
    // Visor: a rounded-rectangle patch that follows the shell, with a raised bezel around it
    {
      const HA = 0.98, HE = 0.6, EC = 0.0, N = 56, Q = 4;
      const toSq = (u, v) => { const m = Math.max(Math.abs(u), Math.abs(v)); if (m < 1e-6) return [0, 0]; const L = Math.pow(Math.pow(Math.abs(u), Q) + Math.pow(Math.abs(v), Q), 1 / Q); return [u * m / L, v * m / L]; };
      const vs = [], uvs = [], idx = [];
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        const u = i / N * 2 - 1, v = j / N * 2 - 1, [a, b] = toSq(u, v);
        const p = surf(dirAE(a * HA, EC + b * HE), 1.006); vs.push(p.x, p.y, p.z); uvs.push((a + 1) / 2, (b + 1) / 2);
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
      faceMat = new THREE.MeshPhysicalMaterial({ color: '#06131D', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, emissive: '#ffffff', emissiveMap: faceTex, emissiveIntensity: 1.7 });
      head.add(new THREE.Mesh(g, faceMat));
      // glow shell: a slightly larger copy of the visor in front of it, additive, so the LEDs bloom past their edges
      { const gv = [], GA = HA * 1.12, GE = HE * 1.16;
        for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, v = j / N * 2 - 1, [a, b] = toSq(u, v); const p = surf(dirAE(a * GA, EC + b * GE), 1.05); gv.push(p.x, p.y, p.z); }
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gv, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); gg.setIndex(idx);
        const gm = new THREE.Mesh(gg, glowMat); gm.renderOrder = 2; head.add(gm); }
      const ring = [];
      for (let n = 0; n < 120; n++) { const t = n / 120 * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t); const u = Math.sign(c) * Math.pow(Math.abs(c), 2 / Q), v = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / Q); ring.push(surf(dirAE(u * HA, EC + v * HE), 1.012)); }
      head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 240, 0.014, 10, true), bezelMat));
    }

    // Ear pods: rounded lathed pucks with an inset blue disc and glowing ring; curved rotor masts
    const rotors = [], blurs = [];
    const blurTex = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(220,250,255,0)'); gr.addColorStop(0.55, 'rgba(220,250,255,.55)'); gr.addColorStop(0.9, 'rgba(220,250,255,.35)'); gr.addColorStop(1, 'rgba(220,250,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c; })());
    const podProfile = [[0.0001, 0.05], [0.06, 0.05], [0.08, 0.043], [0.091, 0.025], [0.093, 0], [0.088, -0.03], [0.07, -0.05]].map(([x, y]) => new THREE.Vector2(x, y));
    [-1, 1].forEach(s => {
      const side = surf(V(s, 0, 0));
      const pod = new THREE.Group(); pod.position.set(side.x - s * 0.012, -0.012, 0); pod.rotation.z = -s * Math.PI / 2; head.add(pod);
      pod.add(new THREE.Mesh(new THREE.LatheGeometry(podProfile, 48), plainMat));
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.056, 48), capMat); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.052; pod.add(disc);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.008, 12, 64), ringMat); glow.rotation.x = Math.PI / 2; glow.position.y = 0.051; pod.add(glow);
      const a = V(s * 0.27, 0.07, -0.01), b = V(s * 0.36, 0.16, -0.02), c = V(s * 0.33, 0.27, -0.02);
      head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, b, c), 24, 0.013, 10), plainMat));
      const hub = new THREE.Mesh(new THREE.LatheGeometry([[0.0001, 0.02], [0.02, 0.018], [0.028, 0], [0.022, -0.012], [0.012, -0.016]].map(([x, y]) => new THREE.Vector2(x, y)), 24), metalDark);
      hub.position.copy(c).add(V(0, 0.012, 0)); head.add(hub);
      const rotor = new THREE.Group(); rotor.position.copy(c).add(V(0, 0.03, 0)); head.add(rotor);
      const bladeMat = new THREE.MeshPhysicalMaterial({ color: '#DDF7FF', transparent: true, opacity: 0.45, roughness: 0.2, clearcoat: 1 });
      [0, Math.PI].forEach(ang => { const bl = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 8), bladeMat); bl.scale.set(0.1, 0.005, 0.022); bl.position.set(Math.cos(ang) * 0.1, 0, Math.sin(ang) * 0.1); bl.rotation.y = -ang; bl.rotation.x = 0.25; rotor.add(bl); });
      const blur = new THREE.Mesh(new THREE.CircleGeometry(0.21, 48), new THREE.MeshBasicMaterial({ map: blurTex, transparent: true, depthWrite: false, opacity: 0.5 }));
      blur.rotation.x = -Math.PI / 2; rotor.add(blur); blurs.push(blur);
      rotors.push(rotor);
    });
    // Antenna that bends back, glowing tip
    {
      const top = surf(V(0, 1, -0.25).normalize());
      const a = top.clone().add(V(0, -0.005, 0)), b = top.clone().add(V(0.005, 0.08, -0.01)), c = top.clone().add(V(0.035, 0.14, -0.05));
      head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, b, c), 20, 0.008, 8), metalDark));
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 20, 14), tipMat); tip.position.copy(c); head.add(tip);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.014, 24), plainMat); base.position.copy(top); head.add(base);
    }
    // Hover thruster under the head
    {
      const bottom = surf(V(0, -1, 0));
      const noz = new THREE.Mesh(new THREE.LatheGeometry([[0.0001, 0.01], [0.05, 0.01], [0.062, -0.006], [0.056, -0.03], [0.044, -0.038]].map(([x, y]) => new THREE.Vector2(x, y)), 40), plainMat);
      noz.position.set(0, bottom.y + 0.012, 0); head.add(noz);
      const g = new THREE.Mesh(new THREE.CircleGeometry(0.04, 32), thrustMat); g.rotation.x = Math.PI / 2; g.position.set(0, bottom.y - 0.025, 0); head.add(g);
      const pl = new THREE.PointLight(0x5fb8ff, 0.5, 0.8); pl.position.set(0, bottom.y - 0.08, 0); head.add(pl); thrustLight = pl;
      // Blue flame: two lathed plumes (white-hot core, blue outer) with a shader that flickers and licks
      const plume = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 32, 0, Math.PI * 2);
      const mkFlame = (core) => new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
        uniforms: { uT: { value: 0 }, uLen: { value: 1 }, uCore: { value: core ? 1 : 0 } },
        vertexShader: `varying vec2 vUv; varying float vRim; uniform float uT, uLen, uCore;
          void main(){ vUv = uv; vec3 p = position; float d = clamp(-p.y / 0.22, 0., 1.);
            p.y *= uLen; p.x += sin(p.y * 46. + uT * 31.) * 0.006 * d; p.z += cos(p.y * 39. - uT * 27.) * 0.006 * d;
            vec3 n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(p, 1.);
            vRim = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying vec2 vUv; varying float vRim; uniform float uT, uCore;
          void main(){ float y = vUv.y;   // 0 at the nozzle, 1 at the tip
            float flick = 0.85 + 0.15 * sin(uT * 53. + y * 20.);
            vec3 hot = vec3(0.9, 0.98, 1.0), blue = vec3(0.22, 0.62, 1.0), deep = vec3(0.12, 0.3, 1.0);
            vec3 c = uCore > .5 ? mix(hot, vec3(0.45, 0.85, 1.0), y) : mix(blue, deep, y);
            float a = pow(1. - y, uCore > .5 ? 2.2 : 1.4) * pow(vRim, uCore > .5 ? 0.6 : 1.4) * flick;
            a = min(1., a * (uCore > .5 ? 1.5 : 1.15));
            gl_FragColor = vec4(c * a, a * 0.95); }`   // premultiplied light, so it glows over the page instead of darkening it
      });
      const flameOuter = new THREE.Mesh(plume([[0.0001, 0.0], [0.042, -0.004], [0.048, -0.035], [0.038, -0.11], [0.022, -0.2], [0.0001, -0.3]]), mkFlame(false));
      const flameCore = new THREE.Mesh(plume([[0.0001, 0.0], [0.028, -0.004], [0.028, -0.03], [0.018, -0.09], [0.0001, -0.16]]), mkFlame(true));
      const flame = new THREE.Group(); flame.position.set(0, bottom.y - 0.03, 0); flame.add(flameOuter, flameCore); head.add(flame);
      const FLAME_SIZE = 0.9;   // overall flame scale
      flameParts = { flame, size: FLAME_SIZE, mats: [flameOuter.material, flameCore.material], nozzleY: bottom.y - 0.035 };
    }
    const hands = [];
    bodyMats = [shellMat, plainMat, bezelMat, capMat].map(mt => [mt, mt.color.clone()]);
    const COMIC_NIGHT = { value: 0 };   // 0 day .. 1 night, for the comic shading
    if (COMIC) comicify();
    // ---------- Comic style (only with COMIC on) ----------
    // Same model and animation; only how it's drawn changes. The LED face is left as is (it's already a dot matrix).
    function comicify() {
      dock.classList.add('zb-comic');
      // 1. Cel shading + halftone: the lit colour snaps to three flat bands, and the darker bands get printed dots.
      // where the bands break (shadow / mid / highlight), in "how lit" units; window.ZB_COMIC_BANDS = [x, y, z] to tune
      const BANDS = { value: new THREE.Vector3().fromArray(Array.isArray(window.ZB_COMIC_BANDS) ? window.ZB_COMIC_BANDS : [0.75, 1.2, 0.55]) };
      const DOT = (6 * Math.min(devicePixelRatio || 1, touch ? 1.5 : 1.75)).toFixed(1);
      const toon = mt => {
        mt.onBeforeCompile = sh => {
          sh.uniforms.uB = BANDS; sh.uniforms.uN = COMIC_NIGHT;
          sh.fragmentShader = 'uniform vec3 uB; uniform float uN;\n' + sh.fragmentShader;
          const tag = sh.fragmentShader.includes('#include <opaque_fragment>') ? '#include <opaque_fragment>' : '#include <output_fragment>';
          sh.fragmentShader = sh.fragmentShader.replace(tag,
            `{ const vec3 W = vec3(0.299, 0.587, 0.114);
               // how lit this spot is (diffuse light only, so reflections and clearcoat shine don't wash out the colour)
               float f = dot(totalDiffuse, W) / max(dot(diffuseColor.rgb, W), 1e-3), sp = dot(totalSpecular, W), l;
               vec2 br = uB.xy * mix(1.0, 0.4, uN);   // night: weaker moonlight, so the breaks move down with it
               float band = f < br.x ? 0.55 : f < br.y ? 0.8 : 1.0;
               vec3 cel = diffuseColor.rgb * band;
               if (sp > uB.z) cel = mix(cel, vec3(1.0), 0.7);   // a strong shine becomes a small flat white shape
               outgoingLight = cel; l = f * 0.62;
               vec2 g = gl_FragCoord.xy / ${DOT}; g = mat2(0.707, -0.707, 0.707, 0.707) * g;
               float d = length(fract(g) - 0.5), r = clamp((0.78 - l) * 0.75, 0.0, 0.48);
               outgoingLight *= 1.0 - 0.26 * (1.0 - uN) * (1.0 - smoothstep(r - 0.06, r, d)); }   // no printed dots on his body at night
             ` + tag);
        };
        mt.needsUpdate = true;
      };
      const BODY = new Set([shellMat, plainMat, capMat, seamMat, bezelMat, metalDark]);
      BODY.forEach(toon);
      [shellMat, plainMat, capMat, bezelMat].forEach(mt => { mt.clearcoat = 0.25; mt.roughness = 0.5; });   // fewer glossy hot spots
      // 2. Ink outlines: a slightly fattened, back-facing copy of each solid part, drawn in ink (the classic inverted hull)
      // (fattened along its normals and nudged back from the camera, so the ink only shows past the part's edge)
      const ink = new THREE.Color('#1B3044');   // a deep navy rather than pure black, so the lines sit back a little
      // (inside-out lathes have their winding reversed too, so their hull keeps its front faces instead of its back faces)
      const inkMat = (w, flip) => new THREE.ShaderMaterial({ side: flip ? THREE.FrontSide : THREE.BackSide, uniforms: { uInk: { value: ink } },
        vertexShader: 'void main(){ vec3 p = position + normal * ' + w.toFixed(4) + '; vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.z -= 0.01; gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform vec3 uInk; void main(){ gl_FragColor = vec4(uInk, 1.0); }' });
      const inks = {};
      const inkFor = (w, flip) => inks[w + ':' + flip] || (inks[w + ':' + flip] = inkMat(w, flip));
      const facesIn = g => {   // most normals pointing toward the part's centre = an inside-out lathe profile
        g.computeBoundingBox(); const c = g.boundingBox.getCenter(V(0, 0, 0)), P = g.attributes.position, N = g.attributes.normal; let s = 0;
        for (let i = 0; i < P.count; i += 7) s += Math.sign((P.getX(i) - c.x) * N.getX(i) + (P.getY(i) - c.y) * N.getY(i) + (P.getZ(i) - c.z) * N.getZ(i));
        return s < 0;
      };
      const solids = [];
      head.traverse(o => { if (o.isMesh && BODY.has(o.material) && !o.userData.ink) solids.push(o); });
      solids.forEach(o => {
        const g = o.geometry;
        if (!g.attributes.normal || g.type === 'CircleGeometry') return;
        g.computeBoundingSphere();
        // lathed parts can come out inside-out (their normals face in): flip them, so cel bands light them the right way round
        const inv = g.type === 'LatheGeometry' && facesIn(g);
        if (inv) { const N = g.attributes.normal; for (let i = 0; i < N.array.length; i++) N.array[i] = -N.array[i]; N.needsUpdate = true; }
        const m = new THREE.Mesh(g, inkFor(g.boundingSphere.radius > 0.12 ? 0.0075 : 0.004, inv));
        m.userData.ink = true; o.add(m);
      });
      // 3. Halftone flame: the real flame stays exactly as it was, and a slightly bigger, see-through plume of printed dots
      //    sits around it (dots shrink toward the tip). It shares the flame's uniforms, so it flickers and stretches with it.
      if (flameParts) {
        const dotsFrag = flameParts.mats[0].fragmentShader.replace('gl_FragColor = vec4(c * a, a * 0.95); }',
          `vec2 g = gl_FragCoord.xy / ${(DOT * 0.75).toFixed(1)}; float d = length(fract(g) - 0.5);
           float on = 1.0 - smoothstep(0.44 * sqrt(a) - 0.05, 0.44 * sqrt(a), d);
           a = on * min(1.0, a * 1.6) * 0.55;
           gl_FragColor = vec4(c * a, a * 0.95); }`);
        const outer = flameParts.flame.children[0], om = outer.material;
        const dm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
          blending: om.blending, blendSrc: om.blendSrc, blendDst: om.blendDst, blendSrcAlpha: om.blendSrcAlpha, blendDstAlpha: om.blendDstAlpha,
          uniforms: om.uniforms, vertexShader: om.vertexShader, fragmentShader: dotsFrag });
        const dotPlume = new THREE.Mesh(outer.geometry, dm);
        dotPlume.scale.set(1.45, 1.18, 1.45); dotPlume.renderOrder = 3;
        flameParts.flame.add(dotPlume);
      }
    }
    // face light: the LEDs light up the bezel and anything right in front of them
    const faceLight = new THREE.PointLight(0x5ff4ff, 0.25, 0.9); faceLight.position.set(0, 0.02, 0.5); head.add(faceLight);
    // ---------- Expressions ----------
    const MOODS = {
      idle:    { open: 1.0, squint: 0, closed: 0, sad: 0, pupil: 1.0, mouth: 0.55, mouthOpen: 0 },
      curious: { open: 1.12, squint: 0, closed: 0, sad: 0, pupil: 1.18, mouth: 0.15, mouthOpen: 0.25 },
      shy:     { open: 1.0, squint: 0, closed: 1, sad: 0, pupil: 1.0, mouth: 0.45, mouthOpen: 0 },
      happy:   { open: 1.0, squint: 1, closed: 0, sad: 0, pupil: 1.0, mouth: 1.0, mouthOpen: 0.7 },
      sad:     { open: 0.82, squint: 0, closed: 0, sad: 1, pupil: 0.9, mouth: -0.75, mouthOpen: 0 },
      attentive: { open: 1.16, squint: 0, closed: 0, sad: 0, pupil: 1.22, mouth: 0.35, mouthOpen: 0 },
      think:   { open: 0.94, squint: 0, closed: 0, sad: 0, pupil: 0.92, mouth: 0, mouthOpen: 0 },
      talk:    { open: 1.02, squint: 0, closed: 0, sad: 0, pupil: 1.05, mouth: 0.75, mouthOpen: 0 },
      unlocked: { open: 1.0, squint: 1, closed: 0, sad: 0, pupil: 1.0, mouth: 1.0, mouthOpen: 0.65 },
      listen:  { open: 1.06, squint: 0, closed: 0, sad: 0, pupil: 1.08, mouth: 0.45, mouthOpen: 0 }
    };
    const F = Object.assign({}, MOODS[bus.mood]);
    const col = { r: 95, g: 244, b: 255 };
    const holes = [];
    function compose() {
      const W = FW, H = FH;
      fctx.globalCompositeOperation = 'source-over'; fctx.fillStyle = '#000'; fctx.fillRect(0, 0, W, H);
      // soft light behind the dots: a wide haze plus a tighter halo
      fctx.globalAlpha = 0.24 + 0.08 * nightF; fctx.filter = 'blur(26px)'; fctx.drawImage(src, 0, 0);
      fctx.globalAlpha = 0.3 + 0.06 * nightF; fctx.filter = 'blur(9px)'; fctx.drawImage(src, 0, 0); fctx.filter = 'none'; fctx.globalAlpha = 1;
      // keep the pupils dark: cut the haze back out of them, with a soft edge
      holes.forEach(h => { const g = fctx.createRadialGradient(h.x, h.y, h.r * 0.7, h.x, h.y, h.r * 1.25); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); fctx.fillStyle = g; fctx.beginPath(); fctx.arc(h.x, h.y, h.r * 1.25, 0, Math.PI * 2); fctx.fill(); });
      lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, W, H); lctx.drawImage(dots, 0, 0);
      lctx.globalCompositeOperation = 'source-in'; lctx.drawImage(src, 0, 0);
      fctx.drawImage(led, 0, 0);
      // hot white centers on lit dots, so each LED reads as a light, not a colored dot
      fctx.globalCompositeOperation = 'lighter'; fctx.globalAlpha = 0.2; fctx.drawImage(led, 0, 0); fctx.globalAlpha = 1; fctx.globalCompositeOperation = 'source-over';
      faceTex.needsUpdate = true;
      // light that spills past the visor glass onto the bezel and shell
      gctx.clearRect(0, 0, GW, GH); gctx.filter = 'blur(12px)'; gctx.drawImage(src, 0, 0, GW, GH); gctx.filter = 'none';
      gctx.globalCompositeOperation = 'destination-out'; const k = GW / FW;
      holes.forEach(h => { const g = gctx.createRadialGradient(h.x * k, h.y * k, 0, h.x * k, h.y * k, h.r * k * 1.4); g.addColorStop(0, '#000'); g.addColorStop(0.6, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); gctx.fillStyle = g; gctx.beginPath(); gctx.arc(h.x * k, h.y * k, h.r * k * 1.4, 0, Math.PI * 2); gctx.fill(); });
      gctx.globalCompositeOperation = 'source-over';
      glowTex.needsUpdate = true;
    }
    function drawFace(px, py, blink, talk, think, t) {
      const W = FW, H = FH, cx = W / 2;
      sctx.clearRect(0, 0, W, H); holes.length = 0;
      const c = `rgb(${col.r|0},${col.g|0},${col.b|0})`;
      sctx.strokeStyle = c; sctx.fillStyle = c; sctx.lineCap = 'round'; sctx.lineJoin = 'round';
      if (bus.face && bus.face(sctx, W, H, c, t)) { compose(); return; }
      if (bus.egg && bus.egg.def.face) { sctx.save(); bus.egg.def.face(sctx, W, H, c, t, performance.now() / 1000 - bus.egg.t0); sctx.restore(); compose(); return; }
      if (bus.scanning) {          // checking: a scanner bar sweeps across the visor
        const sx = cx + Math.sin(t * 6) * 150;
        sctx.globalAlpha = 0.3; sctx.lineWidth = 10; sctx.beginPath(); sctx.moveTo(70, 160); sctx.lineTo(W - 70, 160); sctx.stroke(); sctx.globalAlpha = 1;
        sctx.lineWidth = 30; sctx.beginPath(); sctx.moveTo(sx - 55, 160); sctx.lineTo(sx + 55, 160); sctx.stroke();
        compose(); return;
      }
      if (performance.now() / 1000 < bus.checkUntil) {   // unlocked: a big check mark
        sctx.lineWidth = 32; sctx.beginPath(); sctx.moveTo(cx - 92, 166); sctx.lineTo(cx - 26, 228); sctx.lineTo(cx + 104, 88); sctx.stroke();
        compose(); return;
      }
      [-1, 1].forEach(s => {
        const ex = cx + s * 112, ey = 140, R = 70, ry = R * F.open * blink;
        if (F.closed > 0.5) {
          sctx.lineWidth = 20; sctx.beginPath(); sctx.arc(ex, ey - 22, 56, Math.PI * 0.18, Math.PI * 0.82); sctx.stroke();
          return;
        }
        if (F.squint > 0.5 || blink < 0.12) {
          // closed, happy ^ ^ arcs (or a blink line)
          sctx.lineWidth = 22; sctx.beginPath();
          if (F.squint > 0.5) sctx.arc(ex, ey + 34, 58, Math.PI * 1.16, Math.PI * 1.84);
          else { sctx.moveTo(ex - 54, ey + 6); sctx.lineTo(ex + 54, ey + 6); }
          sctx.stroke();
          return;
        }
        sctx.save();
        sctx.beginPath(); sctx.ellipse(ex, ey, R, ry, 0, 0, Math.PI * 2); sctx.clip();
        const gr = sctx.createRadialGradient(ex, ey, 10, ex, ey, R);
        gr.addColorStop(0, `rgba(${col.r|0},${col.g|0},${col.b|0},.25)`); gr.addColorStop(1, `rgba(${col.r|0},${col.g|0},${col.b|0},.75)`);
        sctx.fillStyle = gr; sctx.fillRect(ex - R, ey - R, R * 2, R * 2);
        // pupil (dark = no glow) with catch-lights
        const pr = 34 * F.pupil, ppx = ex + px * 26, ppy = ey + py * 20; holes.push({ x: ppx, y: ppy, r: pr });
        sctx.globalCompositeOperation = 'destination-out';
        sctx.beginPath(); sctx.arc(ppx, ppy, pr, 0, Math.PI * 2); sctx.fill();
        sctx.globalCompositeOperation = 'source-over';
        sctx.fillStyle = '#fff';
        sctx.beginPath(); sctx.arc(ppx - pr * 0.38, ppy - pr * 0.38, pr * 0.34, 0, Math.PI * 2); sctx.fill();
        sctx.beginPath(); sctx.arc(ppx + pr * 0.32, ppy + pr * 0.34, pr * 0.16, 0, Math.PI * 2); sctx.fill();
        // sad lids: slant down toward the outer corners
        if (F.sad > 0.02) {
          sctx.globalCompositeOperation = 'destination-out';
          const lift = 62 * F.sad;
          sctx.beginPath(); sctx.moveTo(ex - s * R - 4, ey - ry - 4); sctx.lineTo(ex - s * R - 4, ey - ry * 0.2 + lift * 0.1); sctx.lineTo(ex + s * R + 4, ey - ry + lift * 1.4); sctx.lineTo(ex + s * R + 4, ey - ry - 4); sctx.closePath(); sctx.fill();
          sctx.globalCompositeOperation = 'source-over';
        }
        sctx.restore();
        sctx.strokeStyle = c; sctx.lineWidth = 12; sctx.beginPath(); sctx.ellipse(ex, ey, R, ry, 0, 0, Math.PI * 2); sctx.stroke();
      });
      // mouth
      const my = 262, mo = Math.max(F.mouthOpen, talk);
      sctx.strokeStyle = c; sctx.fillStyle = c;
      if (think) {
        for (let i = 0; i < 3; i++) { const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 7 - i * 0.9)); sctx.globalAlpha = a; sctx.beginPath(); sctx.arc(cx + (i - 1) * 34, my + 2 - 6 * a, 11, 0, Math.PI * 2); sctx.fill(); }
        sctx.globalAlpha = 1;
      } else if (mo > 0.12) {
        sctx.beginPath(); sctx.ellipse(cx, my + 4, 26 + 8 * F.mouth, 6 + 22 * mo, 0, 0, Math.PI * 2); sctx.fill();
      } else {
        sctx.lineWidth = 12; sctx.beginPath(); sctx.moveTo(cx - 38, my); sctx.quadraticCurveTo(cx, my + 34 * F.mouth, cx + 38, my); sctx.stroke();
      }
      compose();
    }

    // ---------- Input wiring ----------
    const look = new THREE.Vector2(), lookT = new THREE.Vector2();
    let focused = false, typing = 0, hop = -1, shake = -1, pixel8 = false;
    const towards = (el) => { const a = dock.getBoundingClientRect(), b = el.getBoundingClientRect(); return new THREE.Vector2(Math.max(-1, Math.min(1, ((b.left + b.width * 0.45) - (a.left + a.width / 2)) / (innerWidth / 2.2))), Math.max(-1, Math.min(1, -((b.top + b.height / 2) - (a.top + a.height / 2)) / (innerHeight / 2.2)))); };
    // wrong password: look at the field, shake the head while the field shakes

    addEventListener('pointermove', e => {
      const r = dock.getBoundingClientRect();
      lookT.set(Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2.2))), Math.max(-1, Math.min(1, -(e.clientY - (r.top + r.height / 2)) / (innerHeight / 2.2))));
    });
    if (input) {
      input.addEventListener('focus', () => { focused = true; });
      input.addEventListener('blur', () => { focused = false; typing = 0; });
      input.addEventListener('input', () => { typing = 1.6; });
    }
    dock.addEventListener('pointerenter', () => { if (!bus.chatOpen) { bus.mood = 'curious'; bus.moodUntil = performance.now() / 1000 + 0.9; } });

    /* resizing the canvas wipes it, so only when the size really changes, and only right before a draw (phones fire resize on every scroll) */
    let rs = 0, needRs = false;
    function doResize() { needRs = false; const s = Math.round((dock.clientWidth || 230) * OVER); if (s === rs) return; rs = s; renderer.setSize(s, s, false); camera.aspect = 1; camera.updateProjectionMatrix(); }
    function resize() { needRs = true; }
    doResize(); addEventListener('resize', resize); new ResizeObserver(resize).observe(dock);

    // Exhaust: sparks spawn at the nozzle in world space, fall with gravity and drag, and are left behind as he flies
    const NP = 90, pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 4), pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP).fill(-1);
    const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 4));
    const sparkTex = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; })());
    const sparks = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.05, map: sparkTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    sparks.frustumCulled = false; scene.add(sparks);
    const UPX = 2 * 2.15 * Math.tan(15 * Math.PI / 180);   // scene units across one dock width (the canvas is OVER x that)
    let spawnAcc = 0, thrust = 1, bank = 0, pitch = 0; const nozzle = new THREE.Vector3(), down = new THREE.Vector3();
    function physics(dt, t, hopping) {
      const b = bus, upp = UPX / (dock.clientWidth || 320);
      // thrust: hover baseline, more when he climbs (screen y up = negative ay) or hops, less when he drops
      const want = Math.max(0.45, Math.min(2.4, 1 - b.ay * 0.0016 - b.vy * 0.0012 + (hopping ? 1.1 : 0) + Math.cos(t * 2.2) * 0.18));
      thrust += (want - thrust) * Math.min(1, dt * 12);
      // bank into horizontal moves, pitch a little with vertical ones (a real drone tilts to fly)
      bank += (Math.max(-0.4, Math.min(0.4, -b.vx * 0.0011 - b.ax * 0.00012)) - bank) * Math.min(1, dt * 8);
      pitch += (Math.max(-0.2, Math.min(0.2, b.vy * 0.0005)) - pitch) * Math.min(1, dt * 8);
      bot.rotation.z = bank; bot.rotation.x = pitch;
      if (flameParts) {
        const fl = 0.75 + 0.45 * thrust + 0.06 * Math.sin(t * 47) + 0.04 * Math.sin(t * 83);
        flameParts.mats.forEach(mt => { mt.uniforms.uT.value = t; mt.uniforms.uLen.value = fl; });
        flameParts.flame.scale.set((0.9 + 0.12 * thrust) * flameParts.size, flameParts.size, (0.9 + 0.12 * thrust) * flameParts.size);
        if (thrustLight) thrustLight.intensity = (0.4 + 0.35 * thrust) * (1 + 0.6 * nightF);
      }
      // the page moved under him this frame: shift live sparks the other way so they stay put on the page
      const sx = -b.mdx * upp, sy = b.mdy * upp; b.mdx = b.mdy = 0;
      head.updateWorldMatrix(true, false);
      nozzle.set(0, flameParts ? flameParts.nozzleY - 0.05 : -0.3, 0); head.localToWorld(nozzle);
      down.set(0, -1, 0).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
      spawnAcc += dt * (reduce ? 0 : 55 * thrust);
      for (let i = 0; i < NP; i++) {
        if (pLife[i] < 0 && spawnAcc >= 1) {
          spawnAcc -= 1; pLife[i] = 0;
          pPos[i * 3] = nozzle.x + (Math.random() - 0.5) * 0.03; pPos[i * 3 + 1] = nozzle.y; pPos[i * 3 + 2] = nozzle.z + (Math.random() - 0.5) * 0.03;
          const sp = 0.55 + 0.35 * thrust + Math.random() * 0.25;
          pVel[i * 3] = down.x * sp + (Math.random() - 0.5) * 0.18; pVel[i * 3 + 1] = down.y * sp; pVel[i * 3 + 2] = down.z * sp + (Math.random() - 0.5) * 0.18;
        }
        if (pLife[i] >= 0) {
          pLife[i] += dt / 0.7;
          if (pLife[i] >= 1) { pLife[i] = -1; pCol[i * 4 + 3] = 0; continue; }
          const drag = Math.exp(-dt * 2.6);
          pVel[i * 3] *= drag; pVel[i * 3 + 2] *= drag; pVel[i * 3 + 1] = pVel[i * 3 + 1] * drag - 0.5 * dt;   // gravity
          pPos[i * 3] += pVel[i * 3] * dt + sx; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt + sy; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
          const life = pLife[i], fade = (1 - life) * (1 - life) * (0.7 + 0.3 * nightF);
          // white-blue near the nozzle, cooling to deep blue
          pCol[i * 4] = 0.7 - 0.55 * life; pCol[i * 4 + 1] = 0.92 - 0.45 * life; pCol[i * 4 + 2] = 1.0; pCol[i * 4 + 3] = fade;
        }
      }
      pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
    }
    const clock = new THREE.Clock();
    const ease = x => x * x * (3 - 2 * x);
    let cover = 0, nextBlink = 2.5, blinkT = -1;
    const target = { r: 95, g: 244, b: 255 };
    // weak GPU (an older Intel Mac, an older phone): step the resolution down rather than drop frames
    let frameEma = 16.7, slowMs = 0, lastRaw = 0, prNow = renderer.getPixelRatio();
    function frame() {
      const rawNow = performance.now(), raw = lastRaw ? rawNow - lastRaw : 16.7; lastRaw = rawNow;
      if (bus.onscreen !== false && !document.hidden && raw < 250) {
        frameEma += (raw - frameEma) * 0.08;
        if (frameEma > 24 && prNow > 1) { slowMs += raw; if (slowMs > 1200) { prNow = Math.max(1, prNow - 0.25); renderer.setPixelRatio(prNow); needRs = true; slowMs = 0; frameEma = 16.7; } }
        else slowMs = 0;
      }
      const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, now = performance.now() / 1000, m = reduce ? 0.3 : 1;
      typing = Math.max(0, typing - dt);
      // decide mood
      let mood = 'idle';
      if (now < bus.moodUntil) mood = bus.mood;
      else if (now < (bus.danceUntil || 0)) mood = 'happy';
      else if (typing > 0) mood = 'shy';
      else if (focused) mood = 'curious';
      else if (bus.chatOpen && bus.thinking) mood = 'think';
      else if (bus.chatOpen && now < bus.talkUntil) mood = 'talk';
      else if (bus.chatOpen && now - bus.chatKey < 1.3) mood = 'attentive';
      else if (bus.chatOpen) mood = 'listen';
      if (bus.egg) {   // Easter egg running: ends on time, or (sleep) when someone types
        const e = bus.egg;
        if (e.def.wake && bus.chatKey > e.t0 + 0.3) { bus.egg = null; bus.hopReq = true; e.x.say('Huh? I’m up! I’m up.'); }
        else if (now - e.t0 > e.def.dur) bus.egg = null;
      }
      const T = MOODS[mood], k = 1 - Math.pow(0.0005, dt);
      for (const p in T) F[p] += (T[p] - F[p]) * k;
      const sadCol = mood === 'sad', okCol = bus.unlocked;
      target.r = sadCol ? 255 : okCol ? 40 : 95; target.g = sadCol ? 176 : okCol ? 240 : 244; target.b = sadCol ? 139 : okCol ? 200 : 255;
      const eggCol = bus.egg && bus.egg.def.col, fc = bus.faceCol || eggCol;
      if (fc) { target.r = fc[0]; target.g = fc[1]; target.b = fc[2]; }
      col.r += (target.r - col.r) * k; col.g += (target.g - col.g) * k; col.b += (target.b - col.b) * k;

      // where to look: cursor, the password field when focused, the chat panel when open
      let tgt = lookT;
      if (input && (focused || shake >= 0 || mood === 'sad')) tgt = towards(input);
      else if (mood === 'attentive' && bus.chatInput) tgt = towards(bus.chatInput);
      else if (mood === 'think') tgt = new THREE.Vector2(-0.45 + Math.sin(t * 0.9) * 0.15, 0.55);
      else if (mood === 'talk' && bus.chatLog) tgt = towards(bus.chatLog).multiplyScalar(0.5);
      look.lerp(tgt, 1 - Math.pow(0.004, dt));

      // blink
      let blink = 1;
      if (t > nextBlink && blinkT < 0) blinkT = 0;
      if (blinkT >= 0) { blinkT += dt; blink = blinkT < 0.08 ? 1 - blinkT / 0.08 : Math.min(1, (blinkT - 0.08) / 0.1); if (blinkT > 0.18) { blinkT = -1; nextBlink = t + 2.5 + Math.random() * 3.5; } }
      const talk = now < (bus.danceUntil || 0) ? (0.25 + 0.45 * Math.abs(Math.sin(t * Math.PI * 113 / 60))) : now < bus.talkUntil ? (0.35 + 0.35 * Math.abs(Math.sin(t * 14))) : 0;   // while dancing, he sings along
      drawFace(Math.max(-1, Math.min(1, look.x * 1.3)), Math.max(-1, Math.min(1, -look.y * 1.3)), Math.max(0.05, blink), talk, mood === 'think', t);

      cover += ((mood === 'shy' ? 1 : 0) - cover) * (1 - Math.pow(0.0008, dt));
      const c = ease(Math.min(1, cover));
      bot.position.y = Math.sin(t * 2.2) * 0.04 * m;
      head.rotation.y = look.x * 0.5 * (1 - c * 0.6);
      head.rotation.x = -look.y * 0.3 + c * 0.22;
      head.rotation.z = Math.sin(t * 1.7) * 0.05 * m;
      if (bus.shakeReq) { bus.shakeReq = false; shake = 0; }
      if (bus.hopReq) { bus.hopReq = false; hop = 0; }
      if (bus.unlocked) ringMat.emissive.set('#00E0B8');
      if (shake >= 0) { shake += dt; head.rotation.y += Math.sin(shake * 26) * 0.32 * Math.max(0, 1 - shake / 1.0); if (shake > 1.0) shake = -1; }
      if (hop >= 0) { hop += dt; const h = Math.min(1, hop / 0.55); bot.position.y += Math.sin(h * Math.PI) * 0.22; head.rotation.y += ease(h) * Math.PI * 2; if (hop > 0.55) hop = -1; }
      if (bus.poke >= 0) { bus.poke += dt; bot.position.y += Math.sin(Math.min(1, bus.poke / 0.4) * Math.PI) * 0.08; if (bus.poke > 0.4) bus.poke = -1; }
      if (now < (bus.danceUntil || 0)) {
        const b = t * Math.PI * 113 / 60;   // one beat per half turn
        bot.position.y += Math.abs(Math.sin(b)) * 0.14 * m - 0.05;
        bot.rotation.z = Math.sin(b / 2) * 0.22 * m;
        head.rotation.y += Math.sin(b / 4) * 0.45 * m;
        head.rotation.z += Math.sin(b) * 0.12 * m;
      } else bot.rotation.z *= 0.85;
      if (bus.egg && bus.egg.def.move) bus.egg.def.move(bot, head, now - bus.egg.t0, m);
      const px8 = now < bus.pixelUntil;   // Konami code: 8-bit for a few seconds
      if (px8 !== pixel8) { pixel8 = px8; renderer.setPixelRatio(px8 ? 0.14 : Math.min(devicePixelRatio || 1, touch ? 1.5 : 1.75)); resize(); renderer.domElement.style.imageRendering = px8 ? 'pixelated' : ''; }
      hands.forEach(({ h }) => { h.visible = false; });
      head.rotation.y += c * 0.35; head.rotation.x -= c * 0.32;   // eyes shut, chin up, politely looking away
      const rs = now < (bus.ludicrousUntil || 0) ? 4 : 1; rotors.forEach((r, i) => r.rotation.y += dt * (i ? -38 : 38) * rs);
      blurs.forEach(bm => { bm.material.opacity = 0.42 + 0.08 * Math.sin(t * 40); });
      thrustMat.color.setHSL(0.52, 1, 0.72 + 0.08 * Math.sin(t * 31));
      const sinceKey = now - bus.chatKey;
      if (mood === 'attentive') head.rotation.x += 0.14 * Math.exp(-sinceKey * 7) * Math.sin(sinceKey * 18 + 1.6) + 0.05;
      if (mood === 'talk') { head.rotation.x += 0.1 + Math.sin(t * 9) * 0.05 * m; head.rotation.z += Math.sin(t * 4.5) * 0.05 * m; }
      if (mood === 'think') head.rotation.z += 0.16;
      ringMat.emissiveIntensity = (bus.scanning ? 1.6 + Math.abs(Math.sin(t * 12)) : 0) + (bus.unlocked ? 1.2 : 0) + 0.9 + 0.4 * Math.sin(t * 3) + 2.2 * Math.exp(-sinceKey * 5) + (mood === 'think' ? 0.8 * Math.abs(Math.sin(t * 5)) : 0);
      // night: dim the studio light so the LEDs carry the bot, and push every glow harder
      nightF += ((document.documentElement.classList.contains('zb-night') ? 1 : 0) - nightF) * Math.min(1, dt * 4);
      // moonlit body: weaker, bluer light and much less sky reflection; the LEDs are not dimmed
      if (Math.abs(nightF - lastNight) > 0.002) {
        lastNight = nightF;
        hemi.intensity = 0.7 - 0.6 * nightF; hemi.color.setRGB(0.875 - 0.55 * nightF, 0.95 - 0.5 * nightF, 1 - 0.3 * nightF); hemi.groundColor.setRGB(0.91 - 0.82 * nightF, 0.82 - 0.7 * nightF, 0.72 - 0.5 * nightF);
        key.intensity = 1.4 - 1.2 * nightF; key.color.setRGB(1 - 0.35 * nightF, 0.96 - 0.2 * nightF, 0.92);
        rim.intensity = 1.3 - 0.5 * nightF;
        bodyMats.forEach(([mt, base]) => { mt.color.copy(base).multiply(MOON.clone().lerp(new THREE.Color(1, 1, 1), 1 - nightF)); });
        scene.traverse(o => { if (o.material && o.material.envMapIntensity !== undefined && o.material !== glowMat) o.material.envMapIntensity = 1 - 0.92 * nightF; });
      }
      COMIC_NIGHT.value = nightF;
      if (faceMat) faceMat.emissiveIntensity = 1.7 + 0.3 * nightF;
      glowMat.opacity = 0.2 + 0.08 * nightF;
      faceLight.color.setRGB(col.r / 255, col.g / 255, col.b / 255); faceLight.intensity = 0.25 + 0.45 * nightF;
      ringMat.emissiveIntensity *= 1 + 0.3 * nightF; tipMat.emissiveIntensity = 1.1 + 0.5 * nightF + 0.3 * Math.sin(t * 2.2);
      physics(dt, t, hop >= 0 && hop < 0.3);
      if (bus.onscreen !== false && !document.hidden) { if (needRs) doResize(); renderer.render(scene, camera); }   // off screen (above the hero, below Contact): skip the draw
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // one shared three.js for every script on the page (the About sky uses the same copy)
  if (window.THREE && THREE.CapsuleGeometry) boot();
  else {
    const q = window.__zbThreeQ = window.__zbThreeQ || [];
    q.push(boot);
    if (q.length === 1) {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/three@0.152.2/build/three.min.js';
      s.onload = () => q.splice(0).forEach(f => f());
      s.onerror = () => { dock.remove(); if (img) img.style.display = ''; };
      document.head.appendChild(s);
    }
  }
})();
