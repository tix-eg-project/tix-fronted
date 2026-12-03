/**
 * A soft two-note "ding" for a new chat message or friend request.
 *
 * Made with the Web Audio API, so there is no sound file to download.
 * Browsers only allow audio after the visitor has clicked or typed on the
 * page once; until then a ding is simply skipped (never an error).
 *
 * Customers can turn it off from the chat page; the choice is kept in this
 * browser (localStorage).
 */

const STORAGE_KEY = "tix_chat_sound";
const MIN_GAP_MS = 1200; // a burst of messages rings once, not five times

let ctx: AudioContext | null = null;
let lastPlayed = 0;
let unlockBound = false;

export function isChatSoundOn(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setChatSoundOn(on: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    /* private mode: the choice lasts until the tab closes */
  }
  if (on) playChatDing(true);
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

/** Call once on the client: the first click or key press unlocks audio. */
export function bindChatSoundUnlock(): void {
  if (unlockBound || typeof window === "undefined") return;
  unlockBound = true;
  const unlock = () => {
    const a = audio();
    if (a && a.state === "suspended") a.resume().catch(() => {});
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}

/** force: play even when muted (the preview when switching it on). */
export function playChatDing(force = false): void {
  if (!force && !isChatSoundOn()) return;
  const now = Date.now();
  if (!force && now - lastPlayed < MIN_GAP_MS) return;

  const a = audio();
  if (!a) return;
  if (a.state !== "running") {
    // Only on a click (the preview): resuming outside one would ring late,
    // at the visitor's next click, which is worse than no ding.
    if (force) a.resume().then(() => ring(a)).catch(() => {});
    return;
  }
  ring(a);
}

function ring(a: AudioContext): void {
  lastPlayed = Date.now();
  const t0 = a.currentTime;
  const out = a.createGain();
  out.gain.value = 0.18; // soft: well under the page's other sounds
  out.connect(a.destination);

  // Two short notes, the second a fifth above: E6 then B6.
  [
    { freq: 1318.5, at: 0 },
    { freq: 1975.5, at: 0.11 },
  ].forEach(({ freq, at }) => {
    const osc = a.createOscillator();
    const env = a.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0.0001, t0 + at);
    env.gain.exponentialRampToValueAtTime(1, t0 + at + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.32);
    osc.connect(env).connect(out);
    osc.start(t0 + at);
    osc.stop(t0 + at + 0.34);
  });
}
