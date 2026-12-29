import type { Cause, TimingMissionId } from '@lab/sim';

/** Mission wording from docs/labs/lab-3-timing.md. */
export const MISSION_TEXT: Record<TimingMissionId, { name: string; brief: string; needs: string; hints: [string, string, string] }> = {
  1: {
    name: 'Find the bad clock',
    brief: 'One satellite’s clock is wrong, and it spoils the whole position. Find it, and work out its timing error.',
    needs: 'satellite, and error within 25%',
    hints: [
      'One bad satellite can make good ones look bad.',
      'If you remove the faulty one, the rest agree.',
      'Switch off one satellite at a time and compare the total residual, not the largest. For the error: 1 ns is about 0.3 m.',
    ],
  },
  2: {
    name: 'Choose four',
    brief: 'Eight satellites are in view, but this receiver can use only four. Choose the four that give the best position.',
    needs: 'PDOP within 15% of the best',
    hints: [
      'Measurements from nearly the same direction repeat the same information.',
      'Spread-out satellites give a lower PDOP.',
      'Include low satellites on both sides, plus some high ones.',
    ],
  },
  3: {
    name: 'Clock or reflection?',
    brief: 'One satellite is wrong. Either its clock is off, or its signal bounced off something. Use 12 minutes of data to decide.',
    needs: 'satellite and cause',
    hints: [
      'The two faults behave differently over time.',
      'A reflected path is always longer than the direct one.',
      'Is the offset steady, or does it change? Is the satellite low in the sky?',
    ],
  },
};
export const CAUSE: Record<Cause, string> = { clock: 'Clock fault', reflection: 'Reflected signal' };

export type PanelId = 'A' | 'B' | 'C';
/** Each warm-up leads into the mission with the same number. */
export const WARM_UPS: Record<PanelId, { mission: TimingMissionId; name: string; task: string; question: string; options: string[]; answer: number; wrong: string; right: string }> = {
  A: {
    mission: 1,
    name: 'Whose clock is wrong?',
    task: 'Change one clock at a time and watch the position error.',
    question: 'Which clock error moves the position?',
    options: ['The receiver’s', 'One satellite’s', 'Both the same'],
    answer: 1,
    wrong: 'Not quite. Set one error to zero, move the other, and read the position error.',
    right: 'Right. The receiver’s error is the same for every signal, so the solution absorbs it. One satellite’s error is not shared, so it moves the position.',
  },
  B: {
    mission: 2,
    name: 'Where are the satellites?',
    task: 'Each dot is one position fix with the same signal noise. Move the satellites together and apart.',
    question: 'With the same noise, when are positions worst?',
    options: ['Spread out', 'Close together', 'No difference'],
    answer: 1,
    wrong: 'Not quite. Keep the noise fixed and move the satellites. Watch how far the dots scatter.',
    right: 'Right. Bunched satellites all measure nearly the same thing, so small errors grow. PDOP is the number for this.',
  },
  C: {
    mission: 3,
    name: 'What’s in the way?',
    task: 'Add atmospheric delay, then a reflected signal on the low satellite S1. Compare the extra distances.',
    question: 'Which satellites does the atmosphere delay most?',
    options: ['Low ones', 'High ones', 'All the same'],
    answer: 0,
    wrong: 'Not quite. Set an atmospheric delay and compare the extra distance of S1 with S3.',
    right: 'Right. A low signal crosses more air. A reflection also adds distance, but only to the satellite whose signal bounced.',
  },
};
export const nameOf = (i: number) => `S${i + 1}`;
