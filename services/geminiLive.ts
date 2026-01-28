
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { MODEL_NAME, PCM_SAMPLE_RATE_INPUT, PCM_SAMPLE_RATE_OUTPUT, SYSTEM_INSTRUCTION_BASE } from '../constants';
import { createPcmBlob, decodeAudioData, base64ToUint8Array, downsampleBuffer } from './audioUtils';
import { TranslationMode, Language } from '../types';

interface LiveServiceCallbacks {
  onStatusChange: (status: 'disconnected' | 'connecting' | 'connected' | 'error') => void;
  onAudioData: (audioBuffer: AudioBuffer) => void;
  onTranscript: (text: string, isUser: boolean, isFinal: boolean) => void;
  onError: (error: string) => void;
}

export class GeminiLiveService {
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private activeSession: any = null;
  private nextStartTime: number = 0;
  private isProcessing: boolean = false;
  private playbackSpeed: number = 1.0;

  constructor() {
    // Initialization handled in connect
  }

  setPlaybackSpeed(speed: number) {
    this.playbackSpeed = speed;
  }

  async connect(
    sourceLang: Language,
    targetLang: Language,
    mode: TranslationMode,
    voiceName: string,
    callbacks: LiveServiceCallbacks
  ) {
    if (this.isProcessing) return;
    this.isProcessing = true;
    callbacks.onStatusChange('connecting');

    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      callbacks.onError('Chave API não identificada (E401). Tente selecionar novamente.');
      callbacks.onStatusChange('error');
      this.isProcessing = false;
      return;
    }

    try {
      // 1. Setup Audio Contexts (NATIVE RATE - CRUCIAL FOR ANDROID STABILITY)
      // Do not force sampleRate here. Let the OS decide (usually 44100 or 48000).
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.inputAudioContext = new AudioContextClass();
      this.outputAudioContext = new AudioContextClass(); // Output usually handles resampling automatically

      // Ensure contexts are running (Mobile requires user gesture trigger often handled by the caller, but we enforce here)
      if (this.inputAudioContext.state === 'suspended') {
        await this.inputAudioContext.resume();
      }
      if (this.outputAudioContext.state === 'suspended') {
        await this.outputAudioContext.resume();
      }

      // 2. Request Microphone Access
      this.stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1
          // Do NOT force sampleRate here either, it causes "OverconstrainedError" on some mobiles
        } 
      });

      // 3. Build System Instruction
      let instruction = SYSTEM_INSTRUCTION_BASE;
      if (mode === TranslationMode.QUICK) {
        instruction += `\n\nTASK: STRICT TRANSLATION.\nFROM: ${sourceLang.name}\nTO: ${targetLang.name}\nRULE: Translate audio input immediately. Output only the translated audio.`;
      } else {
        instruction += `\n\nTASK: INTERPRETER.\nLANGS: ${sourceLang.name} <-> ${targetLang.name}\nRULE: Detect language. Translate to the other.`;
      }

      // 4. Instantiate SDK
      const ai = new GoogleGenAI({ apiKey });
      const sessionPromise = ai.live.connect({
        model: MODEL_NAME,
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: instruction,
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName } }
          },
          inputAudioTranscription: {}, 
          outputAudioTranscription: {}, 
        },
        callbacks: {
          onopen: () => {
            console.log("Session opened");
            callbacks.onStatusChange('connected');
          },
          onmessage: (msg: LiveServerMessage) => {
            this.handleMessage(msg, callbacks);
          },
          onclose: () => {
            console.log("Session closed");
            callbacks.onStatusChange('disconnected');
            this.cleanup();
          },
          onerror: (err) => {
            console.error("Session error:", err);
            // Translate generic errors to user friendly messages
            let msg = 'Erro de conexão';
            if (err instanceof Error) msg = err.message;
            if (JSON.stringify(err).includes("403") || JSON.stringify(err).includes("401")) msg = "Chave API inválida ou expirada.";
            
            callbacks.onError(msg);
            callbacks.onStatusChange('error');
            this.cleanup();
          }
        }
      });
      
      this.activeSession = await sessionPromise;
      this.connectMicrophoneStream();

    } catch (err) {
      console.error("Connection failed:", err);
      let errorMessage = 'Falha ao iniciar áudio.';
      
      if (err instanceof DOMException) {
          if (err.name === 'NotAllowedError') errorMessage = 'Permissão de microfone negada.';
          if (err.name === 'NotSupportedError') errorMessage = 'Áudio não suportado neste dispositivo.';
          if (err.name === 'OverconstrainedError') errorMessage = 'Hardware de áudio incompatível.';
      } else if (err instanceof Error) {
          errorMessage = err.message;
      }

      callbacks.onError(errorMessage);
      callbacks.onStatusChange('error');
      this.cleanup();
    } finally {
        this.isProcessing = false;
    }
  }

  private connectMicrophoneStream() {
    if (!this.inputAudioContext || !this.stream) return;

    this.sourceNode = this.inputAudioContext.createMediaStreamSource(this.stream);
    // Use 4096 buffer size for balance between latency and performance
    this.processor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (e) => {
      if (!this.activeSession) return;
      
      const inputData = e.inputBuffer.getChannelData(0);
      
      // DYNAMIC DOWNSAMPLING
      // We read the ACTUAL hardware rate here (e.g., 48000) and convert to 16000
      const currentRate = this.inputAudioContext!.sampleRate;
      
      try {
        const downsampledData = downsampleBuffer(inputData, currentRate, PCM_SAMPLE_RATE_INPUT);
        const pcmBlob = createPcmBlob(downsampledData);
        this.activeSession.sendRealtimeInput({ media: pcmBlob });
      } catch (err) {
          console.error("Audio processing error", err);
      }
    };

    // Mute local playback of microphone to prevent feedback loop
    const silenceNode = this.inputAudioContext.createGain();
    silenceNode.gain.value = 0;

    this.sourceNode.connect(this.processor);
    this.processor.connect(silenceNode);
    silenceNode.connect(this.inputAudioContext.destination);
  }

  private async handleMessage(message: LiveServerMessage, callbacks: LiveServiceCallbacks) {
    const { serverContent } = message;
    if (!serverContent) return;

    if (serverContent.inputTranscription) {
        callbacks.onTranscript(serverContent.inputTranscription.text ?? '', true, !!serverContent.turnComplete);
    }
    if (serverContent.outputTranscription) {
         callbacks.onTranscript(serverContent.outputTranscription.text ?? '', false, !!serverContent.turnComplete);
    }

    const audioData = serverContent.modelTurn?.parts?.[0]?.inlineData?.data;
    if (audioData && this.outputAudioContext) {
      try {
        const bytes = base64ToUint8Array(audioData);
        const currentTime = this.outputAudioContext.currentTime;
        if (this.nextStartTime < currentTime) {
            this.nextStartTime = currentTime;
        }

        // Decode audio data - browser handles resampling from 24k to native hardware rate automatically here
        const audioBuffer = await decodeAudioData(bytes, this.outputAudioContext, PCM_SAMPLE_RATE_OUTPUT);
        
        const source = this.outputAudioContext.createBufferSource();
        source.buffer = audioBuffer;
        
        // Apply playback speed
        source.playbackRate.value = this.playbackSpeed;
        
        source.connect(this.outputAudioContext.destination);
        source.start(this.nextStartTime);
        
        // Adjust duration based on speed for the next chunk
        const effectiveDuration = audioBuffer.duration / this.playbackSpeed;
        this.nextStartTime += effectiveDuration;
        
        callbacks.onAudioData(audioBuffer);
      } catch (e) {
          console.error("Audio decoding error", e);
      }
    }

    if (serverContent.interrupted) {
      this.nextStartTime = this.outputAudioContext?.currentTime || 0;
    }
  }

  async disconnect() {
    this.activeSession = null;
    this.cleanup();
  }

  private cleanup() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    if (this.processor) {
      this.processor.disconnect();
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    
    // Close contexts to release hardware
    if (this.inputAudioContext && this.inputAudioContext.state !== 'closed') {
      this.inputAudioContext.close();
    }
    this.inputAudioContext = null;

    if (this.outputAudioContext && this.outputAudioContext.state !== 'closed') {
      this.outputAudioContext.close();
    }
    this.outputAudioContext = null;

    this.isProcessing = false;
    this.nextStartTime = 0;
  }
}
