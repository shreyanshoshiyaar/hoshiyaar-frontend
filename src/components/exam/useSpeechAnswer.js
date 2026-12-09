import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { SpeechRecognition as NativeSpeech } from '@capacitor-community/speech-recognition';

// Speak an answer: the phone's own recogniser in the Android app (listens until the child stops), the browser's
// speech input on the website (tap again to stop). Indian English; Hinglish words come through as heard.
const canUseNative = () => {
  try { return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('SpeechRecognition'); } catch (_) { return false; }
};
const WebSR = () => (typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null);

export const speechSupported = () => canUseNative() || Boolean(WebSR());

export function useSpeechAnswer({ onText }) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const textRef = useRef('');
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const stop = () => {
    const rec = recRef.current;
    recRef.current = null;
    if (rec) { try { rec.stop(); } catch (_) {} }
    if (canUseNative()) NativeSpeech.stop().catch(() => {});
    setListening(false);
  };
  useEffect(() => () => stop(), []);

  const startNative = async () => {
    try {
      const { available } = await NativeSpeech.available();
      if (!available) { setError('Speaking is not available on this phone. Please type your answer.'); return; }
      let perm = await NativeSpeech.checkPermissions();
      if (perm.speechRecognition !== 'granted') perm = await NativeSpeech.requestPermissions();
      if (perm.speechRecognition !== 'granted') { setError('Microphone blocked. Allow the microphone for HoshiYaar in phone settings, or type your answer.'); return; }
      setListening(true);
      const { matches = [] } = await NativeSpeech.start({ language: 'en-IN', maxResults: 1, partialResults: false, popup: false });
      setListening(false);
      const heard = String(matches[0] || '').trim();
      if (heard) onTextRef.current?.(heard);
      else setError("Didn't catch that. Tap the mic and try again.");
    } catch (e) {
      setListening(false);
      const msg = String(e?.message || e || '');
      setError(/permission/i.test(msg) ? 'Microphone blocked. Allow it in phone settings, or type your answer.'
        : /network|server/i.test(msg) ? 'Speaking needs internet. Check the connection and try again.'
          : "Didn't catch that. Tap the mic and try again.");
    }
  };

  const startWeb = () => {
    const SR = WebSR();
    if (!SR) { setError('Speaking is not available here. Please type your answer.'); return; }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.continuous = true;
    rec.interimResults = true;
    textRef.current = '';
    rec.onresult = (ev) => {
      let finalText = '';
      let live = '';
      for (let i = 0; i < ev.results.length; i++) {
        const t = ev.results[i][0]?.transcript || '';
        if (ev.results[i].isFinal) finalText += `${t} `; else live += t;
      }
      textRef.current = finalText.trim();
      setInterim(`${finalText}${live}`.trim());
    };
    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') setError('Microphone blocked. Allow it in the browser, or type your answer.');
      else if (ev.error === 'no-speech') setError("Didn't hear anything. Tap the mic and speak.");
    };
    rec.onend = () => {
      const heard = (textRef.current || '').trim();
      recRef.current = null;
      setListening(false);
      setInterim('');
      if (heard) onTextRef.current?.(heard);
    };
    recRef.current = rec;
    try { rec.start(); setListening(true); } catch (_) { setListening(false); }
  };

  const toggle = () => {
    setError('');
    if (listening) { stop(); return; }
    if (canUseNative()) startNative(); else startWeb();
  };

  return { listening, interim, error, toggle, stop };
}
