// ============================================================
// Voice Announcement Module - Web Speech API
// Supports English, Hindi, Marathi
// ============================================================

import type { Language } from '@/store/types';

const ANNOUNCEMENTS: Record<Language, (token: number) => string> = {
  en: (token) => `Token number ${token}, please proceed to the doctor.`,
  hi: (token) => `Token number ${token}, kripya doctor ke paas jaayein.`,
  mr: (token) => `Token number ${token}, krupaya doctor kade jaa.`,
};

export function announceToken(tokenNumber: number, language: Language = 'en'): void {
  if (!('speechSynthesis' in window)) {
    console.warn('Speech synthesis not supported');
    return;
  }

  // Cancel any ongoing speech
  window.speechSynthesis.cancel();

  const text = ANNOUNCEMENTS[language](tokenNumber);
  const utterance = new SpeechSynthesisUtterance(text);

  // Set language
  const langMap: Record<Language, string> = {
    en: 'en-IN',
    hi: 'hi-IN',
    mr: 'mr-IN',
  };

  utterance.lang = langMap[language];
  utterance.rate = 0.9;
  utterance.pitch = 1;
  utterance.volume = 1;

  // Try to find appropriate voice
  const voices = window.speechSynthesis.getVoices();
  const targetVoice = voices.find((v) => v.lang.startsWith(langMap[language].split('-')[0]));
  if (targetVoice) {
    utterance.voice = targetVoice;
  }

  window.speechSynthesis.speak(utterance);
}

// Pre-load voices
if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}
