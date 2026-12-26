// Which tile stands where. saved = { main: [keys], all: [keys], hidden: [keys] } or null before the first change.
var Layout = {
  MAX_MAIN: 6,
  // items: { key, home: 'main' or 'all', off: true when hidden at first }, only what this TV has now.
  arrange: function (items, saved) {
    var out = { main: [], all: [], hidden: [] }, by = {}, placed = {};
    items.forEach(function (i) { by[i.key] = i; });
    ['main', 'all', 'hidden'].forEach(function (row) {
      ((saved && saved[row]) || []).forEach(function (k) {
        if (by[k] && !placed[k]) { placed[k] = true; out[row].push(by[k]); }
      });
    });
    // Newly installed apps come first in the lower row, where they are noticed.
    var fresh = { main: [], all: [], hidden: [] };
    items.forEach(function (i) {
      if (!placed[i.key]) fresh[i.off ? 'hidden' : saved ? 'all' : i.home].push(i);
    });
    ['main', 'all', 'hidden'].forEach(function (row) { out[row] = fresh[row].concat(out[row]); });
    return out;
  },
  keys: function (l) {
    var k = function (i) { return i.key; };
    return { main: l.main.map(k), all: l.all.map(k), hidden: l.hidden.map(k) };
  }
};
if (typeof module !== 'undefined') module.exports = Layout;
