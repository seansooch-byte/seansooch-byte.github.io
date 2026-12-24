// The two lights of the place, and how each is printed. Directions point to the light; x is right and z is towards the first camera.
export const linear = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
const towards = (left, high) => { const a = left * Math.PI / 180, e = high * Math.PI / 180; return [-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };
const of = (hex, k = 1) => linear(hex).map(c => +(c * k).toFixed(4));
export const LOOKS = {
  day: { bake: { dir: towards(62, 18), sun: [7.0, 6.55, 5.75], sky: [.41, .418, .435], radius: .011, reach: { x0: 2, x1: 14, z0: 3, z1: 8 } },
    print: { high: of('#f6efe3'), low: of('#fbf6ec'), brim: of('#ebe4d8'), sea: of('#e1dacd'), haze: of('#f6efe3'), far: 420, ground: of('#f6efe3', .945), plaster: of('#f6efe3', .93), wall: [.66, .77], coping: of('#f6efe3', .98), joint: .3,
      red: of('#791c29', .95), ease: .85, slab: [.0130, .0220, .0340], brass: of('#997439', .8), lamp: 1 } },
  night: { bake: { dir: towards(-150, 17), sun: [4.6, 3.7, 2.6], sky: [.05, .075, .115], radius: .02, reach: { x0: 9, x1: 3, z0: 14, z1: 3 } },
    print: { high: of('#111d29'), low: of('#1a2936'), brim: of('#16232f'), sea: of('#0f1a25'), haze: of('#111d29'), far: 420, pool: [3, -34, 1 / 30, .3], ground: of('#25323d'), plaster: of('#f3e8d6', .125), wall: [.5, .8], coping: of('#4a5660'), joint: .35,
      red: of('#791f2a', .41), ease: .9, slab: [.0060, .0100, .0160], brass: of('#997439', .45), lamp: .94 } },
};
// the colors, posted: the day's light on white and navy, with a flag's red
LOOKS.usa = { maps: 'day', print: { ...LOOKS.day.print, high: of('#f3f6fa'), low: of('#fafcfe'), brim: of('#e5eaf2'), sea: of('#d6deea'), haze: of('#f3f6fa'), ground: of('#f3f6fa', .945), plaster: of('#f3f6fa', .93), coping: of('#f3f6fa', .98), red: of('#b01e33', .95), slab: of('#0a2342') } };
