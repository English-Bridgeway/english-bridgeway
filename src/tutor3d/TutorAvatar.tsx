import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Bot, Loader2 } from "lucide-react";
import { cn } from "../utils/cn";
import type { AvatarMood, TalkingAvatar } from "./TalkingAvatar";

export type TutorAvatarHandle = {
  /** Lip-sync to an ElevenLabs <audio> element (text is the fallback when the sound can't be read). */
  attachAudio: (audio: HTMLAudioElement, text?: string) => void;
  /** Lip-sync to the browser's voice; call from the utterance's start event. */
  speakText: (text: string) => void;
  /** Pass a speechSynthesis boundary event's charIndex to keep the mouth in time. */
  syncWord: (charIndex: number) => void;
  stopSpeaking: () => void;
};

type Props = {
  ref?: Ref<TutorAvatarHandle>;
  mood: AvatarMood;
  speaking: boolean;
  name?: string;
  className?: string;
};

/** The talking 3D tutor. three.js loads only when this is on screen, in its own chunk. */
export function TutorAvatar({ ref, mood, speaking, name = "Bridget", className }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<TalkingAvatar | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let cancelled = false;
    let avatar: TalkingAvatar | null = null;
    import("./TalkingAvatar")
      .then(async ({ TalkingAvatar }) => {
        if (cancelled) return;
        avatar = new TalkingAvatar(box);
        await avatar.load();
        if (cancelled) return;
        avatarRef.current = avatar;
        setState("ready");
      })
      .catch(() => !cancelled && setState("failed"));
    return () => {
      cancelled = true;
      avatarRef.current = null;
      avatar?.dispose();
    };
  }, []);

  useEffect(() => {
    avatarRef.current?.setMood(mood);
  }, [mood, state]);

  useImperativeHandle(ref, () => ({
    attachAudio: (audio, text) => avatarRef.current?.attachAudio(audio, text),
    speakText: (text) => avatarRef.current?.speakText(text),
    syncWord: (i) => avatarRef.current?.syncWord(i),
    stopSpeaking: () => avatarRef.current?.stopSpeaking(),
  }), []);

  const label = speaking ? "Speaking" : mood === "listening" ? "Listening" : mood === "thinking" ? "Thinking" : "Ready";
  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#e9ecff] via-[#f4f6ff] to-[#dfe9ff] shadow-card", className)}>
      <div ref={boxRef} className="absolute inset-0" aria-hidden="true" />
      {state !== "ready" && (
        <div className="absolute inset-0 grid place-items-center text-ink-600">
          {state === "loading" ? (
            <Loader2 className="h-8 w-8 animate-spin" aria-label="Loading your tutor" />
          ) : (
            <span className="grid h-20 w-20 place-items-center rounded-full bg-brand-primary text-white"><Bot className="h-10 w-10" aria-hidden="true" /></span>
          )}
        </div>
      )}
      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold text-ink-900 shadow-sm backdrop-blur">
        {name}
        <span role="status" className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs", speaking ? "bg-green-100 text-green-800" : mood === "listening" ? "bg-red-100 text-red-700" : "bg-ink-50 text-muted")}>
          <span className={cn("h-1.5 w-1.5 rounded-full", speaking ? "animate-pulse bg-green-600" : mood === "listening" ? "animate-pulse bg-red-600" : "bg-ink-500")} aria-hidden="true" />
          {label}
        </span>
      </div>
    </div>
  );
}
