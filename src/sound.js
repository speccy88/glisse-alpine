// A single gesture-created audio context. All clips and textures are synthesized locally.
export function makeSound() {
  let context, output, noise, layers, lastUpdate = -1, enabled = true;
  const clamp = v => Math.min(1, Math.max(0, Number(v) || 0));
  const drift = (param, value, time, tau = 0.055) => param.setTargetAtTime(value, time, tau);

  function unlock() {
    if (!enabled) return;
    try {
      if (!context || context.state === 'closed') {
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Context) return;
        const ctx = new Context();
        output = ctx.createGain();
        output.gain.value = 0.64;
        output.connect(ctx.destination);
        noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 2.7), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; ++i) data[i] = Math.random() * 2 - 1;
        context = ctx;
        layers = null;
        lastUpdate = -1;
      }
      if (context.state !== 'running') context.resume()?.catch(() => {});
    } catch { /* The game remains playable when audio is unavailable. */ }
  }

  function enable(value) {
    enabled = !!value;
    if (enabled) unlock();
    else stop();
    if (output && context) drift(output.gain, enabled ? 0.64 : 0, context.currentTime, 0.012);
  }

  function filtered(hz, q) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = hz;
    band.Q.value = q;
    const level = context.createGain();
    level.gain.value = 0;
    source.connect(band);
    band.connect(level);
    level.connect(output);
    return {source, frequency: band.frequency, gain: level.gain};
  }

  function ride(speed, steer, brake, air) {
    if (!enabled || !context || context.state !== 'running') return;
    const now = context.currentTime;
    if (now - lastUpdate < 0.03) return;
    lastUpdate = now;
    const v = clamp(speed / 38);
    if (!layers) {
      if (v < 0.002) return;
      // Separate offsets keep airborne wind, snow friction and edge chatter uncorrelated.
      layers = [filtered(300, 0.58), filtered(1550, 0.86), filtered(700, 1.15)];
      layers.forEach(({source}, i) => source.start(now, i * 0.83));
    }
    const grip = (1 - clamp(air * 6)) * Math.sqrt(v);
    const edge = clamp(Math.abs(steer) * 0.74 + clamp(brake));
    const flutter = 1 + 0.085 * Math.sin(41 * now) + 0.045 * Math.sin(73 * now);
    const [wind, slide, cut] = layers;
    drift(wind.frequency, 230 + 520 * v, now, 0.16);
    drift(wind.gain, 0.30 * v * v, now, 0.13);
    drift(slide.frequency, 850 + 1780 * v + 270 * edge, now);
    drift(slide.gain, (0.09 + 0.13 * v + 0.09 * edge) * grip * flutter, now, 0.032);
    drift(cut.frequency, 420 + 600 * v + edge * 510 * flutter, now);
    drift(cut.gain, grip * (0.07 + 0.38 * edge) * flutter, now, 0.032);
  }

  function stop() {
    if (!layers) return;
    const now = context.currentTime;
    for (const {gain, source} of layers) {
      drift(gain, 0, now, 0.03);
      source.stop(now + 0.18);
    }
    layers = null;
    lastUpdate = -1;
  }

  function fx(name) {
    if (!enabled || !context || context.state === 'closed') return;
    const now = context.currentTime;
    function envelope(source, gain, time, length, peak, attack) {
      gain.setValueAtTime(0, time);
      gain.linearRampToValueAtTime(peak, time + attack);
      gain.exponentialRampToValueAtTime(0.0001, time + length);
      source.start(time);
      source.stop(time + length + 0.01);
    }
    function ping(from, to, length, volume, delay = 0, type = 'sine') {
      const t = now + delay;
      const osc = context.createOscillator();
      const level = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + length * 0.65);
      osc.connect(level);
      level.connect(output);
      envelope(osc, level.gain, t, length, volume, 0.005);
    }
    function puff(from, to, length, volume, attack = 0.012) {
      const {gain, source, frequency} = filtered(from, 0.68);
      frequency.setValueAtTime(from, now);
      frequency.exponentialRampToValueAtTime(to, now + length * 0.77);
      envelope(source, gain, now, length, volume, attack);
    }
    switch (name) {
      case 'tap':
        ping(520, 730, 0.088, 0.105);
        break;
      case 'coin':
        ping(1175, 1181, 0.16, 0.098);
        ping(1760, 1768, 0.32, 0.078, 0.052);
        ping(3520, 3536, 0.13, 0.018, 0.053);
        break;
      case 'jump':
        puff(700, 4600, 0.34, 0.45, 0.07);
        ping(190, 580, 0.26, 0.062);
        break;
      case 'land':
        puff(1950, 430, 0.37, 0.47);
        ping(145, 48, 0.21, 0.21);
        break;
      case 'bump':
        ping(165, 52, 0.32, 0.25, 0, 'triangle');
        ping(102, 39, 0.20, 0.115, 0.064);
        puff(1260, 260, 0.41, 0.49);
        break;
      case 'finish':
        [587, 740, 880, 1175].forEach((f, i) => {
          ping(f, f * 1.006, i === 3 ? 0.86 : 0.36, 0.135, i * 0.083);
          ping(f * 2, f * 2, 0.22, 0.032, i * 0.083);
        });
        break;
      case 'tick':
        ping(570, 550, 0.17, 0.14);
        break;
      case 'go':
        ping(1080, 1100, 0.48, 0.16);
        ping(1620, 1650, 0.36, 0.063);
        break;
      case 'boost':
        puff(280, 2950, 0.62, 0.48, 0.135);
        ping(210, 900, 0.48, 0.083, 0, 'triangle');
        break;
    }
  }

  return {unlock, enable, fx, ride, stop};
}
