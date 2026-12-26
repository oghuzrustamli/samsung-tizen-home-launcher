// node test/layout_test.js
var L = require('../app/layout.js'), assert = require('assert');
var it = function (key, home, off) { return { key: key, home: home, off: off }; };
var A = [it('yt', 'main'), it('nf', 'main'), it('pv', 'main', true), it('ib', 'all'), it('hdmi', 'all'), it('gal', 'all', true)];
var is = function (l, m, a, h, what) { assert.deepEqual(L.keys(l), { main: m, all: a, hidden: h }, what); console.log('ok', what); };
is(L.arrange(A, null), ['yt', 'nf'], ['ib', 'hdmi'], ['pv', 'gal'], 'first start hides Prime Video and Gallery');
var s = { main: ['nf', 'pv', 'yt'], all: ['hdmi', 'ib'], hidden: ['gal'] };
is(L.arrange(A, s), ['nf', 'pv', 'yt'], ['hdmi', 'ib'], ['gal'], 'the saved order wins');
is(L.arrange(A.slice(1), s), ['nf', 'pv'], ['hdmi', 'ib'], ['gal'], 'an app deleted from the TV disappears');
is(L.arrange(A.concat([it('new', 'all')]), s), ['nf', 'pv', 'yt'], ['new', 'hdmi', 'ib'], ['gal'], 'a new app comes first below');
is(L.arrange(A, { main: ['yt', 'yt'], all: ['yt', 'nope'] }), ['yt'], ['nf', 'ib', 'hdmi'], ['pv', 'gal'], 'broken saved data loses nothing');
