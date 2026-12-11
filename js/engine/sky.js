/* ===== Gematria engine · Sun and Moon positions ===== */
/* --- Sun & Moon (tropical, low precision ~0.3°) --- */
const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const rad = x => x * Math.PI / 180, norm = x => ((x % 360) + 360) % 360;
function sky(ms) {
  const jd = ms / DAY + 2440587.5, T = (jd - 2451545) / 36525, dd = jd - 2451545;
  const moon = norm(218.32 + 481267.881 * T + 6.29 * Math.sin(rad(135.0 + 477198.87 * T)) - 1.27 * Math.sin(rad(259.3 - 413335.36 * T))
    + 0.66 * Math.sin(rad(235.7 + 890534.22 * T)) + 0.21 * Math.sin(rad(269.9 + 954397.74 * T))
    - 0.19 * Math.sin(rad(357.5 + 35999.05 * T)) - 0.11 * Math.sin(rad(186.5 + 966404.03 * T)));
  const g = rad(357.528 + 0.9856003 * dd);
  const sun = norm(280.460 + 0.9856474 * dd + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g));
  const near = x => Math.min(x % 30, 30 - (x % 30)) < 1.2;
  const el = norm(moon - sun), illum = Math.round((1 - Math.cos(rad(el))) / 2 * 100), age = Math.floor(el / 360 * 29.530588853);
  const PH = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
  const phase = PH[Math.floor(((el + 22.5) % 360) / 45)];
  return { moon: SIGNS[Math.floor(moon / 30)], moonNear: near(moon), sun: SIGNS[Math.floor(sun / 30)], sunNear: near(sun), phase, illum, age };
}
