import { useEffect, useState, useSyncExternalStore } from 'react';

interface Snapshot {
  timeS: number;
  playing: boolean;
}

/** While held, simulations freeze where they are and then carry on. Used when the instructor wants attention. */
let held = false;
export const holdPlayers = (on: boolean) => void (held = on);

/**
 * Simulated clock. It only says what time it is; positions come from the physics engine for that
 * exact time, so a slow laptop drops frames but never shows a wrong orbit.
 */
export class Player {
  private now: Snapshot = { timeS: 0, playing: false };
  private listeners = new Set<() => void>();
  private frame = 0;
  private last = 0;
  private ended = false;
  private endS = Infinity;
  private onEnd?: () => void;
  private stopAtEnd = false;
  /** Simulated seconds per real second. */
  rate = 600;
  /** Presenter's speed setting, multiplied with rate. */
  speed = 1;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  snapshot = () => this.now;
  private set(next: Partial<Snapshot>) {
    this.now = { ...this.now, ...next };
    this.listeners.forEach((l) => l());
  }

  /** Go back to zero with a new flight. */
  load(options: { rate: number; endS?: number; stopAtEnd?: boolean; onEnd?: () => void }) {
    this.pause();
    this.rate = options.rate;
    this.endS = options.endS ?? Infinity;
    this.stopAtEnd = options.stopAtEnd ?? false;
    this.onEnd = options.onEnd;
    this.ended = false;
    this.set({ timeS: 0 });
  }

  play = () => {
    if (this.now.playing) return;
    if (this.ended && this.stopAtEnd) {
      this.ended = false;
      this.set({ timeS: 0 });
    }
    this.last = 0;
    this.set({ playing: true });
    this.frame = requestAnimationFrame(this.tick);
  };
  pause = () => {
    cancelAnimationFrame(this.frame);
    if (this.now.playing) this.set({ playing: false });
  };
  toggle = () => (this.now.playing ? this.pause() : this.play());
  restart = () => {
    this.ended = false;
    this.set({ timeS: 0 });
  };
  step = (seconds: number) => this.moveTo(this.now.timeS + seconds);

  private tick = (at: number) => {
    // A hidden tab or a stall must not make the satellite jump.
    const passed = held ? 0 : this.last ? Math.min(0.1, (at - this.last) / 1000) : 0;
    this.last = at;
    this.moveTo(this.now.timeS + passed * this.rate * this.speed);
    if (this.now.playing) this.frame = requestAnimationFrame(this.tick);
  };
  private moveTo(timeS: number) {
    const finished = timeS >= this.endS;
    this.set({ timeS: finished && this.stopAtEnd ? this.endS : timeS });
    if (finished && !this.ended) {
      this.ended = true;
      this.onEnd?.();
    }
    if (finished && this.stopAtEnd) this.pause();
  }
}

export function usePlayer(): Player {
  const [player] = useState(() => new Player());
  useEffect(() => player.pause, [player]);
  return player;
}

export const usePlayerState = (player: Player) => useSyncExternalStore(player.subscribe, player.snapshot);
export const useTime = (player: Player) => usePlayerState(player).timeS;
export const usePlaying = (player: Player) => useSyncExternalStore(player.subscribe, () => player.snapshot().playing);

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
