// A tiny synthesized engine sound: one sawtooth oscillator whose pitch follows the
// car's speed, plus a filtered noise loop for wind at speed. No audio files, no
// network, and everything is guarded: if the browser refuses audio, the game plays
// on silently. Sound starts on the first user gesture, as browsers require.

export function createAudio() {
  let context = null;
  let oscillator = null;
  let oscillatorGain = null;
  let noiseGain = null;
  let muted = false;
  let started = false;

  /** Start the audio graph. Safe to call on every gesture; it runs once. */
  function start() {
    if (started) return;
    started = true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      oscillator = context.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.frequency.value = 60;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      oscillatorGain = context.createGain();
      oscillatorGain.gain.value = 0;
      oscillator.connect(filter).connect(oscillatorGain).connect(context.destination);
      oscillator.start();

      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const noiseFilter = context.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 900;
      noiseGain = context.createGain();
      noiseGain.gain.value = 0;
      noise.connect(noiseFilter).connect(noiseGain).connect(context.destination);
      noise.start();
    } catch {
      context = null;
    }
  }

  /** Follow the car's speed: pitch and wind rise together. */
  function update(speed, topSpeed) {
    if (!context || muted) return;
    const ratio = Math.max(0, Math.min(1, speed / topSpeed));
    const now = context.currentTime;
    oscillator.frequency.setTargetAtTime(55 + ratio * 165, now, 0.08);
    oscillatorGain.gain.setTargetAtTime(0.05 + ratio * 0.05, now, 0.1);
    noiseGain.gain.setTargetAtTime(ratio * ratio * 0.05, now, 0.15);
  }

  function toggleMute() {
    muted = !muted;
    if (context) {
      const now = context.currentTime;
      oscillatorGain?.gain.setTargetAtTime(muted ? 0 : 0.06, now, 0.05);
      noiseGain?.gain.setTargetAtTime(0, now, 0.05);
    }
    return muted;
  }

  return { start, update, toggleMute, isMuted: () => muted };
}
