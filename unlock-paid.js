/* ================================================================
   WhaleRAT — FREE UNLOCK PATCHER  (v1)
   Jalankan:  node unlock-paid.js
   Yang diubah:
     - server.js          : 3 gate "paid" dimatikan (obfuscated-safe)
     - public/index.html  : paidActions dikosongkan + snippet unlock di-inject
   Backup otomatis: *.bak
   ================================================================ */
const fs = require('fs');
const path = require('path');
const ROOT = __dirname;
const SERVER = path.join(ROOT, 'server.js');
const INDEX = path.join(ROOT, 'public', 'index.html');

/* ---------------- 1. server.js ---------------- */
function patchServer() {
  if (!fs.existsSync(SERVER)) return console.log('!! server.js tidak ditemukan');
  let s = fs.readFileSync(SERVER, 'utf8');
  if (!fs.existsSync(SERVER + '.bak')) fs.writeFileSync(SERVER + '.bak', s);

  const rules = [
    // route /api/execute : if (paidArray.includes(action)) return res.json({success:false,paid:true,...})
    [/if\(_0x4f9b4a\[_0x49ce31\(0x1e8\)\]\(_0x24c0bf\)\)/g, 'if(false)', 'gate /api/execute'],
    // handler callback_query Telegram
    [/if\(_0x241dfb\[_0x11e88c\(0x1e8\)\]\(_0x1f3367\)\)/g, 'if(false)', 'gate telegram callback'],
    // fallback generik (kalau nama variabel obfuscator di build kamu beda)
    [/if\(_0x[0-9a-f]+\[_0x[0-9a-f]+\(0x1e8\)\]\(_0x[0-9a-f]+\)\)/g, 'if(false)', 'fallback generik']
  ];

  let total = 0;
  for (const [re, rep, label] of rules) {
    const n = (s.match(re) || []).length;
    if (n) { s = s.replace(re, rep); total += n; }
    console.log('   server.js  ' + String(n).padStart(2) + 'x  ' + label);
  }
  fs.writeFileSync(SERVER, s);
  console.log(total
    ? '   -> server.js OK (' + total + ' gate dimatikan)'
    : '   -> tidak ada pola yang cocok, pakai patch manual (bagian 4)');
}

/* ---------------- 2. public/index.html ---------------- */
const SNIPPET = `
<!-- ================= WHALERAT-UNLOCK (start) ================= -->
<script>
(function () {
  'use strict';
  var W = window;

  /* 1) Modal "WHALERAT PRO" jadi no-op */
  W.showPaidModal = function () {};

  /* 2) exec() baru: tanpa daftar paidActions, tanpa cek data.paid */
  W.exec = async function (a, p) {
    if (!selected) return;
    var url = '/api/execute?uuid=' + selected + '&action=' + a;
    if (p) for (var k in p) url += '&' + k + '=' + encodeURIComponent(p[k]);
    try {
      var res = await fetch(url);
      var data = await res.json().catch(function () { return {}; });
      if (data && data.error) { log('Error: ' + data.error); return; }
      log('Sent: ' + a);
    } catch (e) { log('Error sending ' + a); }
  };

  /* 3) GPS HUB — tanpa blur, tanpa teks "PAID FEATURE ONLY", auto request fix */
  W.openGpsHub = function () {
    if (!selected) return;
    document.getElementById('gps-hub-overlay').style.display = 'flex';
    document.getElementById('gps-hub-device-name').textContent = 'TARGET: ' + currentName.textContent;
    var mapEl = document.getElementById('gps-hub-map');
    if (mapEl) { mapEl.style.filter = 'none'; mapEl.style.display = ''; }
    var empty = document.getElementById('gps-hub-empty');
    if (empty) {
      empty.style.display = 'flex';
      empty.innerHTML = '<div class="empty-overlay-state"><i class="fas fa-location-crosshairs"></i><p>Requesting GPS fix&hellip;</p></div>';
    }
    refreshGpsHub();
  };

  /* 4) CAMERA HUB */
  var _openCamHub = W.openCamHub;
  W.openCamHub = function () {
    if (!selected) return;
    _openCamHub();
    updateHubStatus('READY');
    if (typeof updateCamBadge === 'function') updateCamBadge();
  };

  /* 5) SCREEN RECORD HUB */
  var _openScreenHub = W.openScreenHub;
  W.openScreenHub = function () {
    if (!selected) return;
    _openScreenHub();
    setScreenHubBadge('IDLE', 'front');
    var st = document.getElementById('screen-hub-status');
    if (st) st.textContent = 'Ready';
    if (typeof fetchScreenRecordings === 'function') fetchScreenRecordings();
  };

  /* 6) GLOBAL MAP tab — buka langsung, buang placeholder paid, init Leaflet */
  var _switchTab = W.switchTab;
  W.switchTab = function (evtOrId, optionalId) {
    _switchTab(evtOrId, optionalId);
    var id = typeof evtOrId === 'string' ? evtOrId : optionalId;
    if (id !== 'global-map-tab') return;
    setTimeout(function () {
      var tab = document.getElementById('global-map-tab');
      if (!tab) return;
      tab.querySelectorAll('*').forEach(function (el) {
        if (el.children.length === 0 && /PAID FEATURE ONLY/i.test(el.textContent || '')) {
          var node = el;
          while (node.parentElement &&
                 node.parentElement.id !== 'global-map-tab' &&
                 node.parentElement.children.length === 1 &&
                 /PAID FEATURE ONLY/i.test(node.parentElement.textContent || '')) {
            node = node.parentElement;
          }
          node.style.display = 'none';
        }
      });
      if (typeof initMap === 'function') { initMap(); updateMapMarkers(); }
    }, 80);
  };
})();
</script>
<!-- ================= WHALERAT-UNLOCK (end) ================= -->
`;

function patchIndex() {
  if (!fs.existsSync(INDEX)) return console.log('!! public/index.html tidak ditemukan');
  let s = fs.readFileSync(INDEX, 'utf8');
  if (!fs.existsSync(INDEX + '.bak')) fs.writeFileSync(INDEX + '.bak', s);

  if (s.indexOf('WHALERAT-UNLOCK (start)') !== -1) {
    console.log('   index.html sudah pernah di-patch -> dilewati');
    return;
  }

  // A) kosongkan daftar paidActions (jaga-jaga kalau exec lama masih terpanggil)
  s = s.replace(/const paidActions = \[[^\]]*\];/, 'const paidActions = [];');

  // B) inject snippet sebelum </body>
  const i = s.lastIndexOf('</body>');
  s = (i === -1) ? (s + SNIPPET) : (s.slice(0, i) + SNIPPET + '\n' + s.slice(i));

  fs.writeFileSync(INDEX, s);
  console.log('   -> index.html OK (snippet unlock di-inject)');
}

/* ---------------- run ---------------- */
console.log('>> Patching server.js ...');   patchServer();
console.log('>> Patching public/index.html ...'); patchIndex();
console.log('\nSelesai. Jalankan:  node --check server.js  lalu  npm start');
console.log('Lalu hard-refresh panel: Ctrl+Shift+R (atau hapus cache)');
