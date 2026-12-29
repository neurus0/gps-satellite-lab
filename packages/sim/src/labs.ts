import { CORE_POSITION_MISSIONS, gradePosition, isValidPosition, POSITION_MISSION_IDS, positionMission, type PositionAnswer, type PositionMissionId } from './gnss/positioning.ts';
import { CORE_TIMING_MISSIONS, gradeTiming, isValidTiming, TIMING_MISSION_IDS, timingMission, type TimingAnswer, type TimingMissionId } from './gnss/timing.ts';
import { CORE_ORBIT_MISSIONS, gradeOrbit, isValidRelease, ORBIT_MISSION_IDS, orbitMission, type OrbitMissionId } from './orbit/missions.ts';
import type { Release } from './orbit/orbit.ts';

/** Labs that are built. Only these can be opened by the instructor. */
export type LabId = 'orbits' | 'positioning' | 'timing';

export interface Lab {
  id: LabId;
  name: string;
  missions: number[];
  /** Missions needed to complete the lab. */
  core: number[];
}

export const LABS: Lab[] = [
  { id: 'orbits', name: 'Orbital Mechanics', missions: ORBIT_MISSION_IDS, core: CORE_ORBIT_MISSIONS },
  { id: 'positioning', name: 'GNSS Positioning', missions: POSITION_MISSION_IDS, core: CORE_POSITION_MISSIONS },
  { id: 'timing', name: 'Precision Timing', missions: TIMING_MISSION_IDS, core: CORE_TIMING_MISSIONS },
];

export const labOf = (id: unknown): Lab | undefined => LABS.find((l) => l.id === id);

const MAX_ROUND = 999;
/** The round a student should be on, given their latest attempt. A failed fault hunt always moves on to a new fault. */
export function roundAfter(lab: LabId, mission: number, inputs: unknown, passed: boolean): number {
  const round = (inputs as { round?: unknown } | null)?.round;
  if (typeof round !== 'number') return 0;
  return Math.min(MAX_ROUND, lab === 'timing' && mission !== 2 && !passed ? round + 1 : round);
}

const num = (v: unknown) => (typeof v === 'number' ? v : NaN);

/** The official result, or null if these inputs could not have come from the lab's controls. */
export function gradeSubmission(lab: LabId, missionId: number, seed: string, inputs: unknown): { passed: boolean; inputs: object } | null {
  if (!labOf(lab)?.missions.includes(missionId) || typeof inputs !== 'object' || inputs === null) return null;
  const given = inputs as Record<string, unknown>;
  if (lab === 'orbits') {
    const release: Release = { altitudeKm: num(given.altitudeKm), speedKmS: num(given.speedKmS), angleDeg: num(given.angleDeg) };
    const mission = orbitMission(missionId as OrbitMissionId, seed);
    return isValidRelease(mission, release) ? { passed: gradeOrbit(mission, release).passed, inputs: release } : null;
  }

  const round = num(given.round);
  if (!Number.isInteger(round) || round < 0 || round > MAX_ROUND) return null;
  if (lab === 'positioning') {
    const id = missionId as PositionMissionId;
    const answer: PositionAnswer = { round, xKm: num(given.xKm), yKm: num(given.yKm), ...(id === 4 ? { faulty: num(given.faulty) } : {}) };
    const mission = positionMission(id, seed, round);
    return isValidPosition(mission, answer) ? { passed: gradePosition(mission, answer).passed, inputs: answer } : null;
  }

  const id = missionId as TimingMissionId;
  const answer: TimingAnswer =
    id === 1 ? { round, satellite: num(given.satellite), errorNs: num(given.errorNs) }
    : id === 2 ? { round, chosen: Array.isArray(given.chosen) ? given.chosen.slice(0, 5).map(num) : [] }
    : { round, satellite: num(given.satellite), cause: given.cause as TimingAnswer['cause'] };
  const mission = timingMission(id, seed, round);
  return isValidTiming(mission, answer) ? { passed: gradeTiming(mission, answer).passed, inputs: answer } : null;
}
