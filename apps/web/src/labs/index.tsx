import type { LabId } from '@lab/sim';
import type { ComponentType } from 'react';
import { OrbitLab } from './orbits/OrbitLab';
import { PositionLab } from './positioning/PositionLab';
import { SessionProvider, useStudentSession } from './session';
import { TimingLab } from './timing/TimingLab';

export const LAB_VIEWS: Record<LabId, ComponentType> = { orbits: OrbitLab, positioning: PositionLab, timing: TimingLab };

export function StudentLab({ lab }: { lab: LabId }) {
  const View = LAB_VIEWS[lab];
  return (
    <SessionProvider value={useStudentSession(lab)}>
      <View />
    </SessionProvider>
  );
}
