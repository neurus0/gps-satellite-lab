import type { PositionMissionId } from '@lab/sim';

/** Mission wording from docs/labs/lab-2-positioning.md. */
export const MISSION_TEXT: Record<PositionMissionId, { name: string; brief: string; needs: string; hints: [string, string, string] }> = {
  1: {
    name: 'Three circles',
    brief: 'A receiver is hidden on this map. Each beacon tells you how far away it is. Find it.',
    needs: 'within 1.0 km',
    hints: ['One distance puts you somewhere on a circle.', 'You must be on every circle at once.', 'Draw two circles, find both crossings, then test each against the third beacon.'],
  },
  2: {
    name: 'Time is distance',
    brief: 'Now the beacons send only a time: how long their signal took to arrive. Find the receiver.',
    needs: 'within 1.0 km',
    hints: ['A signal’s travel time tells you how far it came.', 'd = c × t. Light covers about 0.2998 km in 1 µs.', 'Convert all three times first. Then this is Mission 1 again.'],
  },
  3: {
    name: 'Imperfect signals',
    brief: 'Every distance is now wrong by up to 3 km. Give the best estimate of the receiver’s position.',
    needs: 'within 1.5 km of the best estimate',
    hints: ['With real measurements, the circles don’t meet at one point.', 'The best estimate makes the squared residuals add up to as little as possible.', 'Look for the small region between the circles. Avoid trusting any single crossing.'],
  },
  4: {
    name: 'The liar',
    brief: 'One of these five beacons is faulty. Name it, then find the receiver without its help.',
    needs: 'faulty beacon, and within 2.0 km',
    hints: ['One beacon disagrees with the rest.', 'A good group of beacons gives small residuals together.', 'Leave out one beacon at a time. When do the others agree?'],
  },
};

/** Mission 1 reveals its beacons one at a time. Each step asks this first. */
export const COUNTS = [
  { value: 'many', name: 'Infinitely many' },
  { value: 'two', name: 'Two' },
  { value: 'one', name: 'One' },
] as const;
export const STEPS = [
  { answer: 'many', wrong: 'Type A’s distance under Circle. Every point on that circle fits.', next: 'Beacon B' },
  { answer: 'two', wrong: 'Draw both circles. Count the places where they cross.', next: 'Beacon C' },
  { answer: 'one', wrong: 'Draw all three circles. How many places lie on every one?', next: null },
] as const;
