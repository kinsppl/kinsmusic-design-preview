// Shared speech synthesis for preview and host playback. No paid API required.
export function speakAnnouncement(text: string, timeoutMs = 30000): Promise<void> {
  const message = text.trim();
  if (!message || message.length > 200) return Promise.reject(new Error("Enter 1–200 characters."));
  if (typeof window === "undefined" || !window.speechSynthesis || !window.SpeechSynthesisUtterance)
    return Promise.reject(new Error("Speech synthesis is unavailable on this device."));
  return new Promise((resolve, reject) => {
    const speech = new SpeechSynthesisUtterance(message);
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error); else resolve();
    };
    const timer = setTimeout(() => {
      finish(new Error("Speech playback timed out."));
      window.speechSynthesis.cancel();
    }, timeoutMs);
    speech.onend = () => finish();
    speech.onerror = () => finish(new Error("Speech playback failed."));
    try { window.speechSynthesis.speak(speech); }
    catch { finish(new Error("Unable to start speech playback.")); }
  });
}
