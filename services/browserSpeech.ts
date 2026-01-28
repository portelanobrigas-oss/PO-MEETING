
export class BrowserSpeechService {
  private recognition: any = null;
  private isListening = false;

  constructor() {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = false;
      this.recognition.maxAlternatives = 1;
    }
  }

  start(
    langCode: string, 
    onResult: (text: string) => void, 
    onError: (error: string) => void,
    onEnd: () => void
  ) {
    if (!this.recognition) {
      onError("Speech recognition not supported in this browser.");
      onEnd();
      return;
    }

    if (this.isListening) this.stop();

    this.recognition.lang = langCode;
    
    this.recognition.onresult = (event: any) => {
      const text = event.results[0][0].transcript;
      onResult(text);
    };

    this.recognition.onerror = (event: any) => {
      // Ignore 'no-speech' errors as they just mean silence or abort
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
          console.error("Speech Recognition Error:", event.error);
          onError(event.error);
      }
    };

    this.recognition.onend = () => {
      this.isListening = false;
      onEnd();
    };

    try {
      this.recognition.start();
      this.isListening = true;
    } catch (e) {
      onError("Failed to start speech recognition.");
      onEnd();
    }
  }

  stop() {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
      this.isListening = false;
    }
  }
  
  isSupported(): boolean {
      return !!this.recognition;
  }
}

export const browserSpeech = new BrowserSpeechService();
