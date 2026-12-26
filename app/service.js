// Runs in the background on the TV and brings the launcher back:
//  - when the Home button is pressed. On this TV that only draws Samsung's bar over the app, with no
//    app event. But the TV touches /tmp/keytone when its own screens take a key, and apps such as
//    Netflix take their keys silently (measured 2026-12-26), so a tone inside such an app means the bar;
//    The on-screen keyboard sounds too. It is told apart by its graphics memory (see screens());
//  - when Samsung Home starts as an app (its id shows up in the running list for a moment);
//  - when the TV goes from standby to on, or has just booted.
// It changes no TV setting. Removing the app removes this too. Node 4 on the TV: keep to ES5.
var http = require('http'), os = require('os'), fs = require('fs');
var APP = 'EvEkran001.Launcher', HOME = 'com.samsung.tv.coba.home', PORT = 8766, TONE = '/tmp/keytone';
// Samsung's own screens sound on every key, so a tone there says nothing. Apple TV is not one of them.
var NOISY = /^(com\.samsung\.(?!tv\.aria-video$)|org\.volt\.|org\.tizen\.(browser|menu|tv-viewer)$)/;
// Graphics memory of each program in KB. Measured 2026-12-26: the keyboard has 2664 when away and 5900 or
// more all the time it is shown; Samsung's bar grows by 250 to 500 when it comes up.
var GPU = '/sys/kernel/debug/mali0/gpu_memory', KEYBOARD_SHOWN = 5400, BAR_GROWS = 200;
var on = true, pausedUntil = 0, lastLaunch = 0, launches = [], homeWas = null, power = null;
var bars = []; // the bar's memory over the last 2.5 s: Home sounds up to 0.9 s late, the bar may be up by then
var held = null; // a tone that came while the keyboard was shown: { t, bar }
var front = null, tone = null; // front: the app on screen as far as the launcher told us
var pageVisible = null, seenSince = 0, lastTick = 0, listBusy = 0, powerBusy = 0, log = [], timers = [], server;

function note(what) {
  log.push(new Date().toISOString().slice(11, 23) + ' ' + what);
  if (log.length > 300) log.shift();
}
function open(why) {
  var now = Date.now();
  if (!on || now < pausedUntil) { note('skip ' + why); return; }
  if (now - lastLaunch < 1500) return;
  launches = launches.filter(function (t) { return now - t < 30000; });
  // Something keeps throwing us out: step aside instead of fighting over the screen.
  if (launches.length >= 8) { pausedUntil = now + 300000; launches = []; note('too many launches, pausing 5 min'); return; }
  launches.push(now);
  lastLaunch = now;
  try {
    tizen.application.launch(APP, function () { note('opened: ' + why); }, function (e) { note('failed: ' + why + ' ' + e.name); });
  } catch (e) { note('failed: ' + why + ' ' + e.message); }
}
// The TV's own startup may cover the first launch, so try once more if the page never showed.
function openAtStart(why) {
  var t = seenSince = Date.now();
  setTimeout(function () { open(why); }, 2000);
  setTimeout(function () { if (seenSince === t) open(why + ', second try'); }, 12000);
}
function checkApps() {
  var now = Date.now();
  if (now - listBusy < 3000) return;
  listBusy = now;
  try {
    tizen.application.getAppsContext(function (list) {
      listBusy = 0;
      var home = list.some(function (a) { return a.appId === HOME; });
      if (home && homeWas === false) { note('home seen'); open('home'); }
      homeWas = home;
    }, function (e) { listBusy = 0; note('list ' + e.name); });
  } catch (e) { listBusy = 0; note('list ' + e.message); }
}
function screens() {
  var s, k, b;
  try { s = fs.readFileSync(GPU, 'utf8'); } catch (e) { return { keyboard: 0, bar: 0 }; }
  k = /^\s*ise-\S*\s+\d+\s+(\d+)/m.exec(s);
  b = /csfs\s+\d+\s+(\d+)/.exec(s);
  return { keyboard: k ? +k[1] : 0, bar: b ? +b[1] : 0 };
}
// A key on the keyboard, or Home while it was open? Home puts the keyboard away and brings the bar.
function watchBar() {
  if (!front || front === APP || NOISY.test(front)) { bars = []; return; }
  var b = screens().bar;
  if (b) bars.push(b); // 0: could not be read
  if (bars.length > 10) bars.shift();
}
function checkHeld() {
  if (!held) return;
  if (Date.now() - held.t > 4000 || front === APP) { held = null; return; }
  var m = screens();
  if (held.bar && m.bar - held.bar >= BAR_GROWS) held.barCame = true;
  if (held.barCame && m.keyboard < KEYBOARD_SHOWN) { held = null; open('home button over the keyboard'); }
}
function checkTone() {
  var t, m;
  try { t = fs.statSync(TONE).mtime.getTime(); } catch (e) { return; }
  if (t === tone) return;
  var first = tone === null;
  tone = t;
  if (first) return;
  m = screens();
  note('tone in ' + front + ', keyboard ' + m.keyboard + ', bar ' + m.bar);
  // Over the launcher itself Home shows Samsung's bar, the way to Source and Settings: leave it there.
  if (!front || front === APP || NOISY.test(front)) return;
  if (m.keyboard >= KEYBOARD_SHOWN) { if (!held) held = { bar: Math.min.apply(null, bars.concat(m.bar)) }; held.t = Date.now(); return; }
  if (!held) open('home button'); // while the keyboard is leaving, checkHeld decides
}
function checkPower() {
  var now = Date.now();
  if (now - powerBusy < 3000) return;
  powerBusy = now;
  var q = http.get({ host: '127.0.0.1', port: 8001, path: '/api/v2/' }, function (r) {
    var b = '';
    r.on('data', function (d) { b += d; });
    r.on('end', function () {
      powerBusy = 0;
      var p;
      try { p = JSON.parse(b).device.PowerState; } catch (e) { return; }
      if (p === power) return;
      note('power ' + power + ' -> ' + p);
      if (p === 'on' && power) openAtStart('tv on');
      power = p;
    });
  });
  q.on('error', function () { powerBusy = 0; });
  q.setTimeout(2000, function () { q.abort(); });
}
function tick() {
  var now = Date.now(), gap = lastTick ? now - lastTick : 0;
  lastTick = now;
  // Frozen in standby: the change of power state was never seen, only the lost time.
  if (gap > 90000) { note('slept ' + Math.round(gap / 1000) + ' s'); if (power === 'on') openAtStart('woke up'); }
  if (power !== 'standby') { checkHeld(); checkTone(); watchBar(); checkApps(); }
}
function answer(q, r) {
  var local = /127\.0\.0\.1$/.test(q.socket.remoteAddress || ''), u = q.url;
  if (local && u === '/on') { on = true; pausedUntil = 0; note('on'); }
  if (local && u === '/off') { on = false; note('off'); }
  if (local && u === '/pause') { pausedUntil = Date.now() + 60000; note('paused 60 s'); }
  if (local && u === '/visible') { pageVisible = true; seenSince = 0; front = APP; note('page visible'); }
  if (local && u === '/hidden') { pageVisible = false; if (front === APP) front = null; note('page hidden'); }
  if (local && u.indexOf('/app/') === 0) { front = decodeURIComponent(u.slice(5)); if (!NOISY.test(front)) pausedUntil = 0; note('app ' + front); }
  r.setHeader('Access-Control-Allow-Origin', '*');
  r.end(JSON.stringify({ on: on, power: power, front: front, pageVisible: pageVisible, tvUp: Math.round(os.uptime()), screens: screens(), log: log }));
}

module.exports.onStart = function () {
  note('start, tv up ' + Math.round(os.uptime()) + ' s');
  server = http.createServer(answer);
  server.on('error', function (e) { note('server ' + e.message); });
  server.listen(PORT);
  timers = [setInterval(tick, 250), setInterval(checkPower, 1000)];
  if (os.uptime() < 180) openAtStart('boot');
};
module.exports.onRequest = function () {};
module.exports.onExit = function () { timers.forEach(clearInterval); try { server.close(); } catch (e) { /* closing anyway */ } };
