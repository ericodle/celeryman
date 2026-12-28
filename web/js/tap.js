registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0; }
  process([input]) {
    if (!input[0]) return true;
    for (const x of input[0]) {
      this.buf[this.n++] = x;
      if (this.n === 2048) { this.port.postMessage(this.buf.slice()); this.n = 0; }
    }
    return true;
  }
});
