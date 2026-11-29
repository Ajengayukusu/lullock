// Lullock's sound: nothing but soft WebAudio tones, made in the page, no files.
// A low pad hums underneath from the moment the session begins, and each settled
// star rings one chime. As the night deepens (dusk 0 to 1) every gain is ramped
// down slowly, so the sound quiets gradually and never jumps.
import { CHIME_NOTES } from './config.js';

const PAD_FREQUENCIES = [110.0, 164.81, 220.0];
const PAD_GAIN_AWAKE = 0.035;
const PAD_GAIN_ASLEEP = 0.012;

export class LullockAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.padGain = null;
    this.chimeGain = null;
    this.started = false;
  }

  /** Create the audio graph. Call from a user gesture, so the browser allows it. */
  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.context.destination);
    this.padGain = this.context.createGain();
    this.padGain.gain.value = 0;
    this.padGain.connect(this.master);
    this.chimeGain = this.context.createGain();
    this.chimeGain.gain.value = 1;
    this.chimeGain.connect(this.master);
  }

  /** Start the low pad that hums under the whole session. */
  startPad() {
    if (!this.context || this.started) return;
    this.started = true;
    const now = this.context.currentTime;
    for (const frequency of PAD_FREQUENCIES) {
      const oscillator = this.context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      oscillator.detune.value = (frequency === 164.81 ? 3 : -2);
      const voice = this.context.createGain();
      voice.gain.value = 1 / PAD_FREQUENCIES.length;
      oscillator.connect(voice);
      voice.connect(this.padGain);
      oscillator.start(now);
    }
    this.padGain.gain.setTargetAtTime(PAD_GAIN_AWAKE, now, 1.5);
  }

  /** Follow the night: the pad and the chimes both fade as dusk grows. */
  setDusk(dusk) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const pad = PAD_GAIN_AWAKE + (PAD_GAIN_ASLEEP - PAD_GAIN_AWAKE) * dusk;
    this.padGain.gain.setTargetAtTime(pad, now, 1.2);
    this.chimeGain.gain.setTargetAtTime(1 - dusk * 0.7, now, 1.2);
  }

  /** One soft chime: a sine with a faint overtone, decaying over a few seconds. */
  chime(index) {
    if (!this.context) return;
    const frequency = CHIME_NOTES[Math.min(index, CHIME_NOTES.length - 1)];
    const now = this.context.currentTime;
    for (const [partial, level] of [[1, 0.5], [2, 0.14]]) {
      const oscillator = this.context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency * partial;
      const voice = this.context.createGain();
      voice.gain.setValueAtTime(0, now);
      voice.gain.linearRampToValueAtTime(level, now + 0.02);
      voice.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      oscillator.connect(voice);
      voice.connect(this.chimeGain);
      oscillator.start(now);
      oscillator.stop(now + 3.4);
    }
  }

  /** A slow swell that follows one breath in or out. */
  breathSwell(seconds, peak) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = 174.61;
    const voice = this.context.createGain();
    voice.gain.setValueAtTime(0, now);
    voice.gain.linearRampToValueAtTime(peak, now + seconds * 0.7);
    voice.gain.linearRampToValueAtTime(0, now + seconds);
    oscillator.connect(voice);
    voice.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.1);
  }
}
