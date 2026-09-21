/**
 * Pulse AI — Voice Dictation & Speech Synthesis Engine
 */
class VoiceEngine {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.synthesis = window.speechSynthesis || null;
    this.initRecognition();
  }

  initRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      this.recognition = new SpeechRec();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.lang = 'en-US';
    }
  }

  toggleDictation(onResult, onStatusChange) {
    if (!this.recognition) {
      alert('Speech Recognition is not supported in this browser. Please use Chrome, Edge, or Safari.');
      return;
    }

    if (this.isListening) {
      this.recognition.stop();
      this.isListening = false;
      if (onStatusChange) onStatusChange(false);
    } else {
      try {
        this.recognition.start();
        this.isListening = true;
        if (onStatusChange) onStatusChange(true);

        this.recognition.onresult = (event) => {
          let transcript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            transcript += event.results[i][0].transcript;
          }
          if (onResult) onResult(transcript);
        };

        this.recognition.onerror = (event) => {
          console.warn('[VOICE] Recognition error:', event.error);
          this.isListening = false;
          if (onStatusChange) onStatusChange(false);
        };

        this.recognition.onend = () => {
          this.isListening = false;
          if (onStatusChange) onStatusChange(false);
        };
      } catch (err) {
        console.error('[VOICE] Start error:', err);
        this.isListening = false;
        if (onStatusChange) onStatusChange(false);
      }
    }
  }

  speakText(text, onDone, onStart) {
    if (!this.synthesis) return;
    
    // Stop any existing speech
    this.synthesis.cancel();

    // Strip markdown formatting for cleaner speech
    const plainText = text.replace(/`{1,3}[\s\S]*?`{1,3}/g, '')
      .replace(/#+\s/g, '')
      .replace(/[*_~]/g, '')
      .trim();

    if (!plainText) {
      if (onDone) onDone();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(plainText);
    utterance.rate = 1.05;
    utterance.pitch = 1.0;

    utterance.onstart = () => {
      this.isSpeaking = true;
      if (onStart) onStart();
    };

    utterance.onend = () => {
      this.isSpeaking = false;
      if (onDone) onDone();
    };

    utterance.onerror = () => {
      this.isSpeaking = false;
      if (onDone) onDone();
    };

    this.synthesis.speak(utterance);
  }

  toggleSpeech(text, onStart, onDone) {
    if (!this.synthesis) return;

    if (this.synthesis.speaking) {
      this.synthesis.cancel();
      this.isSpeaking = false;
      if (onDone) onDone();
    } else {
      this.speakText(text, onDone, onStart);
    }
  }

  stopSpeech() {
    if (this.synthesis) {
      this.synthesis.cancel();
      this.isSpeaking = false;
    }
  }
}

export const voiceEngine = new VoiceEngine();
