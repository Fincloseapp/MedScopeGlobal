async (input) => {
  const mulberry = (start) => {
    let state = start >>> 0;
    return () => {
      state |= 0;
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const random = mulberry(input.seed || 1);
  const length = Math.max(1, Math.floor(input.duration * input.sampleRate));
  const context = new OfflineAudioContext(2, length, input.sampleRate);
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 8;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.01;
  compressor.release.value = 0.18;
  compressor.connect(context.destination);

  const fundamental = 528 + ((input.seed % 9) - 4) * 0.35;
  const partials = [
    { ratio: 1, gain: 0.16, pan: -0.12 },
    { ratio: 2, gain: 0.07, pan: 0.18 },
    { ratio: 3, gain: 0.035, pan: -0.08 },
    { ratio: 4, gain: 0.016, pan: 0.22 },
  ];
  for (const partial of partials) {
    const osc = context.createOscillator();
    osc.type = "sine";
    osc.frequency.value = fundamental * partial.ratio;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, 0);
    gain.gain.linearRampToValueAtTime(partial.gain, 0.4);
    gain.gain.setValueAtTime(partial.gain, Math.max(0.45, input.duration - 0.5));
    gain.gain.linearRampToValueAtTime(0.0001, input.duration);
    const pan = context.createStereoPanner();
    pan.pan.value = partial.pan;
    osc.connect(gain).connect(pan).connect(compressor);
    osc.start(0);
    osc.stop(input.duration);
  }

  const crackleCount = Math.floor(input.duration * (16 + (input.seed % 5)));
  const crackle = context.createBuffer(1, length, input.sampleRate);
  const data = crackle.getChannelData(0);
  for (let hit = 0; hit < crackleCount; hit += 1) {
    const start = Math.floor(random() * Math.max(1, length - 800));
    const burst = 50 + Math.floor(random() * 360);
    const amp = 0.25 + random() * 0.7;
    for (let step = 0; step < burst; step += 1) {
      const at = start + step;
      if (at >= data.length) break;
      data[at] = (data[at] || 0) + (random() * 2 - 1) * amp * Math.exp(-step / 32);
    }
  }
  const noise = context.createBufferSource();
  noise.buffer = crackle;
  const highpass = context.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 1300;
  const crackleGain = context.createGain();
  crackleGain.gain.setValueAtTime(0.12, 0);
  crackleGain.gain.linearRampToValueAtTime(0.16, input.duration * 0.5);
  crackleGain.gain.linearRampToValueAtTime(0.3, input.duration * 0.7);
  crackleGain.gain.linearRampToValueAtTime(0.08, input.duration);
  noise.connect(highpass).connect(crackleGain).connect(compressor);
  noise.start(0);

  const spots = [0.09, 0.3, 0.58, 0.82];
  for (const spot of spots) {
    const start = Math.max(0.05, (spot + (random() - 0.5) * 0.05) * input.duration);
    const whooshLength = 0.85;
    const buffer = context.createBuffer(1, Math.floor(input.sampleRate * whooshLength), input.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < channel.length; index += 1) channel[index] = random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const band = context.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 0.72;
    band.frequency.setValueAtTime(180, start);
    band.frequency.exponentialRampToValueAtTime(4200, start + whooshLength * 0.45);
    band.frequency.exponentialRampToValueAtTime(220, start + whooshLength);
    const whooshGain = context.createGain();
    whooshGain.gain.setValueAtTime(0.0001, start);
    whooshGain.gain.linearRampToValueAtTime(0.2, start + 0.28);
    whooshGain.gain.linearRampToValueAtTime(0.0001, start + whooshLength);
    source.connect(band).connect(whooshGain).connect(compressor);
    source.start(start);
    source.stop(start + whooshLength);
  }

  const hit = context.createOscillator();
  hit.type = "sine";
  hit.frequency.value = 46;
  const spark = context.createOscillator();
  spark.type = "sine";
  spark.frequency.value = 2800;
  const hitGain = context.createGain();
  hitGain.gain.setValueAtTime(0.9, 0);
  hitGain.gain.exponentialRampToValueAtTime(0.0001, 0.07);
  const sparkGain = context.createGain();
  sparkGain.gain.setValueAtTime(0.42, 0);
  sparkGain.gain.exponentialRampToValueAtTime(0.0001, 0.028);
  hit.connect(hitGain).connect(compressor);
  spark.connect(sparkGain).connect(compressor);
  hit.start(0);
  spark.start(0);
  hit.stop(0.08);
  spark.stop(0.04);

  if (input.ritual === "wish" && input.duration > 10.5) {
    const swell = context.createOscillator();
    swell.type = "sine";
    swell.frequency.value = 528;
    const swellGain = context.createGain();
    swellGain.gain.setValueAtTime(0.0001, 5.5);
    swellGain.gain.linearRampToValueAtTime(0.28, 7.2);
    swellGain.gain.linearRampToValueAtTime(0.0001, 10.5);
    swell.connect(swellGain).connect(compressor);
    swell.start(5.5);
    swell.stop(10.5);
  }
  if (input.ritual === "confession" && input.duration > 10.5) {
    crackleGain.gain.setValueAtTime(0.42, 5.5);
    crackleGain.gain.setValueAtTime(0.42, 10.2);
    crackleGain.gain.linearRampToValueAtTime(0.1, 10.5);
  }

  const pulse = context.createOscillator();
  pulse.type = "sine";
  pulse.frequency.value = 48;
  const pulseGain = context.createGain();
  pulseGain.gain.setValueAtTime(0.0001, 0);
  for (let beat = 0.2; beat < input.duration - 0.2; beat += 0.78) {
    pulseGain.gain.setValueAtTime(0.0001, beat);
    pulseGain.gain.linearRampToValueAtTime(0.5, beat + 0.03);
    pulseGain.gain.exponentialRampToValueAtTime(0.0001, beat + 0.16);
    const second = beat + 0.2;
    if (second < input.duration - 0.14) {
      pulseGain.gain.setValueAtTime(0.0001, second);
      pulseGain.gain.linearRampToValueAtTime(0.32, second + 0.02);
      pulseGain.gain.exponentialRampToValueAtTime(0.0001, second + 0.12);
    }
  }
  pulse.connect(pulseGain).connect(compressor);
  pulse.start(0);
  pulse.stop(input.duration);

  if (input.duration > 2) {
    const clickLength = Math.floor(input.sampleRate * 0.012);
    const clickBuffer = context.createBuffer(1, clickLength, input.sampleRate);
    const clickData = clickBuffer.getChannelData(0);
    for (let index = 0; index < clickData.length; index += 1) {
      clickData[index] = (random() * 2 - 1) * Math.exp(-index / 16);
    }
    const clickEnd = Math.min(5.2, input.duration - 0.05);
    for (let index = 0; index < 24; index += 1) {
      const when = 0.4 + random() * Math.max(0.05, clickEnd - 0.4);
      const click = context.createBufferSource();
      click.buffer = clickBuffer;
      const highpass = context.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 1600;
      const clickGain = context.createGain();
      clickGain.gain.value = 0.28;
      click.connect(highpass).connect(clickGain).connect(compressor);
      click.start(when);
    }
  }

  if (input.duration > 11) {
    for (const frequency of [880, 1320, 1760]) {
      const chime = context.createOscillator();
      chime.type = "sine";
      chime.frequency.value = frequency;
      const chimeGain = context.createGain();
      chimeGain.gain.setValueAtTime(0.0001, 10.5);
      chimeGain.gain.exponentialRampToValueAtTime(frequency === 880 ? 0.18 : 0.07, 10.52);
      chimeGain.gain.exponentialRampToValueAtTime(0.0001, Math.min(input.duration - 0.02, 13.2));
      chime.connect(chimeGain).connect(compressor);
      chime.start(10.5);
      chime.stop(Math.min(input.duration, 13.4));
    }
  }

  const rendered = await context.startRendering();
  const left = rendered.getChannelData(0);
  const right = rendered.getChannelData(1);
  const wav = new ArrayBuffer(44 + left.length * 4);
  const view = new DataView(wav);
  const write = (offset, value) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + left.length * 4, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, input.sampleRate, true);
  view.setUint32(28, input.sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, left.length * 4, true);
  let offset = 44;
  for (let index = 0; index < left.length; index += 1) {
    const l = Math.tanh((left[index] || 0) * 1.15);
    const r = Math.tanh((right[index] || 0) * 1.15);
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }
  const bytes = new Uint8Array(wav);
  const parts = [];
  const chunk = 4096;
  for (let index = 0; index < bytes.length; index += chunk) {
    const slice = bytes.subarray(index, Math.min(bytes.length, index + chunk));
    const copy = new Array(slice.length);
    for (let inner = 0; inner < slice.length; inner += 1) copy[inner] = slice[inner] || 0;
    parts.push(String.fromCharCode.apply(null, copy));
  }
  return btoa(parts.join(""));
}
