// The picture behind the launcher follows the real sunrise and sunset. now, rise, set: minutes since midnight.
var Scene = {
  phase: function (now, rise, set) {
    if (now < rise - 40 || now >= set + 40) return 'night';
    if (now < rise + 75) return 'dawn';
    return now < set - 75 ? 'day' : 'evening';
  }
};
