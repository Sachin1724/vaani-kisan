"use client";

// Records the microphone while the caller holds the talk button and returns 16 kHz mono WAV, the
// format Vaani's recognisers take. Nothing is uploaded until the caller lets go.

export type Recording = { stop(): Promise<Blob>; cancel(): void };

// Hands-free: onEnd fires once, when the caller has spoken and then paused (heard = true), or when
// nothing was said for NO_SPEECH_MS (heard = false).
const VOICE_RMS = 0.02, PAUSE_MS = 1200, NO_SPEECH_MS = 8000;

export async function startRecording(onEnd?: (heard: boolean) => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  // ScriptProcessor is deprecated but needs no separate worklet file; fine for a push-to-talk clip
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const chunks: Float32Array[] = [];
  const t0 = Date.now();
  let lastVoice = 0, ended = false;
  node.onaudioprocess = (e) => {
    const x = new Float32Array(e.inputBuffer.getChannelData(0));
    chunks.push(x);
    if (!onEnd || ended) return;
    const now = Date.now();
    if (Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length) > VOICE_RMS) lastVoice = now;
    const heard = lastVoice > 0;
    if (heard ? now - lastVoice > PAUSE_MS : now - t0 > NO_SPEECH_MS) { ended = true; onEnd(heard); }
  };
  source.connect(node);
  node.connect(ctx.destination);

  const release = () => {
    node.disconnect();
    source.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close();
  };

  return {
    async stop() {
      release();
      const pcm = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
      let at = 0;
      for (const c of chunks) { pcm.set(c, at); at += c.length; }
      return toWav16k(pcm, ctx.sampleRate);
    },
    cancel: release,
  };
}

function toWav16k(pcm: Float32Array, rate: number): Blob {
  const ratio = rate / 16000;
  const n = Math.floor(pcm.length / ratio);
  const buf = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => buf.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); buf.setUint32(4, 36 + n * 2, true); str(8, "WAVE");
  str(12, "fmt "); buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 1, true);
  buf.setUint32(24, 16000, true); buf.setUint32(28, 32000, true); buf.setUint16(32, 2, true); buf.setUint16(34, 16, true);
  str(36, "data"); buf.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    // average the source samples that fall into this output sample (simple low-pass before decimating)
    const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let j = a; j < b; j++) s += pcm[j];
    const v = Math.max(-1, Math.min(1, s / (b - a)));
    buf.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([buf.buffer], { type: "audio/wav" });
}
