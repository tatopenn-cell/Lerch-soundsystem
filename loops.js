// The loops of the session: sets of three scenes (GROOVE, BUILD, BREAK) for kick, hats, snare, bass, acid, pad and polylog, one bar each, in the minor palette of the page.
// k, h, s: 16 steps, x a hit, X an accent, . a rest (k kick, h hats, s snare: the snare is the note 38 of the HATS track, as in the drum map of General MIDI).
// b, a, l: 16 steps, a hex digit is the semitone above the root (0..f), . a rest (b bass, a acid, l polylog). p: the semitones of the pad chord, as hex digits. bd: the length of a bass note in steps.
// The loops are made to be mixed: they have no tempo (loading never touches the BPM) and one key for all the sets, the root A (MIDI 45), moved by the key that the page asks for.
// The bass is an octave under the root, the pad an octave over, the polylog two.
window.LOOPSETS = {
  TECHNO: { scenes: [
    { name: 'GROOVE', k: 'x...x...x...x...', h: '..x...x...x...x.', s: '....x.......x...', b: '..0...0...0...0.', a: '0.0.3.0.0.5.0.7.', l: '7.....a.7.....c.', p: '037' },
    { name: 'BUILD', k: 'x...x...x...x.xx', h: 'x.x.x.x.x.x.x.xx', s: '....x.......x.xx', b: '0.0.0.0.0.0.0.0.', a: '0.3.5.7.0.3.5.a.', l: '7.a.c.a.7.a.c.f.', p: '037' },
    { name: 'BREAK', k: '', h: '..x...x...x...x.', s: '', b: '0...............', a: '', l: '7...a...c...a...', p: '037' }] },
  'TECHNO DRIVING': { scenes: [
    { name: 'GROOVE', k: 'x...x...x...x...', h: 'x.x.x.x.x.x.x.x.', s: '....x.......x...', b: '.0.0.0.0.0.0.0.0', a: '0.0.0.3.0.0.5.0.', l: '', p: '07' },
    { name: 'BUILD', k: 'x...x...x...x...', h: 'xxx.xxx.xxx.xxx.', s: '....x...x...x.x.', b: '.0.0.3.0.0.0.5.3', a: '0.3.0.5.0.7.0.a.', l: '7.....7.....a...', p: '07' },
    { name: 'BREAK', k: 'x...............', h: '', s: '', b: '', a: '0...3...5...3...', l: '7...a...7...c...', p: '037' }] },
  'TECHNO MINIMAL': { scenes: [
    { name: 'GROOVE', k: 'x...x...x...x...', h: '..x...x...x...x.', s: '', b: '.0.....0..0.....', a: '', l: '..7.....a.......', p: '' },
    { name: 'BUILD', k: 'x...x...x...x...', h: 'x.x.x.x.x.x.x.x.', s: '................', b: '.0...0...0...0..', a: '0.......3.......', l: '..7...a...7...c.', p: '03' },
    { name: 'BREAK', k: '', h: '..x.......x.....', s: '', b: '', a: '', l: '7.......a.......', p: '07' }] },
  'TECHNO DETROIT': { scenes: [
    { name: 'GROOVE', k: 'x...x...x...x...', h: '..x...x...x...x.', s: '....x.......x...', b: '0...0...0..30...', a: '', l: '7.a.7.c.7.a.7.f.', p: '037a' },
    { name: 'BUILD', k: 'x...x...x...x...', h: 'x.x.x.x.x.x.x.x.', s: '....x.......x...', b: '0.3.5.0.0.3.5.7.', a: '7.a.c.a.7.a.c.f.', l: 'c.a.7.a.c.a.7.5.', p: '037a' },
    { name: 'BREAK', k: '', h: '', s: '', b: '0...............', a: '', l: '7...a...c...a...', p: '037a' }] },
  HOUSE: { scenes: [
    { name: 'GROOVE', k: 'x...x...x...x...', h: '..X...X...X...X.', s: '....x.......x...', b: '.0..0..0.0..0.0.', a: '', l: '7..a..c..a..7...', p: '037a' },
    { name: 'BUILD', k: 'x...x...x...x...', h: 'x.x.x.x.x.x.x.x.', s: '....x.......x.x.', b: '0.0.3.0.0.5.3.0.', a: '7...a...7...c...', l: 'c.a.7.a.c.a.7.a.', p: '037a' },
    { name: 'BREAK', k: '', h: '', s: '', b: '0...............', a: '', l: '7.......a.......', p: '037a' }] },
  ACID: { scenes: [
    { name: 'GROOVE', k: 'x...x...x...x...', h: '..x...x...x...x.', s: '....x.......x...', b: '0...0...0...0...', a: '0.0.3.0.5.0.7.3.', l: '', p: '07' },
    { name: 'BUILD', k: 'x...x...x...x.x.', h: 'x.x.x.x.x.x.x.x.', s: '....x.......x.x.', b: '0.0.0.0.0.0.0.0.', a: '0030500a0030507c', l: '', p: '07c' },
    { name: 'BREAK', k: '', h: '..x...x...x...x.', s: '', b: '', a: '0...3...5...7...', l: '', p: '07' }] },
  GOA: { scenes: [
    { name: 'GROOVE', k: 'x...x...x...x...', h: '.x.x.x.x.x.x.x.x', s: '', b: '.0.0.0.0.0.0.0.0', a: '0.0.7.0.0.7.a.7.', l: '7.....c.7.....f.', p: '07' },
    { name: 'BUILD', k: 'x...x...x...x...', h: 'xxxxxxxxxxxxxxxx', s: '....x.......x...', b: '.0.0.3.3.0.0.5.5', a: '07a707a707a7c7a7', l: '7.a.c.f.c.a.7.a.', p: '07c' },
    { name: 'BREAK', k: '', h: '..x...x...x...x.', s: '', b: '0.......3.......', a: '0...7...a...7...', l: '7...c...f...c...', p: '037' }] },
  BREAKS: { scenes: [
    { name: 'GROOVE', k: 'x..x..x...x..x..', h: 'x.xxx.x.x.xxx.x.', s: '....x.......x...', b: '0..0....0..0..0.', a: '0..3..5...0..7..', l: '..a...c...a...7.', p: '037' },
    { name: 'BUILD', k: 'x..x..x.x.x..x.x', h: 'xxxxxxxxxxxxxxxx', s: '....x..x....x.x.', b: '0..0..0.0..0..0.', a: '0.3.5.7.a.7.5.3.', l: '7.a.c.f.c.a.7.a.', p: '037' },
    { name: 'BREAK', k: '....x.......x...', h: '..x...x...x...x.', s: '', b: '', a: '', l: '..a...c...a...7.', p: '037' }] },
  'DRUM AND BASS': { bd: 3, scenes: [
    { name: 'GROOVE', k: 'x.........x.....', h: 'x.x.x.x.x.x.x.x.', s: '....x.......x...', b: '0.......3.....0.', a: '', l: '7.......a.......', p: '037' },
    { name: 'BUILD', k: 'x.........x...x.', h: 'xxxxxxxxxxxxxxxx', s: '....x.......x.x.', b: '0.....3.....5.0.', a: '0...3...5...7...', l: '7...a...c...a...', p: '037a' },
    { name: 'BREAK', k: '', h: '..x...x...x...x.', s: '....x.......x...', b: '0...............', a: '', l: '7...............', p: '037' }] },
  AMBIENT: { scenes: [
    { name: 'GROOVE', k: 'x.......x.......', h: '..x.......x.....', s: '', b: '0.......7.......', a: '', l: '7...a...c...a...', p: '037a' },
    { name: 'BUILD', k: 'x...............', h: '..x...x...x...x.', s: '', b: '0.......7.......', a: '', l: '7.a.c.a.7.a.c.f.', p: '037a' },
    { name: 'BREAK', k: '', h: '', s: '', b: '', a: '', l: '7.......c.......', p: '037' }] }
};
// the clip of one track of a scene: { bars, auto, notes: [[step, note, dur, vel, targets]] }, or null when the scene has nothing for it
window.loopClip = (set, scene, track, key) => {
  const S = window.LOOPSETS[set], sc = S.scenes[scene], r = key === undefined ? 45 : key, hex = c => parseInt(c, 16), notes = [];
  const hits = (str, note) => { for (let i = 0; i < (str || '').length; i++) if (str[i] === 'x' || str[i] === 'X') notes.push([i, note, 1, str[i] === 'X' ? 127 : (i % 4 === 0 ? 105 : 90), 0]); };
  const tune = (str, root, dur) => { for (let i = 0; i < (str || '').length; i++) if (str[i] !== '.') notes.push([i, root + hex(str[i]), dur, i % 4 === 0 ? 110 : 95, 0]); };
  if (track === 0) hits(sc.k, 55);
  else if (track === 1) { hits(sc.h, 42); hits(sc.s, 38); }
  else if (track === 2) tune(sc.b, r - 12, S.bd || 1);
  else if (track === 3) tune(sc.a, r, 1);
  else if (track === 4) { for (const c of (sc.p || '')) notes.push([0, r + 12 + hex(c), 16, 90, 0]); }
  else if (track === 5) tune(sc.l, r + 24, 1);
  return notes.length ? { bars: 1, auto: false, notes } : null;
};
