// Ids as this TV (UE55TU7103, Tizen 5.5) reports them.
var MAIN_APPS = [
  { name: 'TizenBrew', color: 'linear-gradient(180deg,#3a4256,#171b26)', ids: ['xvvl3S1bvH.TizenBrewStandalone'] },
  { name: 'Netflix', color: 'linear-gradient(180deg,#1c1c1e,#000)', ids: ['org.tizen.netflix-app'] },
  { name: 'Prime Video', off: true, color: 'linear-gradient(180deg,#1f9be6,#0b5fc0)', ids: ['org.tizen.primevideo'] },
  { name: 'Stremio', color: 'linear-gradient(180deg,#272046,#100c24)', ids: ['IkWsFHtOY9.Stremio'] },
  { name: 'Apple TV', color: 'linear-gradient(180deg,#3a3a3d,#0c0c0e)', ids: ['com.samsung.tv.aria-video'] },
  { name: 'Internet', color: 'linear-gradient(180deg,#7391ff,#3f5fe0)', ids: ['org.tizen.browser', 'com.samsung.tv.knox-browser'] }
];
// off: hidden until the viewer adds it with the plus tile.
// Samsung's own apps worth a button. Its com.samsung.tv.coba.* screens answer "launched" but never
// appear (measured 2026-12-26), so these are the ones that really come up.
var TV_APPS = [
  { name: 'Source (HDMI)', sign: 'hdmi', tint: '#5aa9ff,#1f6fe0', hdmi: true, ids: ['org.tizen.tv-viewer'] },
  { name: 'Live TV', sign: 'antenna', tint: '#ff7d6b,#dd3b4a', ids: ['org.tizen.tv-viewer'] },
  { name: 'Settings', sign: 'settings', tint: '#9aa3b2,#5b6474', ids: ['org.tizen.menu'] },
  { name: 'App store', sign: 'store', tint: '#4fd1c0,#1a9488', ids: ['com.samsung.tv.store', 'org.volt.apps'] },
  { name: 'Gallery', off: true, sign: 'photo', tint: '#ffb75a,#f07f2e', ids: ['com.samsung.tv.gallery'] },
  { name: 'YouTube', ids: ['9Ur5IzDKqV.TizenYouTube'] }
];
// The TV also lists its factory menu, Smart Hub reset, hotel mode and so on as normal
// apps. So never show the raw list: only store apps, whose package is 10 random letters
// or digits, and not Samsung's own helpers among them.
function isStoreApp(id) {
  return /^[A-Za-z0-9]{10}\./.test(id) && !/^EvEkran001\.|service|emanual|DeviceCare|PrivacyChoices|AirPlay|WebLauncher|AccountExtension|cmsWebApp/i.test(id);
}
// Place for the weather, sunrise and sunset: change it to yours (example: London).
var PLACE = { lat: 51.51, lon: -0.13 };
