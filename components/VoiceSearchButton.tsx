"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { toast } from "react-toastify";
import { useLanguage } from "@/context/LanguageContext";

type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
};

function getRecognition(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * The microphone in the search box, like the app: the visitor speaks, the
 * words land in the box (live while they talk) and the search runs. Uses the
 * browser's own speech recognition (Chrome, Edge, Safari), in Egyptian Arabic
 * or English with the site language. Hidden where the browser has none.
 */
export default function VoiceSearchButton({
  onText,
  onFinal,
  className = "",
}: {
  onText: (text: string) => void;
  onFinal: (text: string) => void;
  className?: string;
}) {
  const { t, lang } = useLanguage();
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<Recognition | null>(null);

  useEffect(() => {
    setSupported(Boolean(getRecognition()));
    return () => recRef.current?.abort();
  }, []);

  if (!supported) return null;

  const start = () => {
    const Ctor = getRecognition();
    if (!Ctor) {
      toast.info(t("extras.voiceNotSupported"));
      return;
    }
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new Ctor();
    rec.lang = lang === "ar" ? "ar-EG" : "en-US";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const chunk = e.results[i][0]?.transcript ?? "";
        if (e.results[i].isFinal) finalText += chunk;
        else interim += chunk;
      }
      onText((finalText + interim).trim());
    };
    rec.onerror = (e: any) => {
      if (e?.error === "not-allowed" || e?.error === "service-not-allowed") toast.error(t("extras.voiceNotSupported"));
      else if (e?.error !== "aborted" && e?.error !== "no-speech") toast.error(t("extras.voiceError"));
    };
    rec.onend = () => {
      setListening(false);
      const text = finalText.trim();
      if (text) onFinal(text);
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
      toast.info(t("extras.listening"), { autoClose: 2500, toastId: "voice-listening" });
    } catch {
      setListening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={start}
      aria-label={t("extras.voiceSearch")}
      title={t("extras.voiceSearch")}
      className={`flex items-center justify-center transition-colors ${listening ? "text-red-600 animate-pulse" : "text-gray-600 hover:text-black"} ${className}`}
    >
      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
    </button>
  );
}
