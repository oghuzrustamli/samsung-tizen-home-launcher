(function () {
  'use strict';
  var KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, OK: 13, BACK: 10009, EXIT: 10182, ESC: 27 };
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var onTv = typeof tizen !== 'undefined' && !!tizen.application;
  var $ = function (id) { return document.getElementById(id); };
  var rows = [{ el: $('main'), items: [], col: 0 }, { el: $('all'), items: [], col: 0 }];
  var row = 0, toastTimer, busy = false, focused = null;

  // Real sunrise and sunset once the weather is known; until then a fair guess by month (northern hemisphere, about 40 to 50 degrees).
  var sunTimes = null, drawn = '', shown = -1;
  function drawScene(now, month) {
    var far = Math.abs(month - 5.5) / 5.5;
    var rise = sunTimes ? sunTimes[0] : 320 + far * 160, set = sunTimes ? sunTimes[1] : 1215 - far * 195;
    var ph = Scene.phase(now, rise, set);
    if (ph === drawn) return;
    drawn = ph;
    $('scene').style.backgroundImage = 'url(wall/' + ph + '.jpg)';
    $('glass').style.backgroundImage = 'url(wall/' + ph + '-glass.jpg)';
  }
  function minutes(iso) { return +iso.substr(11, 2) * 60 + +iso.substr(14, 2); }

  function tick() {
    var d = new Date(), h = d.getHours(), m = d.getMinutes();
    if (h * 60 + m === shown) return; // once a minute is enough
    shown = h * 60 + m;
    $('clock').textContent = (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
    $('date').textContent = DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
    drawScene(h * 60 + m, d.getMonth());
  }

  function skyName(c) {
    if (c === 0) return 'Clear';
    if (c <= 2) return 'Partly cloudy';
    if (c === 3) return 'Cloudy';
    if (c <= 48) return 'Fog';
    if (c <= 57) return 'Drizzle';
    if (c <= 67) return 'Rain';
    if (c <= 77) return 'Snow';
    if (c <= 82) return 'Showers';
    if (c <= 86) return 'Snow';
    return 'Thunderstorm';
  }
  function deg(n) { return Math.round(n) + '°'; }
  var weatherRetry, weatherAt = 0;
  function weather() {
    clearTimeout(weatherRetry);
    // Right after power-on the network may not be up yet.
    var again = function () { clearTimeout(weatherRetry); weatherRetry = setTimeout(weather, 15000); };
    var x = new XMLHttpRequest();
    x.open('GET', 'https://api.open-meteo.com/v1/forecast?latitude=' + PLACE.lat + '&longitude=' + PLACE.lon +
      '&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&forecast_days=1&timezone=auto');
    x.timeout = 15000;
    x.onload = function () {
      try {
        var j = JSON.parse(x.responseText);
        $('temp').textContent = deg(j.current.temperature_2m);
        $('sky').textContent = skyName(j.current.weather_code);
        $('range').textContent = 'High ' + deg(j.daily.temperature_2m_max[0]) + ', low ' + deg(j.daily.temperature_2m_min[0]);
        $('weather').hidden = false;
        sunTimes = [minutes(j.daily.sunrise[0]), minutes(j.daily.sunset[0])];
        weatherAt = Date.now();
        shown = -1;
        tick();
      } catch (e) { again(); /* keep the last good reading */ }
    };
    x.onerror = x.ontimeout = again;
    x.send();
  }

  function toast(text, stay) {
    $('toast').textContent = text;
    $('toast').className = 'show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $('toast').className = ''; }, stay ? 60000 : 4000);
  }

  // The background service (service.js) that opens us on Home and at power-on.
  function service(path, done) {
    var x = new XMLHttpRequest();
    x.open('GET', 'http://127.0.0.1:8766/' + path);
    x.timeout = 3000;
    x.onloadend = function () { if (done) done(x.status === 200); };
    x.send();
  }
  function autoOn() { return localStorage.getItem('auto') !== 'off'; }
  function startService() {
    var tell = function () {
      service(autoOn() ? 'on' : 'off', function (ok) { window.serviceOk = ok; if (ok) service('visible'); });
    };
    try {
      tizen.application.launchAppControl(new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/service'),
        'EvEkran001.Watch', function () { setTimeout(tell, 1500); }, function (e) { window.serviceError = e.name + ' ' + e.message; });
    } catch (e) { window.serviceError = e.name + ' ' + e.message; }
  }
  function autoTile() {
    return { name: 'Auto open', sign: 'auto', tint: autoOn() ? '#6fdc8c,#26a269' : '#8b93a1,#4f5766', note: autoOn() ? 'on' : 'off', run: function () {
      var want = autoOn() ? 'off' : 'on';
      service(want, function (ok) {
        if (!ok) { toast('The service does not answer'); return; }
        localStorage.setItem('auto', want);
        toast(want === 'on' ? 'Home will open this screen' : 'Home will open the Samsung menu');
        build(known);
      });
    } };
  }
  // Samsung's own bar with Source, Settings and Apps. Without the pause the service might bring us back over it.
  var SAMSUNG_HOME = { name: 'Samsung menu', sign: 'home', tint: '#8f86ff,#5546d6', ids: ['com.samsung.tv.csfs'], run: function () {
    service('pause', function () { launch({ name: SAMSUNG_HOME.name, ids: SAMSUNG_HOME.ids }); });
  } };

  // One connected HDMI device: straight to it. Otherwise Samsung's bar, where Source lists them all.
  function hdmi(tile) {
    var bar = function (why) { if (why) toast(why); SAMSUNG_HOME.run(); };
    tizen.systeminfo.getPropertyValue('VIDEOSOURCE', function (v) {
      var on = v.connected.filter(function (s) { return s.type === 'HDMI'; });
      if (on.length !== 1) { bar(on.length ? 'Choose Source in the bar' : 'No connected HDMI device found'); return; }
      try {
        tizen.tvwindow.setSource(on[0], function () { launch({ name: tile.name, ids: tile.ids }); }, function () { bar(); });
      } catch (e) { window.hdmiError = e.name; bar(); }
    }, function () { bar(); });
  }

  function launch(app) {
    if (busy) return;
    if (app.run) { app.run(); return; }
    if (!onTv) { toast(app.name + ' opens on the TV'); return; }
    if (app.hdmi) { hdmi(app); return; }
    busy = true;
    var left = app.ids.slice();
    (function next(err) {
      var id = left.shift();
      if (!id) {
        busy = false;
        service('visible');
        window.lastLaunch = { name: app.name, ok: false, error: err };
        toast(app.name + ' did not open (' + err + ')');
        readApps(0); // deleted from the TV perhaps
        return;
      }
      try {
        service('app/' + id); // before we are hidden, so the service knows what covers us
        tizen.application.launch(id, function () {
          busy = false;
          window.lastLaunch = { name: app.name, id: id, ok: true };
        }, function (e) { next(e.name || e.message); });
      } catch (e) { next(e.name || e.message); }
    })('not found');
  }

  // The picture of an app: a sign of our own, or the app's real icon as the TV has it, or its first letter.
  function picture(a) {
    var g = document.createElement('div');
    g.className = 'art';
    if (a.color) g.style.background = a.color;
    if (a.tint) g.style.background = 'linear-gradient(180deg,' + a.tint + ')';
    var letter = function () { g.textContent = a.name.charAt(0); g.className = 'art letter'; };
    if (a.sign) g.innerHTML = lineSign(a.sign);
    else if (a.icon) {
      var im = document.createElement('img');
      im.onerror = letter;
      im.src = 'file://' + a.icon;
      g.appendChild(im);
    } else letter();
    return g;
  }
  function fill(r, apps) {
    r.items = apps;
    r.col = Math.min(r.col, Math.max(0, apps.length - 1));
    r.el.textContent = '';
    apps.forEach(function (a) {
      var t = document.createElement('div'), n = document.createElement('div');
      t.className = a === PLUS ? 'tile plus' : 'tile';
      n.className = 'name';
      n.textContent = a.name + (a.note ? ', ' + a.note : '');
      t.appendChild(picture(a)); t.appendChild(n);
      t.addEventListener('click', function () { row = rows.indexOf(r); r.col = r.items.indexOf(a); focus(); launch(a); });
      r.el.appendChild(t);
    });
  }

  function measure(r) {
    var c = r.el.children, last = c[c.length - 1];
    r.max = last ? Math.max(0, last.offsetLeft + last.offsetWidth + 96 - 1920) : 0;
    r.mid = [].map.call(c, function (t) { return t.offsetLeft + t.offsetWidth / 2; });
  }
  // Touches only the two tiles that change and asks the page for no sizes: this runs on every key.
  function focus() {
    var r = rows[row], t = r.el.children[r.col];
    if (t === focused) return;
    if (focused) focused.classList.remove('focus');
    if (t) t.classList.add('focus');
    focused = t;
    if (r.max && t) r.el.style.transform = 'translateX(' + -Math.min(Math.max(0, r.mid[r.col] - 960), r.max) + 'px)';
  }

  var known = null; // the apps on this TV as last seen
  var layout = { main: [], all: [], hidden: [] };
  var PLUS = { name: 'Add', sign: 'plus', run: function () { openPicker(); } };
  function savedLayout() { try { return JSON.parse(localStorage.getItem('layout')); } catch (e) { return null; } }
  function save() { localStorage.setItem('layout', JSON.stringify(Layout.keys(layout))); }
  function build(installed) {
    if (!installed) { fill(rows[0], MAIN_APPS); fill(rows[1], []); settle(); return; }
    var used = {}, has = {}, icons = {}, items = [], tv = [], own = [];
    installed.forEach(function (a) { has[a.id] = true; icons[a.id] = a.iconPath; });
    var pick = function (list, home, out) {
      list.forEach(function (a) {
        var ids = a.ids.filter(function (id) { return has[id]; });
        ids.forEach(function (id) { used[id] = true; });
        if (ids.length) out.push({ key: a.name, home: home, off: a.off, name: a.name, note: a.note, color: a.color, sign: a.sign, tint: a.tint, hdmi: a.hdmi, icon: icons[ids[0]], ids: ids });
      });
    };
    pick(MAIN_APPS, 'main', items);
    pick(TV_APPS, 'all', tv);
    installed.forEach(function (a) {
      if (a.show && a.name && !used[a.id] && isStoreApp(a.id)) own.push({ key: a.id, home: 'all', name: a.name, icon: a.iconPath, ids: [a.id] });
    });
    own.sort(function (a, b) { return a.name.localeCompare(b.name); });
    [SAMSUNG_HOME, autoTile()].forEach(function (a) { a.key = a.name; a.home = 'all'; tv.push(a); });
    layout = Layout.arrange(items.concat(own, tv), savedLayout());
    show();
  }
  // The plus takes the free place among the big tiles, or the end of the lower row when they are full.
  function show() {
    var room = layout.main.length < Layout.MAX_MAIN;
    fill(rows[0], layout.main.concat(room ? [PLUS] : []));
    fill(rows[1], layout.all.concat(room ? [] : [PLUS]));
    settle();
  }
  function settle() {
    rows.forEach(measure);
    focused = null;
    if (!rows[row].items.length) row = 0;
    focus();
  }

  // ---- Hold OK on a tile: open, move, hide. The plus: bring back what is hidden. ----
  var dialog = null, moving = null;
  function openDialog(head, items, note) {
    dialog = { items: items, at: 0 };
    $('d-head').textContent = '';
    if (head.name) $('d-head').appendChild(picture(head));
    var h = document.createElement('div');
    h.textContent = head.title || head.name;
    $('d-head').appendChild(h);
    $('d-list').textContent = '';
    items.forEach(function (i) {
      var d = document.createElement('div'), x = document.createElement('span');
      d.className = 'line-item';
      if (i.app) d.appendChild(picture(i.app));
      x.textContent = i.text;
      d.appendChild(x);
      $('d-list').appendChild(d);
    });
    $('d-note').textContent = note || '';
    $('dialog').className = 'show';
    $('toast').className = '';
    markItem();
  }
  function markItem() {
    var c = $('d-list').children;
    for (var i = 0; i < c.length; i++) c[i].classList.toggle('on', i === dialog.at);
    var t = c[dialog.at], box = $('d-list');
    if (t.offsetTop < box.scrollTop) box.scrollTop = t.offsetTop;
    else if (t.offsetTop + t.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = t.offsetTop + t.offsetHeight - box.clientHeight;
  }
  function closeDialog() { dialog = null; $('dialog').className = ''; }
  function openMenu() {
    var a = rows[row].items[rows[row].col];
    if (!known || !a) return;
    if (!a.key) { openPicker(); return; }
    openDialog(a, [
      { text: 'Open', run: function () { launch(a); } },
      { text: 'Move', run: startMove },
      { text: 'Hide from the launcher', run: function () { hide(a); } }
    ], 'A hidden app stays on the TV. Bring it back with +.');
  }
  function hide(a) {
    ['main', 'all'].forEach(function (k) { layout[k] = layout[k].filter(function (x) { return x !== a; }); });
    layout.hidden.unshift(a);
    save(); show();
    toast(a.name + ' is hidden');
  }
  function openPicker() {
    if (!known) return;
    var items = layout.hidden.map(function (a) {
      return { text: a.name, app: a, run: function () {
        var to = layout.main.length < Layout.MAX_MAIN ? 'main' : 'all';
        layout.hidden = layout.hidden.filter(function (x) { return x !== a; });
        layout[to].push(a);
        row = to === 'main' ? 0 : 1;
        rows[row].col = layout[to].length - 1;
        save(); show();
        toast(a.name + ' added');
      } };
    });
    var shop = TV_APPS.filter(function (a) { return a.sign === 'store'; })[0];
    items.push({ text: 'Get a new app from the store', app: shop, run: function () { launch(shop); } });
    openDialog({ title: 'Add to the launcher' }, items, 'Hold OK on an app to move or hide it.');
  }
  function startMove() {
    moving = { app: rows[row].items[rows[row].col], before: JSON.stringify(Layout.keys(layout)), row: row, col: rows[row].col };
    document.body.className = 'moving';
    toast('Choose the place with the arrows, OK to save', true);
  }
  function endMove(keep) {
    var m = moving;
    moving = null;
    document.body.className = '';
    if (keep) { save(); toast('Saved'); return; }
    layout = Layout.arrange(layout.main.concat(layout.all, layout.hidden), JSON.parse(m.before));
    row = m.row; rows[row].col = m.col;
    show();
    toast('Not moved');
  }
  function moveKey(k) {
    var r = rows[row], from = row ? layout.all : layout.main, to = row ? layout.main : layout.all, c = r.col, d = k === KEY.LEFT ? -1 : 1;
    if (k === KEY.OK) { endMove(true); return; }
    if (k === KEY.BACK || k === KEY.EXIT || k === KEY.ESC) { endMove(false); return; }
    if (k === KEY.LEFT || k === KEY.RIGHT) {
      if (c + d < 0 || c + d >= from.length) return;
      from.splice(c, 1); from.splice(c + d, 0, moving.app);
      // Same tiles, new order: move the one node instead of drawing the row again.
      r.items.splice(c, 1); r.items.splice(c + d, 0, moving.app);
      var t = r.el.children[c];
      r.el.insertBefore(t, d < 0 ? r.el.children[c - 1] : r.el.children[c + 2] || null);
      r.col = c + d;
      measure(r); focus();
      return;
    }
    if ((k === KEY.UP && row === 0) || (k === KEY.DOWN && row === 1)) return;
    if (row === 1 && to.length >= Layout.MAX_MAIN) { toast('The top row is full. Move one app down first', true); return; }
    // Land on the tile that stands nearest on the screen.
    var other = rows[1 - row], x = r.mid[c], at = 0;
    other.mid.forEach(function (m) { if (m < x) at++; });
    from.splice(c, 1);
    at = Math.min(at, to.length);
    to.splice(at, 0, moving.app);
    row = 1 - row;
    rows[row].col = at;
    show();
  }

  // Reading the 291 apps of this TV takes it 2 s. So start with the list from last time, read again
  // when the viewer is not pressing keys, and rebuild only if something changed.
  var readAt = 0, readTimer, lastKey = 0;
  function loadApps() {
    if (!onTv) { build(null); return; }
    try { known = JSON.parse(localStorage.getItem('apps')); } catch (e) { known = null; }
    build(known);
    readApps(known ? 5000 : 0);
  }
  function readApps(delay) {
    clearTimeout(readTimer);
    readTimer = setTimeout(function () {
      if (document.hidden) return;
      if (dialog || moving) { readApps(5000); return; } // not under the viewer's hands
      if (delay && Date.now() - lastKey < 3000) { readApps(delay); return; }
      try {
        tizen.application.getAppsInfo(function (list) {
          readAt = Date.now();
          var slim = list.map(function (a) { return { id: a.id, name: a.name, show: a.show, iconPath: a.iconPath }; });
          var text = JSON.stringify(slim);
          if (text === JSON.stringify(known) || dialog || moving) return;
          known = slim;
          localStorage.setItem('apps', text);
          build(known);
        }, function (e) { window.appsError = e.name; });
      } catch (e) { window.appsError = e.name; }
    }, delay);
  }

  // OK acts when it is let go, so that holding it can mean something else.
  var okDown = false, okTimer = null;
  function okPressed() {
    if (okDown) return; // the TV repeats a held key
    okDown = true;
    okTimer = setTimeout(function () { okTimer = null; if (!dialog && !moving) openMenu(); }, 600);
  }
  function okReleased() {
    var short = okTimer !== null;
    clearTimeout(okTimer);
    okTimer = null; okDown = false;
    if (!short) return;
    if (moving) moveKey(KEY.OK);
    else if (dialog) { var i = dialog.items[dialog.at]; closeDialog(); i.run(); }
    else launch(rows[row].items[rows[row].col]);
  }
  // Leaving in the middle of something: nothing half done waits for the return.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) return;
    if (dialog) closeDialog();
    if (moving) endMove(false);
  });
  document.addEventListener('keyup', function (e) { if (e.keyCode === KEY.OK && okDown) okReleased(); });
  function dialogKey(k) {
    if (k === KEY.UP) dialog.at = Math.max(0, dialog.at - 1);
    else if (k === KEY.DOWN) dialog.at = Math.min(dialog.items.length - 1, dialog.at + 1);
    else if (k === KEY.BACK || k === KEY.EXIT || k === KEY.ESC) { closeDialog(); return; }
    else return;
    markItem();
  }
  document.addEventListener('keydown', function (e) {
    var r = rows[row], k = e.keyCode, ours = false;
    for (var n in KEY) if (KEY[n] === k) ours = true;
    if (!ours) return;
    lastKey = Date.now();
    if (k !== KEY.OK && (dialog || moving)) { e.preventDefault(); if (dialog) dialogKey(k); else moveKey(k); return; }
    switch (e.keyCode) {
      case KEY.LEFT: r.col = Math.max(0, r.col - 1); break;
      case KEY.RIGHT: r.col = Math.min(r.items.length - 1, r.col + 1); break;
      case KEY.UP: row = 0; break;
      case KEY.DOWN: if (rows[1].items.length) row = 1; break;
      case KEY.OK: okPressed(); break;
      case KEY.BACK: case KEY.EXIT: case KEY.ESC: row = 0; r = rows[0]; r.col = 0; break;
      default: return;
    }
    e.preventDefault();
    focus();
  });
  // Exit would close the launcher for good. Hold the key only while we are in front, so it keeps its
  // meaning everywhere else. A long press is the TV's own way out and still closes us.
  function holdExit(want) {
    if (!onTv) return;
    try {
      tizen.tvinputdevice[want ? 'registerKey' : 'unregisterKey']('Exit');
      window.exitHeld = want;
    } catch (e) { window.exitError = e.name + ' ' + e.message; }
  }
  // The store, the settings or Samsung's bar may have changed the apps; otherwise a look now and then is enough.
  function lookAgain() {
    var l = window.lastLaunch;
    if (Date.now() - readAt > 600000 || (l && /store|volt|csfs|menu/.test(l.id))) readApps(3000);
  }
  // Coming back from an app: new or removed apps and the weather may have changed.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { holdExit(false); service('hidden'); return; }
    busy = false; holdExit(true); tick(); service('visible');
    lookAgain();
    if (Date.now() - weatherAt > 600000) weather();
  });

  // Samsung's settings and bar only lie over us: closing them gives the focus back, with no other event.
  window.addEventListener('focus', function () { busy = false; holdExit(true); service('visible'); lookAgain(); });
  window.addEventListener('blur', function () { holdExit(false); clearTimeout(okTimer); okTimer = null; okDown = false; });

  tick(); setInterval(tick, 1000);
  weather(); setInterval(weather, 20 * 60 * 1000);
  loadApps();
  holdExit(true);
  if (onTv) startService();
})();
