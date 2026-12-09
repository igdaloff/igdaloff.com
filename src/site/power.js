// The "off" in Igdaloff is the site's power switch. Clicking it is also the opt-in for sound.

const { reduceMotion } = require('./util');
const palette = require('./palette');
const { setHum, crackle, getAudio } = require('./audio');
const electric = require('./electric');

const btn = document.getElementById('power');
const face = btn.querySelector('span');
const nameRest = document.querySelector('.name-rest');
const themeMeta = document.querySelector('meta[name="theme-color"]');

let powered = false;
let touched = false; // once the switch has been used, the hint never plays
let timers = [];

// Lights do not crossfade. They catch, drop, catch again, sag, then hold.
const BROWNOUT_ON = [
  [0, 'on'],
  [50, 'off'],
  [95, 'on'],
  [170, 'off'],
  [215, 'sag'],
  [430, 'on']
];
const BROWNOUT_OFF = [
  [0, 'off'],
  [60, 'sag'],
  [110, 'off']
];

// One frame of the lights: palette, sag, hum, and everything drawn from the palette
function lights(state) {
  document.body.classList.toggle('on', state !== 'off');
  document.body.classList.toggle('sag', state === 'sag');
  palette.refresh();
  if (themeMeta) themeMeta.content = palette.palette.paper;
  setHum(state === 'on' ? 1 : state === 'sag' ? 0.4 : 0, state === 'off' && !powered ? 0.06 : 0.01);
  if (state !== 'off' || powered) crackle(0.8);
}

function setPower(on) {
  powered = on;
  touched = true;
  document.body.classList.remove('peek');
  timers.forEach(clearTimeout);
  timers = [];
  if (on) getAudio(); // created inside the click, so the browser allows it

  nameRest.classList.toggle('gone', on);
  nameRest.classList.remove('back');
  if (!on) {
    void nameRest.offsetWidth; // restart the flicker back in
    nameRest.classList.add('back');
  }
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', on ? 'Turn site off' : 'Turn site on');
  face.textContent = on ? 'on' : 'off';
  btn.classList.remove('flip');
  void btn.offsetWidth; // restart the flip
  btn.classList.add('flip');

  if (reduceMotion.matches) lights(on ? 'on' : 'off');
  else (on ? BROWNOUT_ON : BROWNOUT_OFF).forEach(([t, state]) => timers.push(setTimeout(() => lights(state), t)));

  electric.surge(on);
}

btn.addEventListener('click', () => setPower(!powered));

// Pointing at "off" cuts the lights for a look at the wiring. Clicking makes it stick.
function peek(on) {
  touched = true;
  document.body.classList.toggle('peek', on && !powered);
  palette.refresh();
}
btn.addEventListener('pointerenter', e => e.pointerType === 'mouse' && peek(true));
btn.addEventListener('pointerleave', () => peek(false));
btn.addEventListener('focus', () => btn.matches(':focus-visible') && peek(true));
btn.addEventListener('blur', () => peek(false));

// The hint. Few people would think to point at a word in a name, so once per visit, a few seconds
// in, the switch shorts: its underline sparks and the lights stutter out long enough to glimpse
// the wiring. It never plays once the switch has been used, and not with reduced motion.
const HINT = [
  [0, true],
  [90, false],
  [180, true],
  [240, false]
];
if (!reduceMotion.matches && !sessionStorage.getItem('hinted')) {
  setTimeout(() => {
    if (touched || document.hidden) return;
    sessionStorage.setItem('hinted', '1');
    electric.jolt(btn);
    document.body.classList.add('blip');
    HINT.forEach(([t, dark]) =>
      setTimeout(() => {
        if (touched) return;
        document.body.classList.toggle('peek', dark);
        palette.refresh();
      }, 120 + t)
    );
    setTimeout(() => document.body.classList.remove('blip'), 500);
  }, 3500);
}
