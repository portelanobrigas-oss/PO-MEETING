
import { Blob } from '@google/genai';

/**
 * Downsamples Audio Buffer from input rate (e.g. 44100 or 48000) to target rate (16000).
 * This is critical for Android devices where hardware sample rate cannot be forced.
 */
export function downsampleBuffer(buffer: Float32Array, inputRate: number, outputRate: number = 16000): Float32Array {
  if (inputRate === outputRate) {
    return buffer;
  }
  
  const sampleRateRatio = inputRate / outputRate;
  const newLength = Math.round(buffer.length / sampleRateRatio);
  const result = new Float32Array(newLength);
  
  let offsetResult = 0;
  let offsetBuffer = 0;
  
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);
    
    // Simple linear interpolation/averaging for downsampling
    let accum = 0, count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  
  return result;
}

/**
 * Converts Float32Array (Web Audio API default) to Int16Array (PCM required by Gemini)
 * and then encodes to base64 for transport.
 */
export function float32ToB64PCM(float32Arr: Float32Array): string {
  const int16Arr = new Int16Array(float32Arr.length);
  const len = float32Arr.length;
  for (let i = 0; i < len; i++) {
    // Clamp values between -1 and 1, then scale to Int16 range
    const s = Math.max(-1, Math.min(1, float32Arr[i]));
    int16Arr[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  
  // Convert Int16Array to Uint8Array bytes
  const bytes = new Uint8Array(int16Arr.buffer);
  
  // Convert to binary string
  let binary = '';
  const bytesLen = bytes.byteLength;
  for (let i = 0; i < bytesLen; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  
  return btoa(binary);
}

/**
 * Decodes a base64 string to a Uint8Array.
 */
export function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Decodes raw PCM bytes (Int16) into an AudioBuffer for playback.
 */
export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1
): Promise<AudioBuffer> {
  // Convert Uint8Array (representing Int16) to actual Int16 values
  const dataInt16 = new Int16Array(data.buffer);
  
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      // Normalize Int16 to Float32 range [-1.0, 1.0]
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  
  return buffer;
}

/**
 * Creates the Blob format required by @google/genai LiveClient
 */
export function createPcmBlob(data: Float32Array): Blob {
    const encoded = float32ToB64PCM(data);
    return {
        data: encoded,
        mimeType: 'audio/pcm;rate=16000',
    };
}
