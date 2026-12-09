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

// What was said, kept here rather than read back from the browser's list each time: Chrome on Android empties and
// rebuilds that list mid-answer and sends a phrase again as it grows ("so gas" → "so gas becomes"), so reading the
// whole list lost the start of the answer. Each finished phrase is added once (a longer copy replaces the shorter),
// and the words still being heard when Stop is pressed are kept too (they were dropped before). Exported for tests.
export const transcriptKeeper = () => {
  const finals = [];
  let live = '';
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9ऀ-ॿ ]/g, '').replace(/\s+/g, ' ').trim();
  const addFinal = (t) => {
    const text = String(t || '').trim();
    if (!text) return;
    const last = finals[finals.length - 1];
    if (finals.length > 1 && norm(text).startsWith(norm(finals.join(' ')))) finals.splice(0, finals.length, text); // repeats all so far
    else if (last && norm(text).startsWith(norm(last))) finals[finals.length - 1] = text; // grown copy of the last phrase
    else if (last && norm(last).startsWith(norm(text))) return; // a shorter repeat of it
    else finals.push(text);
  };
  const onResult = (ev) => {
    live = '';
    for (let i = ev.resultIndex || 0; i < ev.results.length; i++) {
      const t = ev.results[i][0]?.transcript || '';
      if (ev.results[i].isFinal) addFinal(t); else live += ` ${t}`;
    }
    live = live.trim();
    const last = finals[finals.length - 1];
    // Android repeats the latest finished phrase as "still being heard": don't count it twice
    if (last && live && norm(last).endsWith(norm(live))) live = '';
    // …or as the start of what is heard now ("so gas becomes" + "gas is"): keep only the new words
    else if (last && live && norm(live).startsWith(norm(last))) live = live.split(/\s+/).slice(norm(last).split(' ').length).join(' ');
    return [...finals, live].join(' ').replace(/\s+/g, ' ').trim();
  };
  return { onResult };
};

// Android app dictation. The phone's recogniser ends its session as soon as the child pauses, so a long answer was
// cut at the first pause (and showed no words while speaking). This keeps listening until Stop: words stream in as
// they are heard, and when a session ends (a pause, or Android's silence timeout) its words are kept and a new
// session starts. Stop keeps the words still being heard. `plugin` is the Capacitor plugin (a stand-in in tests).
export const nativeDictation = ({ plugin, onUpdate, onDone, onFail, wait = (ms) => new Promise((r) => setTimeout(r, ms)), pollMs = 700, graceMs = 600, maxMs = 3 * 60 * 1000 }) => {
  const parts = [];
  let session = '';
  let want = true;
  let busy = false;
  let finished = false;
  let poll = null;
  let handle = null;
  const startedAt = Date.now();
  const text = () => [...parts, session].join(' ').replace(/\s+/g, ' ').trim();
  const keepSession = () => { if (session) parts.push(session); session = ''; };
  const begin = async () => {
    session = '';
    await plugin.start({ language: 'en-IN', maxResults: 1, partialResults: true, popup: false });
  };
  const finish = async (err) => {
    if (finished) return;
    finished = true;
    want = false;
    if (poll) clearInterval(poll);
    try { await handle?.remove?.(); } catch (_) { /* ignore */ }
    if (err) onFail(err, text()); else onDone(text());
  };
  const stop = async () => {
    if (finished) return;
    want = false;
    try { await plugin.stop(); } catch (_) { /* already stopped */ }
    await wait(graceMs); // the last words arrive just after stopping
    keepSession();
    await finish();
  };
  const run = async () => {
    handle = await plugin.addListener('partialResults', (d) => {
      if (finished) return;
      session = String(d?.matches?.[0] || '').trim();
      onUpdate(text());
    });
    try { await begin(); } catch (e) { await finish(e); return; }
    poll = setInterval(async () => {
      if (!want || busy || finished) return;
      busy = true;
      try {
        const { listening } = await plugin.isListening();
        if (!listening) {
          await wait(graceMs); // the session's final words come just after it ends
          if (!want || finished) return;
          keepSession();
          onUpdate(text());
          if (Date.now() - startedAt >= maxMs) { await finish(); return; }
          try { await begin(); } catch (e) { await finish(e); }
        }
      } catch (_) { /* a failed check: try again on the next tick */ } finally { busy = false; }
    }, pollMs);
  };
  run();
  return { stop };
};

export function useSpeechAnswer({ onText }) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const textRef = useRef('');
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const nativeRef = useRef(null);
  const stop = () => {
    const rec = recRef.current;
    recRef.current = null;
    if (rec) { try { rec.stop(); } catch (_) {} }
    const dict = nativeRef.current;
    nativeRef.current = null;
    if (dict) dict.stop(); // keeps the last words, then hands the answer over (onDone)
    else if (canUseNative()) NativeSpeech.stop().catch(() => {});
    setListening(false);
  };
  // Leaving the screen while listening: stop the mic, and drop what was heard (there is no answer box any more)
  const aliveRef = useRef(true);
  const deliver = (t) => { if (aliveRef.current) onTextRef.current?.(t); };
  useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; stop(); }; }, []);

  const startNative = async () => {
    try {
      const { available } = await NativeSpeech.available();
      if (!available) { setError('Speaking is not available on this phone. Please type your answer.'); return; }
      let perm = await NativeSpeech.checkPermissions();
      if (perm.speechRecognition !== 'granted') perm = await NativeSpeech.requestPermissions();
      if (perm.speechRecognition !== 'granted') { setError('Microphone blocked. Allow the microphone for HoshiYaar in phone settings, or type your answer.'); return; }
      setListening(true);
      setInterim('');
      nativeRef.current = nativeDictation({
        plugin: NativeSpeech,
        onUpdate: (t) => setInterim(t),
        onDone: (heard) => {
          nativeRef.current = null;
          setListening(false);
          setInterim('');
          if (heard) deliver(heard);
          else setError("Didn't catch that. Tap the mic and try again.");
        },
        onFail: (e, heard) => {
          nativeRef.current = null;
          setListening(false);
          setInterim('');
          if (heard) { deliver(heard); return; }
          const msg = String(e?.message || e || '');
          setError(/permission/i.test(msg) ? 'Microphone blocked. Allow it in phone settings, or type your answer.'
            : /network|server/i.test(msg) ? 'Speaking needs internet. Check the connection and try again.'
              : "Didn't catch that. Tap the mic and try again.");
        },
      });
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
    const keeper = transcriptKeeper();
    rec.onresult = (ev) => {
      textRef.current = keeper.onResult(ev);
      setInterim(textRef.current);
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
      if (heard) deliver(heard);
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
