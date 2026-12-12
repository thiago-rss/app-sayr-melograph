// @ts-check
/**
 * workletPitchBridge.js — Conecta o AudioWorklet 'sayr-yin-capture' com fallback seguro para AnalyserNode
 */
const WORKLET_URL = './js/audio/worklets/yinPitchWorklet.js';

/** @type {WeakSet<AudioContext>} */
const loadedContexts = new WeakSet();

export function isAudioWorkletCapable() {
  if (typeof window === 'undefined') return false;
  const Ctx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
  return Boolean(Ctx && Ctx.prototype && 'audioWorklet' in Ctx.prototype && typeof AudioWorkletNode !== 'undefined');
}

/**
 * Tenta anexar o AudioWorkletNode de baixa latência em um AudioContext ativo.
 * Retorna fallback seguro { engine: 'analyser' } caso o navegador não suporte.
 * @param {AudioContext} ctx
 * @param {{ sourceNode: AudioNode, bufferSize?: number, hopSize?: number, onFrame?: (payload: { samples: Float32Array, rms: number, peak: number }) => void }} cfg
 */
export async function attachLowLatencyWorklet(ctx, { sourceNode, bufferSize = 4096, hopSize = 1024, onFrame }) {
  if (!ctx || !ctx.audioWorklet || typeof AudioWorkletNode === 'undefined' || !sourceNode) {
    return { engine: 'analyser', node: null, dispose: () => {} };
  }
  try {
    if (!loadedContexts.has(ctx)) {
      await ctx.audioWorklet.addModule(WORKLET_URL);
      loadedContexts.add(ctx);
    }
    const workletNode = new AudioWorkletNode(ctx, 'sayr-yin-capture', {
      numberOfInputs: 1,
      numberOfOutputs: 0,
      channelCount: 1,
      processorOptions: { bufferSize, hopSize }
    });
    workletNode.port.onmessage = (ev) => {
      if (onFrame && ev?.data?.samples) onFrame(ev.data);
    };
    sourceNode.connect(workletNode);
    return {
      engine: 'audioworklet',
      node: workletNode,
      dispose: () => {
        try { workletNode.port.postMessage({ type: 'stop' }); } catch {}
        try { sourceNode.disconnect(workletNode); } catch {}
        try { workletNode.disconnect(); } catch {}
      }
    };
  } catch {
    return { engine: 'analyser', node: null, dispose: () => {} };
  }
}
