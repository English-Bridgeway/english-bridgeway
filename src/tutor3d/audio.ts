/** The audio context the 3D tutor reads speech from. Kept apart from three.js so pages can import it cheaply. */
let audioCtx: AudioContext | null = null;

export const avatarAudioContext = () => audioCtx;

/**
 * Creates or resumes the audio context. Call it from a click or key press: browsers only let
 * sound through a context that a user gesture started. Until it runs, the avatar animates
 * ElevenLabs replies from the text instead of the sound, so the audio is never muted.
 */
export function unlockAvatarAudio() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audioCtx ??= new Ctx();
    if (audioCtx.state !== "running") void audioCtx.resume();
  } catch {
    audioCtx = null;
  }
}
