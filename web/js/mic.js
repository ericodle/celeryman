// Hands-free listening: splits the microphone into utterances by loudness and
// has the local server transcribe each one.
export class Mic {
  constructor({ onText, onState, onError, muted }) { Object.assign(this, { onText, onState, onError, muted }); }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
    this.ctx = new AudioContext();
    await this.ctx.audioWorklet.addModule('js/tap.js');
    this.node = new AudioWorkletNode(this.ctx, 'tap', { numberOfOutputs: 0 });
    this.ctx.createMediaStreamSource(this.stream).connect(this.node);
    this.chunks = []; this.talking = false; this.quiet = 0; this.floor = 0.01;
    this.node.port.onmessage = (e) => this.take(e.data);
    this.onState('listening');
  }

  stop() { this.stream?.getTracks().forEach((t) => t.stop()); this.ctx?.close(); this.ctx = null; this.onState('off'); }

  take(block) {
    const seconds = block.length / this.ctx.sampleRate;
    if (this.muted()) { this.chunks = []; this.talking = false; return; }
    const level = Math.sqrt(block.reduce((s, x) => s + x * x, 0) / block.length);
    const loud = level > Math.max(0.012, this.floor * 2.8);
    if (!loud) this.floor = this.floor * 0.97 + level * 0.03;
    this.chunks.push(block);
    if (loud) {
      if (!this.talking) { this.talking = true; this.onState('hearing'); }
      this.quiet = 0;
    } else this.quiet += seconds;
    const length = this.chunks.length * seconds;
    if (!this.talking) while (this.chunks.length * seconds > 0.4) this.chunks.shift();
    else if (this.quiet > 0.7 || length > 12) {
      const spoken = this.chunks; this.chunks = []; this.talking = false;
      if (length - this.quiet > 0.55) this.send(spoken); else this.onState('listening');
    }
  }

  async send(chunks) {
    this.onState('thinking');
    try {
      const res = await fetch('/api/hear', { method: 'POST', body: toWav(chunks, this.ctx.sampleRate) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.text) this.onText(data.text);
    } catch (e) { this.onError(e.message); }
    if (this.ctx) this.onState('listening');
  }
}

function toWav(chunks, rate) {
  const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0; for (const c of chunks) { all.set(c, at); at += c.length; }
  const ratio = rate / 16000, n = Math.floor(all.length / ratio);
  const v = new DataView(new ArrayBuffer(44 + n * 2));
  const word = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  word(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); word(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const from = Math.floor(i * ratio), to = Math.max(from + 1, Math.floor((i + 1) * ratio));
    let sum = 0; for (let j = from; j < to; j++) sum += all[j];
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sum / (to - from))) * 32767, true);
  }
  return v.buffer;
}
