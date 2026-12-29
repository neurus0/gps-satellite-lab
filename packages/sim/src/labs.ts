import { CORE_ORBIT_MISSIONS, gradeOrbit, isValidRelease, ORBIT_MISSION_IDS, orbitMission, type OrbitMissionId } from './orbit/missions.ts';
import type { Release } from './orbit/orbit.ts';

/** Labs that are built. Only these can be opened by the instructor. */
export type LabId = 'orbits';

export interface Lab {
  id: LabId;
  name: string;
  missions: number[];
  /** Missions needed to complete the lab. */
  core: number[];
}

export const LABS: Lab[] = [{ id: 'orbits', name: 'Orbital Mechanics', missions: ORBIT_MISSION_IDS, core: CORE_ORBIT_MISSIONS }];

export const labOf = (id: unknown): Lab | undefined => LABS.find((l) => l.id === id);

/** The official result, or null if these inputs could not have come from the lab's controls. */
export function gradeSubmission(lab: LabId, missionId: number, seed: string, inputs: unknown): { passed: boolean; inputs: Release } | null {
  if (!labOf(lab)?.missions.includes(missionId) || typeof inputs !== 'object' || inputs === null) return null;
  const { altitudeKm, speedKmS, angleDeg } = inputs as Partial<Record<keyof Release, unknown>>;
  if (typeof altitudeKm !== 'number' || typeof speedKmS !== 'number' || typeof angleDeg !== 'number') return null;
  const release = { altitudeKm, speedKmS, angleDeg };
  const mission = orbitMission(missionId as OrbitMissionId, seed);
  return isValidRelease(mission, release) ? { passed: gradeOrbit(mission, release).passed, inputs: release } : null;
}
