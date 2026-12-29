/** Real stars: right ascension in hours, declination in degrees, brightness (magnitude, lower is brighter). */
const STARS: Record<string, [number, number, number]> = {
  Betelgeuse: [5.919, 7.41, 0.5], Rigel: [5.242, -8.2, 0.1], Bellatrix: [5.419, 6.35, 1.6], Mintaka: [5.533, -0.3, 2.2], Alnilam: [5.604, -1.2, 1.7], Alnitak: [5.679, -1.94, 1.8],
  Saiph: [5.796, -9.67, 2.1], Meissa: [5.586, 9.93, 3.4], Aldebaran: [4.599, 16.51, 0.9], Elnath: [5.438, 28.61, 1.7], ZetaTau: [5.627, 21.14, 3], Alcyone: [3.791, 24.11, 2.9],
  EpsTau: [4.477, 19.18, 3.5], GammaTau: [4.33, 15.63, 3.7], Castor: [7.577, 31.89, 1.6], Pollux: [7.755, 28.03, 1.1], Alhena: [6.629, 16.4, 1.9], Tejat: [6.383, 22.51, 2.9],
  Mebsuta: [6.732, 25.13, 3], Wasat: [7.335, 21.98, 3.5], Mekbuda: [7.068, 20.57, 3.9], Sirius: [6.752, -16.72, -1.5], Mirzam: [6.378, -17.96, 2], Wezen: [7.14, -26.39, 1.8],
  Adhara: [6.977, -28.97, 1.5], Aludra: [7.402, -29.3, 2.4], Procyon: [7.655, 5.22, 0.4], Gomeisa: [7.453, 8.29, 2.9], Capella: [5.278, 46, 0.1], Menkalinan: [5.992, 44.95, 1.9],
  ThetaAur: [5.995, 37.21, 2.6], IotaAur: [4.95, 33.17, 2.7], Arneb: [5.545, -17.82, 2.6], Nihal: [5.471, -20.76, 2.8],
};
const LINES = [
  ['Betelgeuse', 'Bellatrix', 'Mintaka', 'Alnilam', 'Alnitak', 'Betelgeuse', 'Meissa', 'Bellatrix'], ['Alnitak', 'Saiph', 'Rigel', 'Mintaka'],
  ['ZetaTau', 'Aldebaran', 'GammaTau', 'EpsTau', 'Elnath'], ['Castor', 'Mebsuta', 'Tejat'], ['Pollux', 'Wasat', 'Mekbuda', 'Alhena'], ['Castor', 'Pollux'],
  ['Mirzam', 'Sirius', 'Wezen', 'Adhara'], ['Wezen', 'Aludra'], ['Procyon', 'Gomeisa'], ['Capella', 'Menkalinan', 'ThetaAur', 'Elnath', 'IotaAur', 'Capella'], ['Arneb', 'Nihal'],
];
const NAMED = ['Betelgeuse', 'Rigel', 'Sirius', 'Aldebaran', 'Capella', 'Pollux', 'Procyon'];
/** Facing south with north up, right ascension grows to the left. */
const at = (name: string): [number, number] => {
  const [ra, dec] = STARS[name]!;
  return [(5.9 - ra) * 15 * 10, (8 - dec) * 10];
};

/** The sky around Orion, high over Mumbai on January evenings. A backdrop for full-screen moments only. */
export function NightSky({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-480 -430 860 860" preserveAspectRatio="xMidYMid slice" className={`font-mono text-[11px] ${className}`} aria-hidden="true">
      {LINES.map((l, i) => (
        <path key={i} d={`M${l.map((s) => at(s).join(' ')).join('L')}`} fill="none" stroke="var(--color-rule)" strokeWidth="1" />
      ))}
      {Object.entries(STARS).map(([name, [, , mag]]) => {
        const [x, y] = at(name);
        return (
          <g key={name}>
            <circle cx={x} cy={y} r={Math.max(1.4, 5.2 - mag * 1.15)} fill={name === 'Betelgeuse' || name === 'Aldebaran' ? 'var(--color-orange-light)' : 'var(--color-ink)'} />
            {NAMED.includes(name) && (
              <text x={x + 11} y={y + 4} fill="var(--color-ink-2)">
                {name}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
