// node test/service_test.js : runs the service against a fake TV (about 30 s).
var http = require('http'), os = require('os'), assert = require('assert');
var running = [], launched = [], power = 'on';
var fs = require('fs'), realStat = fs.statSync, toneAt = 1;
fs.statSync = function (p) { return p === '/tmp/keytone' ? { mtime: new Date(toneAt) } : realStat.apply(fs, arguments); };
var realRead = fs.readFileSync, gpu = null; // [keyboard, Samsung bar] in KB, null: the list cannot be read
fs.readFileSync = function (p) {
  if (p !== '/sys/kernel/debug/mali0/gpu_memory') return realRead.apply(fs, arguments);
  if (!gpu) throw new Error('EACCES');
  return '  Name (:kbytes)  pid  gpu_mem  max_gpu_mem\n  IkWsFHtOY9.Stre   406   36512   69992\n' +
    '  ise-default-tv   3410   ' + gpu[0] + '   13296\n  DN_sung.tv.csfs   431   ' + gpu[1] + '   10160\n';
};
os.uptime = function () { return 5000; };
global.tizen = { application: {
  getAppsContext: function (ok) { setTimeout(function () { ok(running.map(function (i) { return { appId: i }; })); }, 5); },
  launch: function (id, ok) { launched.push(id); ok(); } } };
http.createServer(function (q, r) { r.end(JSON.stringify({ device: { PowerState: power } })); }).listen(8001, '127.0.0.1');
var s = require('../app/service.js'), HOME = 'com.samsung.tv.coba.home';
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function get(p) { return new Promise(function (ok) { http.get('http://127.0.0.1:8766/' + p, function (r) { var b = ''; r.on('data', function (d) { b += d; }); r.on('end', function () { ok(JSON.parse(b)); }); }); }); }
async function home() { running = [HOME]; await wait(400); running = []; await wait(400); }
async function expect(n, what) { assert.equal(launched.length, n, what + ': ' + launched.length); console.log('ok', what); }
(async function () {
  s.onStart(); await wait(1300);
  await expect(0, 'nothing opens when the service starts');
  await home(); await expect(1, 'home opens the launcher');
  await wait(900); await get('pause'); await home(); await expect(1, 'pause lets Samsung Home stay');
  await get('off'); await home(); await expect(1, 'off');
  await get('on'); await home(); await expect(2, 'on again');
  power = 'standby'; await wait(1300); power = 'on'; await wait(3400); await expect(3, 'standby to on opens it');
  await get('visible'); await wait(10500); await expect(3, 'no second try once the page showed');
  await get('app/org.tizen.netflix-app'); await get('hidden'); await wait(500);
  await expect(3, 'nothing while the app takes its keys silently');
  toneAt++; await wait(500); await expect(4, 'home button inside Netflix');
  await wait(1200); await get('visible'); toneAt++; await wait(500); await expect(4, 'home over the launcher leaves the Samsung bar');
  await wait(1200); await get('app/org.tizen.menu'); await get('hidden'); toneAt++; await wait(500);
  await expect(4, 'keys in Samsung settings do not throw you out');
  await get('visible'); await get('hidden'); toneAt++; await wait(500); await expect(4, 'unknown screen: hands off');
  await get('app/com.samsung.tv.aria-video'); toneAt++; await wait(500); await expect(5, 'home button inside Apple TV');
  await wait(1200); await get('visible'); await get('pause'); await get('app/org.tizen.netflix-app'); toneAt++; await wait(500);
  await expect(6, 'home works in Netflix right after the Samsung menu');
  await wait(1200); await get('visible'); await get('app/IkWsFHtOY9.Stremio'); await get('hidden');
  gpu = [5900, 6208]; toneAt++; await wait(500); gpu = [6300, 6208]; toneAt++; await wait(500); gpu = [5900, 6208]; await wait(300);
  await expect(6, 'moving over the letters of the on-screen keyboard');
  toneAt++; await wait(300); gpu = [4776, 6208]; await wait(700); gpu = [2664, 6208]; await wait(3000);
  await expect(6, 'closing the keyboard');
  toneAt++; await wait(500); await expect(7, 'home in the same app once the keyboard is gone');
  await wait(1200); await get('visible'); await get('app/IkWsFHtOY9.Stremio'); await get('hidden');
  gpu = [5900, 6208]; toneAt++; await wait(400); gpu = [5900, 6720]; await wait(500); gpu = [4776, 6464]; await wait(500);
  await expect(8, 'home while the keyboard is open');
  await wait(1200); await get('visible'); gpu = [5900, 6208]; await get('app/IkWsFHtOY9.Stremio'); await get('hidden'); await wait(600);
  gpu = [5900, 6720]; await wait(400); toneAt++; await wait(400); gpu = [4776, 6720]; await wait(500);
  await expect(9, 'home over the keyboard when the sound comes after the bar');
  s.onExit(); process.exit(0);
})().catch(function (e) { console.log('FAIL', e.message); process.exit(1); });
