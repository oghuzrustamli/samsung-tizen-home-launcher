// Our own signs for the TV's functions. App logos are not shipped: the TV's own icon files are shown.
var LINE = {
  hdmi: 'M7 15h34v9l-6 8H13l-6-8zM15 23h18',
  antenna: 'M6 17h36v23H6zM15 6l9 11 9-11',
  settings: 'M7 13h18M35 13h6M7 24h5M22 24h19M7 35h20M37 35h4M30 8v10M17 19v10M32 30v10',
  store: 'M8 8h12v12H8zM28 8h12v12H28zM8 28h12v12H8zM34 28v12M28 34h12',
  photo: 'M6 10h36v28H6zM6 32l11-10 9 9 6-6 10 9M32 18h.1',
  home: 'M7 22L24 8l17 14v18H29V29H19v11H7z',
  plus: 'M24 10v28M10 24h28',
  auto: 'M39 25a15 15 0 1 1-4.500-11.700M36 6v8h-8'
};
function lineSign(name) {
  var p = LINE[name];
  if (!p) return '';
  return '<svg class="line" viewBox="0 0 48 48">' + '<path d="' + p + '" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
