// Shared speech synthesis for preview and host playback. No paid API required.
// Kept outside the function on purpose: some browsers drop a spoken message halfway if nothing holds on to it.
let current: SpeechSynthesisUtterance | null = null;

/** The phone's own English voice, if it has one. */
function englishVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === "en-US" && v.localService) ?? voices.find((v) => v.lang.startsWith("en"));
}

export const NO_SOUND = "No sound came out. Take your phone off silent and turn the volume up, then try again.";

export function speakAnnouncement(text: string, timeoutMs = 30000): Promise<void> {
  const message = text.trim();
  if (!message || message.length > 200) return Promise.reject(new Error("Enter 1–200 characters."));
  if (typeof window === "undefined" || !window.speechSynthesis || !window.SpeechSynthesisUtterance)
    return Promise.reject(new Error("This browser can't read messages out loud."));
  const synth = window.speechSynthesis;
  return new Promise((resolve, reject) => {
    // Clear anything stuck from before, so this message starts right away.
    synth.cancel();
    const speech = new SpeechSynthesisUtterance(message);
    speech.lang = "en-US";
    const voice = englishVoice();
    if (voice) speech.voice = voice;
    speech.rate = 1;
    speech.volume = 1;
    current = speech;
    let settled = false;
    let started = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(startCheck);
      if (current === speech) current = null;
      if (error) reject(error);
      else resolve();
    };
    const timer = setTimeout(() => {
      finish(new Error("Speech playback timed out."));
      synth.cancel();
    }, timeoutMs);
    // If the phone never starts talking, say why instead of staying quiet.
    const startCheck = setTimeout(() => {
      if (!started && !synth.speaking) {
        synth.cancel();
        finish(new Error(NO_SOUND));
      }
    }, 2500);
    speech.onstart = () => {
      started = true;
    };
    speech.onend = () => finish();
    speech.onerror = (e) => finish(e.error === "interrupted" || e.error === "canceled" ? undefined : new Error(NO_SOUND));
    try {
      // Must run inside the tap itself: phones only allow sound that starts from a tap.
      synth.speak(speech);
      synth.resume();
    } catch {
      finish(new Error(NO_SOUND));
    }
  });
}
