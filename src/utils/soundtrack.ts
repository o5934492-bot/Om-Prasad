export type SoundtrackTrackId = 'sunrise-harvest' | 'monsoon-breeze' | 'calm-soil';

export interface SoundtrackTrack {
  id: SoundtrackTrackId;
  title: string;
  subtitle: string;
  tempoMs: number;
  notesHz: number[];
  droneHz: number;
}

export const SOUNDTRACK_TRACKS: SoundtrackTrack[] = [
  {
    id: 'sunrise-harvest',
    title: 'Golden Sunrise Harvest',
    subtitle: 'Warm pastoral acoustic plucks & drone',
    tempoMs: 560,
    // Major pentatonic (D-E-F#-A-B-D5) uplifting agrarian melody
    notesHz: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 440.0, 369.99],
    droneHz: 146.83,
  },
  {
    id: 'monsoon-breeze',
    title: 'Monsoon Field Breeze',
    subtitle: 'Soft rain-chimes & calm harmonic swell',
    tempoMs: 680,
    // Raag Yaman / Lydian inspired calm motif
    notesHz: [261.63, 329.63, 369.99, 392.0, 493.88, 392.0, 329.63, 293.66],
    droneHz: 130.81,
  },
  {
    id: 'calm-soil',
    title: 'Root & Soil Serenity',
    subtitle: 'Earthy tanpura resonance & soft chime',
    tempoMs: 740,
    notesHz: [220.0, 277.18, 329.63, 440.0, 329.63, 277.18, 246.94, 220.0],
    droneHz: 110.0,
  },
];

export interface SoundtrackState {
  isPlaying: boolean;
  trackId: SoundtrackTrackId;
  muted: boolean;
  volume: number;
}

type Listener = (state: SoundtrackState) => void;

class AgroSoundtrackEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private stepTimer: ReturnType<typeof setInterval> | null = null;
  private noteIndex = 0;
  private listeners = new Set<Listener>();

  private state: SoundtrackState = {
    isPlaying: false,
    trackId: 'sunrise-harvest',
    muted: false,
    volume: 0.35,
  };

  getState(): SoundtrackState {
    return { ...this.state };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  private ensureAudioContext(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.state.muted ? 0 : this.state.volume;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  private updateMasterGain() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.state.muted ? 0 : Math.max(0, Math.min(1, this.state.volume));
    try {
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    } catch {
      this.masterGain.gain.value = target;
    }
  }

  private stopAudioNodes() {
    if (this.stepTimer) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.droneOsc) {
      try {
        this.droneOsc.stop();
        this.droneOsc.disconnect();
      } catch {
        // ignore already stopped
      }
      this.droneOsc = null;
    }
    if (this.droneGain) {
      try {
        this.droneGain.disconnect();
      } catch {
        // ignore
      }
      this.droneGain = null;
    }
  }

  private triggerPluck(freq: number) {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.75);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.18, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 1.0);
  }

  play(trackId?: SoundtrackTrackId) {
    if (trackId) {
      this.state.trackId = trackId;
    }
    const ok = this.ensureAudioContext();
    this.stopAudioNodes();

    const track = SOUNDTRACK_TRACKS.find((t) => t.id === this.state.trackId) ?? SOUNDTRACK_TRACKS[0];
    this.noteIndex = 0;

    if (ok && this.ctx && this.masterGain) {
      this.updateMasterGain();
      try {
        const drone = this.ctx.createOscillator();
        const dGain = this.ctx.createGain();
        drone.type = 'sine';
        drone.frequency.value = track.droneHz;
        dGain.gain.value = 0.09;
        drone.connect(dGain);
        dGain.connect(this.masterGain);
        drone.start();
        this.droneOsc = drone;
        this.droneGain = dGain;
      } catch {
        // ignore audio edge case
      }

      this.triggerPluck(track.notesHz[0]);
      this.noteIndex = 1;

      this.stepTimer = setInterval(() => {
        const hz = track.notesHz[this.noteIndex % track.notesHz.length];
        this.triggerPluck(hz);
        this.noteIndex += 1;
      }, track.tempoMs);
    }

    this.state.isPlaying = true;
    this.emit();
  }

  pause() {
    this.stopAudioNodes();
    this.state.isPlaying = false;
    this.emit();
  }

  toggle(trackId?: SoundtrackTrackId) {
    if (this.state.isPlaying && (!trackId || trackId === this.state.trackId)) {
      this.pause();
    } else {
      this.play(trackId);
    }
  }

  setTrack(trackId: SoundtrackTrackId) {
    this.state.trackId = trackId;
    if (this.state.isPlaying) {
      this.play(trackId);
    } else {
      this.emit();
    }
  }

  setMuted(muted: boolean) {
    this.state.muted = muted;
    this.updateMasterGain();
    this.emit();
  }

  setVolume(volume: number) {
    this.state.volume = Math.max(0, Math.min(1, volume));
    if (this.state.volume > 0 && this.state.muted) {
      this.state.muted = false;
    }
    this.updateMasterGain();
    this.emit();
  }
}

export const agroSoundtrack = new AgroSoundtrackEngine();
