/** The Relive soundtrack. Made in the browser, so there is nothing to download, and only ever after a click. */
export function sound() {
  let ctx, out, tone, last = 0;
  const env = (node, peak, attack, fall) => { const g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + fall); node.connect(g).connect(out); node.start(t); node.stop(t + attack + fall + 0.05); };
  const osc = (type, from, to, time) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + time); return o; };
  const play = (f) => () => { if (ctx?.state === 'running') f(); };
  return {
    get on() { return ctx?.state === 'running'; },
    async toggle(on) {
      if (!on) return ctx?.suspend();
      if (!ctx) {
        ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
        tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 130; tone.Q.value = 3;
        const bed = ctx.createGain(); bed.gain.setValueAtTime(0.0001, ctx.currentTime); bed.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 4); tone.connect(bed).connect(out);
        for (const f of [55, 55.4, 82.6, 27.5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(tone); o.start(); }
      }
      return ctx.resume();
    },
    /** 0 to 1: the drone opens up as more is lost */
    tension(x) { if (ctx) tone.frequency.setTargetAtTime(120 + x * 420, ctx.currentTime, 1.5); },
    step: play(() => env(osc('sine', 92, 34, 0.9), 0.55, 0.01, 1.3)),
    file: play(() => env(osc('triangle', 1650, 1250, 0.05), 0.035, 0.003, 0.07)),
    fell: play(() => { env(osc('sawtooth', 220, 41, 1.6), 0.3, 0.01, 2); env(osc('sine', 60, 28, 1.4), 0.8, 0.01, 1.8); }),
    hit: play(() => { if (ctx.currentTime - last < 0.09) return; last = ctx.currentTime; env(osc('sine', 260 + Math.random() * 90, 70, 0.16), 0.13, 0.004, 0.26); }),
  };
}
