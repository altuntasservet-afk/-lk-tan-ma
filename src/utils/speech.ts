export function speakFrench(text: string, rate: number = 1.0, onEnd?: () => void): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'fr-FR';
  utterance.rate = rate;

  const voices = window.speechSynthesis.getVoices();
  const frenchVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith('fr-fr')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('fr'));

  if (frenchVoice) {
    utterance.voice = frenchVoice;
  }

  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }

  window.speechSynthesis.speak(utterance);
}

export function stopFrenchSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
