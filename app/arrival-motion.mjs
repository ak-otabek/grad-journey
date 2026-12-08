// Start the descent as the opening pullback settles behind the white mark.
export const DESCENT_START = 950;
export const INTRO_LENGTH = DESCENT_START + 4880;

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (time, first, last) => {
  const u = Math.max(0, Math.min(1, (time - first) / (last - first)));
  return u * u * (3 - 2 * u);
};

export function arrivalFrame(time) {
  const descent = time - DESCENT_START;
  const globeBlend = mix(descent, 2510, 3770);
  const logoExit = mix(descent, 2950, 4090);
  return {
    world: globeBlend,
    regional: descent >= 1390,
    logo: (1 - logoExit) * mix(time, 240, 730),
    logoScale: lerp(.91, 1, mix(time, 240, 820)) * (1 - .045 * logoExit),
    localPush: mix(descent, 2590, 4540),
    smear: .19 * mix(descent, 1210, 1460) * (1 - mix(descent, 1610, 2210)),
  };
}
