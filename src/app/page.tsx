"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type RoundWinner = "red" | "blue";

function useSpeechRecognition(onResult: (transcript: string) => void) {
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const SpeechRecognitionAPI =
      typeof SpeechRecognition !== "undefined"
        ? SpeechRecognition
        : typeof webkitSpeechRecognition !== "undefined"
          ? webkitSpeechRecognition
          : null;
    if (!SpeechRecognitionAPI) return;

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      // Use only the latest result; in continuous mode results accumulate
      // and we must not re-process old utterances (e.g. "team red" from earlier).
      const lastResultIndex = event.results.length - 1;
      const lastResult = event.results[lastResultIndex];
      if (!lastResult || !lastResult.isFinal) return;
      const transcript = lastResult[0].transcript.toLowerCase().trim();
      if (transcript) onResultRef.current(transcript);
    };

    recognition.onerror = () => {};
    recognitionRef.current = recognition;
    recognition.start();

    return () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    };
  }, []);
}

function announceScore(red: number, blue: number) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(`${red}:${blue}`);
  utterance.rate = 1.2;
  utterance.volume = 1;
  utterance.pitch = 1.1;
  window.speechSynthesis.speak(utterance);
}

export default function Home() {
  const [redScore, setRedScore] = useState(0);
  const [blueScore, setBlueScore] = useState(0);
  const [roundHistory, setRoundHistory] = useState<RoundWinner[]>([]);
  const lastAnnouncedRef = useRef<string>("0:0");
  const isInitialMount = useRef(true);
  const lastNextRoundAtRef = useRef<number>(0);
  const lastNextRoundTranscriptRef = useRef<string>("");
  const NEXT_ROUND_DEBOUNCE_MS = 2500;

  // Refs so "next round" can read current values once and do a single state update
  // (avoids Strict Mode double-invoke and multiple speech events adding duplicates)
  const redScoreRef = useRef(redScore);
  const blueScoreRef = useRef(blueScore);
  const roundHistoryRef = useRef(roundHistory);
  redScoreRef.current = redScore;
  blueScoreRef.current = blueScore;
  roundHistoryRef.current = roundHistory;

  const handleScoreUpdate = useCallback((red: number, blue: number) => {
    const key = `${red}:${blue}`;
    if (lastAnnouncedRef.current !== key) {
      lastAnnouncedRef.current = key;
      announceScore(red, blue);
    }
  }, []);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    handleScoreUpdate(redScore, blueScore);
  }, [redScore, blueScore, handleScoreUpdate]);

  const processVoiceCommand = useCallback((transcript: string) => {
    const t = transcript.toLowerCase().trim();

    if (t.includes("team red") && (t.includes("plus one") || t.includes("+1"))) {
      setRedScore((s) => Math.max(0, s + 1));
      return;
    }
    if (t.includes("team blue") && (t.includes("plus one") || t.includes("+1"))) {
      setBlueScore((s) => Math.max(0, s + 1));
      return;
    }
    if (t.includes("team red") && (t.includes("minus one") || t.includes("-1"))) {
      setRedScore((s) => Math.max(0, s - 1));
      return;
    }
    if (t.includes("team blue") && (t.includes("minus one") || t.includes("-1"))) {
      setBlueScore((s) => Math.max(0, s - 1));
      return;
    }
    if (t.includes("next round")) {
      const now = Date.now();
      // Ignore duplicate "next round" (same phrase or within debounce window)
      if (t === lastNextRoundTranscriptRef.current && now - lastNextRoundAtRef.current < NEXT_ROUND_DEBOUNCE_MS) return;
      if (now - lastNextRoundAtRef.current < NEXT_ROUND_DEBOUNCE_MS) return;
      lastNextRoundAtRef.current = now;
      lastNextRoundTranscriptRef.current = t;

      const r = redScoreRef.current;
      const b = blueScoreRef.current;
      const prevHistory = roundHistoryRef.current;
      const winner: RoundWinner = r > b ? "red" : b > r ? "blue" : "red";
      const newHistory = r !== b ? [...prevHistory, winner] : prevHistory;

      setRedScore(0);
      setBlueScore(0);
      setRoundHistory(newHistory);
    }
  }, []);

  useSpeechRecognition(processVoiceCommand);

  const handleReset = () => {
    setRedScore(0);
    setBlueScore(0);
    setRoundHistory([]);
    lastAnnouncedRef.current = "0:0";
    lastNextRoundAtRef.current = 0;
    lastNextRoundTranscriptRef.current = "";
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance("0:0");
      window.speechSynthesis.speak(u);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-950 text-white">
      <div className="flex flex-1 flex-col items-stretch justify-center">
        <div className="flex w-full flex-1 items-center justify-center gap-0">
          {/* Team Red - Left */}
          <section className="flex flex-1 flex-col items-center justify-center border-r-4 border-red-600 bg-red-950/40 py-12">
            <h2 className="mb-4 text-2xl font-bold tracking-wide text-red-400 sm:text-3xl">
              Team Red
            </h2>
            <p className="text-8xl font-black tabular-nums text-red-400 sm:text-9xl md:text-[12rem]">
              {redScore}
            </p>
          </section>

          {/* Team Blue - Right */}
          <section className="flex flex-1 flex-col items-center justify-center border-l-4 border-blue-600 bg-blue-950/40 py-12">
            <h2 className="mb-4 text-2xl font-bold tracking-wide text-blue-400 sm:text-3xl">
              Team Blue
            </h2>
            <p className="text-8xl font-black tabular-nums text-blue-400 sm:text-9xl md:text-[12rem]">
              {blueScore}
            </p>
          </section>
        </div>

        {/* Round history - bottom, small */}
        {roundHistory.length > 0 && (
          <div className="border-t border-neutral-700 bg-neutral-900/80 px-4 py-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-neutral-500">
              Round winners
            </p>
            <div className="flex flex-wrap gap-2">
              {roundHistory.map((winner, i) => (
                <span
                  key={i}
                  className={`rounded px-2 py-0.5 text-sm font-semibold ${
                    winner === "red"
                      ? "bg-red-600/80 text-red-100"
                      : "bg-blue-600/80 text-blue-100"
                  }`}
                >
                  Round {i + 1}: {winner === "red" ? "Red" : "Blue"}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Reset button */}
        <div className="flex justify-center border-t border-neutral-800 bg-neutral-900/60 px-4 py-4">
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg bg-neutral-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-600 active:bg-neutral-500"
          >
            Reset score & rounds
          </button>
        </div>
      </div>
    </div>
  );
}
