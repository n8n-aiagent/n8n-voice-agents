/* Single-login gate for voice agent demos. Session comes from the directory
   email-OTP login (same-origin localStorage). The server verifies the session
   token via the OTP workflow verify-session endpoint. Demo call starts are
   counted server-side (daily cap per email/IP). */
(function () {
  var KEY = 'va_demo_session';
  var ENDPOINT = 'https://installer.n8naiagent.org/webhook/voice-agents-verify-session';
  var style = document.createElement('style');
  style.textContent = '#code,#unlock,#unlockBtn{display:none!important}';
  (document.head || document.documentElement).appendChild(style);
  function session() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function toLogin() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    location.replace('/n8n-voice-agents/?return=' + encodeURIComponent(location.pathname));
  }
  function msg(t) { var m = document.getElementById('msg'); if (m) m.textContent = t; }
  function tidy() {
    document.querySelectorAll('p').forEach(function (p) {
      if (/unlock code/i.test(p.textContent)) p.textContent = "You're signed in. Start the call below and allow microphone access.";
    });
  }
  function post(action) {
    var s = session();
    return fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: s.email, sessionToken: s.token, action: action, agent: location.pathname }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); });
  }
  var s = session();
  if (!s || !s.email || !s.token || !s.ts || Date.now() - s.ts > 7 * 864e5) { toLogin(); return; }
  var demoOkUntil = 0, lastStart = 0;
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('#startBtn');
    if (!btn || btn.disabled || Date.now() < demoOkUntil) return;
    ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
    if (Date.now() - lastStart < 15000) { msg('Please wait a few seconds before starting another demo call.'); return; }
    lastStart = Date.now();
    post('demo-start').then(function (d) {
      if (d && d.ok) { demoOkUntil = Date.now() + 5000; btn.click(); }
      else if (d && d.code === 'rate_limited') msg(d.message || 'Daily demo limit reached. Please try again tomorrow.');
      else toLogin();
    }).catch(function () { msg('Could not verify your session. Please check your connection and try again.'); });
  }, true);
  post('verify').then(function (d) {
    if (d && d.ok) {
      window.__vaAuth = true; tidy();
      var tries = 0;
      var iv = setInterval(function () {
        tidy();
        var b = document.getElementById('unlockBtn') || document.getElementById('unlock');
        if (b && !b.dataset.vaClicked) { b.dataset.vaClicked = '1'; b.click(); } document.querySelectorAll('#callPanel,.callPanel').forEach(function (p) { p.style.display = 'block'; }); var st = document.getElementById('startBtn'); if (st) st.disabled = false; document.querySelectorAll('#talkFab,#fab,#talkBtn,.talk-fab').forEach(function (f) { f.classList.add('show'); f.style.display = ''; }); if (/incorrect/i.test((document.getElementById('msg') || {}).textContent || '')) msg('');
        var start = document.getElementById('startBtn');
        if ((start && !start.disabled) || ++tries > 40) clearInterval(iv);
      }, 400);
    } else if (d && d.code === 'rate_limited') { tidy(); msg(d.message || 'Daily limit reached. Please try again tomorrow.'); }
    else toLogin();
  }).catch(function () { tidy(); msg('Could not verify your session. Please check your connection and reload.'); });
})();
