
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  ChevronDown,
  Clock,
  Globe,
  LogOut,
  Maximize2,
  Mic,
  Monitor,
  MoreVertical,
  RefreshCw,
  ScanLine,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

export type AnswerRequest = {
  question: string;
  transcript: string;
  language: string;
  image?: string;
};

export type TranscribeRequest = {
  audio: string;
  mimeType: string;
  language: string;
};

type Props = {
  stream: MediaStream | null;
  language?: string;
  autoAnswerDefault?: boolean;
  durationSeconds?: number;
  planLabel?: string;
  title?: string;
  onRequestAnswer?: (request: AnswerRequest) => Promise<string>;
  onTranscribeAudio?: (request: TranscribeRequest) => Promise<string>;
  onRomanize?: (text: string) => Promise<string>;
  onTranscriptLine?: (text: string) => void;
  onExit: () => void;
};

type Speaker = "interviewer" | "you";

type Line = {
  id: number;
  text: string;
  speaker: Speaker;
  time: string;
  isQuestion: boolean;
};

type AnswerItem = {
  id: number;
  question: string;
  image?: string;
  answer: string;
  status: "loading" | "done" | "error";
};

type RecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const LANGUAGES = [
  { value: "en", label: "English", code: "en-US" },
  { value: "es", label: "Spanish", code: "es-ES" },
  { value: "fr", label: "French", code: "fr-FR" },
  { value: "de", label: "German", code: "de-DE" },
  { value: "ar", label: "Arabic", code: "ar-SA" },
  { value: "ur", label: "Urdu", code: "ur-PK" },
  { value: "ur-roman", label: "Roman Urdu", code: "ur-PK" },
];

const ghostBtn =
  "flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-black/60 px-4 text-[14px] font-medium text-[#E5E7EB] backdrop-blur transition hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50";

const CHUNK_MS = 5000;
const SILENCE_THRESHOLD = 3;



const EN_RE =
  /(^|[.!?]\s+)(what|why|how|when|where|who|whom|whose|which|can|could|do|does|did|is|are|was|were|will|would|should|shall|may|might|have|has|had|tell me|explain|describe|define|compare|walk me|give me|difference|list|name)\b/i;

const ROMAN_RE =
  /\b(kya|kia|kiya|kyun|kyon|kyu|kiyun|kaise|kaisay|kese|kesay|kaisa|kaisi|kab|kahan|kaha|kidhar|kaun|kon|kis|kisko|kisne|kitna|kitni|kitne|konsa|kaunsa|konsi|kaunsi|batao|bataiye|bataen|batain|bata|samjhao|samjhaiye|samjhain|farq|fark|matlab)\b/i;

const URDU_RE =
  /[؟?]|(کیا|کیوں|کیسے|کیسا|کیسی|کب|کہاں|کون|کس|کتنا|کتنی|کتنے|کونسا|کونسی|بتائیں|بتاؤ|بتائیے|سمجھائیں|سمجھاؤ|فرق|مطلب)/;

function looksLikeQuestion(text: string) {
  const t = text.trim();

  if (t.length < 5) return false;
  if (t.includes("?") || t.includes("؟")) return true;

  return EN_RE.test(t) || ROMAN_RE.test(t) || URDU_RE.test(t);
}

function formatTime(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;

  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function clockTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onloadend = () => {
      const result = String(reader.result || "");
      resolve(result.split(",")[1] || "");
    };

    reader.onerror = () => reject(new Error("Unable to read audio."));
    reader.readAsDataURL(blob);
  });
}


function waitForShareIce(pc: RTCPeerConnection) {
  return new Promise<void>((resolve) => {
    if (pc.iceGatheringState === "complete") {
      resolve();
      return;
    }

    const handleChange = () => {
      if (pc.iceGatheringState === "complete") {
        pc.removeEventListener(
          "icegatheringstatechange",
          handleChange
        );
        resolve();
      }
    };

    pc.addEventListener(
      "icegatheringstatechange",
      handleChange
    );

    setTimeout(() => {
      pc.removeEventListener(
        "icegatheringstatechange",
        handleChange
      );
      resolve();
    }, 8000);
  });
}



export default function LiveSession({
  stream: initialStream,
  language = "en",
  autoAnswerDefault = false,
  durationSeconds = 600,
  planLabel = "Free",
  title = "AI Assistant",
  onRequestAnswer,
  onTranscribeAudio,
  onRomanize,
  onTranscriptLine,
  onExit,
}: Props) {
  const [stream, setStream] = useState<MediaStream | null>(
    initialStream
  );

  const [audioOn, setAudioOn] = useState(true);
  const [lang, setLang] = useState(language);
  const [remaining, setRemaining] = useState(durationSeconds);

  const [listening, setListening] = useState(false);
  const [tabListening, setTabListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [lines, setLines] = useState<Line[]>([]);

  const [answers, setAnswers] = useState<AnswerItem[]>([]);
  const [autoAnswer, setAutoAnswer] = useState(autoAnswerDefault);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [shareViewOpen, setShareViewOpen] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const videoWrapRef = useRef<HTMLDivElement>(null);

  const recRef = useRef<RecognitionLike | null>(null);
  const wantListeningRef = useRef(false);
  const tabCleanupRef = useRef<(() => void) | null>(null);

  const idRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(initialStream);
  const linesRef = useRef<Line[]>([]);
  const autoAnswerRef = useRef(autoAnswer);
  const langRef = useRef(lang);

  const requestRef = useRef<(q: string, image?: string) => void>(
    () => {}
  );

  const transcriptCbRef = useRef(onTranscriptLine);
  const transcribeRef = useRef(onTranscribeAudio);
  const romanizeRef = useRef(onRomanize);

  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const answersEndRef = useRef<HTMLDivElement>(null);

  
const shareChannelRef = useRef<BroadcastChannel | null>(null);
const sharePeerRef = useRef<RTCPeerConnection | null>(null);
const sharePopupRef = useRef<Window | null>(null);
const outgoingShareStreamRef = useRef<MediaStream | null>(null);
const shareVideoSenderRef = useRef<RTCRtpSender | null>(null);

  transcriptCbRef.current = onTranscriptLine;
  transcribeRef.current = onTranscribeAudio;
  romanizeRef.current = onRomanize;

  /* ---------------- State synchronization ---------------- */

  useEffect(() => {
    autoAnswerRef.current = autoAnswer;
  }, [autoAnswer]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    linesRef.current = lines;
    transcriptEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [lines, interim]);

  useEffect(() => {
    answersEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [answers]);

  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => setNotice(""), 5000);

    return () => clearTimeout(timer);
  }, [notice]);

  /* ---------------- Transcript lines ---------------- */

  const addLine = useCallback(
    (
      rawText: string,
      alreadyRoman = false,
      speaker: Speaker = "interviewer"
    ) => {
      const id = ++idRef.current;
      const time = clockTime();

      const finish = (text: string) => {
        const question = looksLikeQuestion(text);

        setLines((previous) =>
          previous.map((line) =>
            line.id === id
              ? { ...line, text, isQuestion: question }
              : line
          )
        );

        transcriptCbRef.current?.(text);

        if (
          autoAnswerRef.current &&
          question &&
          speaker === "interviewer"
        ) {
          requestRef.current(text);
        }
      };

      setLines((previous) => [
        ...previous,
        {
          id,
          text: rawText,
          speaker,
          time,
          isQuestion: false,
        },
      ]);

      if (
        langRef.current === "ur-roman" &&
        !alreadyRoman &&
        romanizeRef.current
      ) {
        romanizeRef
          .current(rawText)
          .then((roman) => finish(roman || rawText))
          .catch(() => finish(rawText));
      } else {
        finish(rawText);
      }
    },
    []
  );

  /* ---------------- Mic speech to text ---------------- */

  const stopListening = useCallback(() => {
    wantListeningRef.current = false;
    recRef.current?.stop();
    recRef.current = null;

    setListening(false);
    setInterim("");
  }, []);

  const startListening = useCallback(() => {
    const Ctor =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!Ctor) {
      setNotice("Speech recognition works in Chrome or Edge only.");
      return;
    }

    const rec: RecognitionLike = new Ctor();

    rec.continuous = true;
    rec.interimResults = true;

    rec.lang =
      LANGUAGES.find(
        (item) => item.value === langRef.current
      )?.code ?? "en-US";

    rec.onresult = (event) => {
      let interimText = "";

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {
        const result = event.results[i];
        const text = String(result[0].transcript).trim();

        if (result.isFinal) {
          if (text) {
            const speaker: Speaker = tabCleanupRef.current
              ? "you"
              : "interviewer";

            addLine(text, false, speaker);
          }
        } else {
          interimText += `${text} `;
        }
      }

      setInterim(interimText.trim());
    };

    rec.onerror = (event) => {
      const error = String(event.error || "");

      if (error === "no-speech" || error === "aborted") return;

      wantListeningRef.current = false;
      setListening(false);

      if (
        error === "not-allowed" ||
        error === "service-not-allowed"
      ) {
        setNotice(
          "Microphone permission was denied. Allow the mic in the browser address bar."
        );
      } else if (error === "audio-capture") {
        setNotice(
          "No microphone found, or another app is using it."
        );
      } else if (error === "network") {
        setNotice(
          "Speech service could not be reached. Check your internet connection and try again."
        );
      } else {
        setNotice(
          `Speech recognition error: ${error || "unknown"}.`
        );
      }
    };

    rec.onend = () => {
      if (wantListeningRef.current) {
        try {
          rec.start();
        } catch {
          setListening(false);
        }
      } else {
        setListening(false);
      }
    };

    wantListeningRef.current = true;
    recRef.current = rec;

    try {
      rec.start();
      setListening(true);
    } catch {
      wantListeningRef.current = false;
      setListening(false);
      setNotice(
        "Could not start the microphone. Please try again."
      );
    }
  }, [addLine]);

 
/* ---------------- Stream ---------------- */

useEffect(() => {
  streamRef.current = stream;

  if (videoRef.current) {
    videoRef.current.srcObject = stream;
  }

  if (!stream) return;

  const track = stream.getVideoTracks()[0];

  const handleEnded = () => {
    // Ignore the ended event from an old stream
    // when the user has switched to another screen.
    if (track !== streamRef.current?.getVideoTracks()[0]) {
      return;
    }

    stopShareView();
    tabCleanupRef.current?.();
    setStream(null);
  };

  track?.addEventListener("ended", handleEnded);

  return () => {
    track?.removeEventListener("ended", handleEnded);
  };
}, [stream]);
  useEffect(() => {
    if (
      stream &&
      stream.getAudioTracks().length === 0
    ) {
      setNotice(
        'No tab audio was shared. Click "Change tab", pick a Chrome Tab and tick "Also share tab audio".'
      );
    }
  }, [stream]);

 function stopShareView() {
  // Clear the sender reference first
  shareVideoSenderRef.current = null;

  // Close WebRTC connection
  sharePeerRef.current?.close();
  sharePeerRef.current = null;

  // Close BroadcastChannel
  shareChannelRef.current?.close();
  shareChannelRef.current = null;

  // Stop outgoing video tracks
  outgoingShareStreamRef.current
    ?.getTracks()
    .forEach((track) => track.stop());

  outgoingShareStreamRef.current = null;

  // Close Share View popup
  if (
    sharePopupRef.current &&
    !sharePopupRef.current.closed
  ) {
    sharePopupRef.current.close();
  }

  sharePopupRef.current = null;

  setShareViewOpen(false);
}
async function openShareView() {
  const currentStream = streamRef.current;

  if (!currentStream?.getVideoTracks().length) {
    setNotice("Please connect a meeting tab first.");
    return;
  }

  // If Share View is already open, focus it.
  // Do not create another connection.
  if (
    sharePopupRef.current &&
    !sharePopupRef.current.closed
  ) {
    sharePopupRef.current.focus();
    setNotice("Share View is already open.");
    return;
  }

  // Clean up any previous connection.
  sharePeerRef.current?.close();
  sharePeerRef.current = null;

  shareChannelRef.current?.close();
  shareChannelRef.current = null;

  shareVideoSenderRef.current = null;

  outgoingShareStreamRef.current
    ?.getTracks()
    .forEach((track) => track.stop());

  outgoingShareStreamRef.current = null;

  // Create BroadcastChannel before opening popup.
  const channel = new BroadcastChannel("sps-share-view");

  shareChannelRef.current = channel;

  let started = false;

  channel.onmessage = async (event) => {
    // Share View popup is ready.
    if (event.data?.type === "ready" && !started) {
      started = true;

      try {
        const videoTracks =
          streamRef.current?.getVideoTracks() ?? [];

        if (!videoTracks.length) {
          setNotice("Meeting video is no longer available.");
          stopShareView();
          return;
        }

        const pc = new RTCPeerConnection({
          iceServers: [
            {
              urls: "stun:stun.l.google.com:19302",
            },
          ],
        });

        sharePeerRef.current = pc;

        // Send video only.
        const outgoingVideoTrack = videoTracks[0].clone();

        const outgoingStream = new MediaStream([
          outgoingVideoTrack,
        ]);

        outgoingShareStreamRef.current = outgoingStream;

        const sender = pc.addTrack(
          outgoingVideoTrack,
          outgoingStream
        );

        // Save sender so we can replace its video later.
        shareVideoSenderRef.current = sender;

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "connected") {
            setShareViewOpen(true);

            setNotice(
              "Share View is ready. Select its window in your meeting app."
            );
          }

          if (
            pc.connectionState === "failed" ||
            pc.connectionState === "disconnected"
          ) {
            setNotice("Share View connection interrupted.");
          }
        };

        const offer = await pc.createOffer();

        await pc.setLocalDescription(offer);

        await waitForShareIce(pc);

        if (pc.signalingState === "closed") return;

        channel.postMessage({
          type: "offer",
          offer: {
            type: pc.localDescription?.type,
            sdp: pc.localDescription?.sdp,
          },
        });
      } catch (error) {
        console.error("Unable to start Share View:", error);

        setNotice("Could not start Share View. Please try again.");

        stopShareView();
      }
    }

    // Receive answer from Share View popup.
    if (
      event.data?.type === "answer" &&
      sharePeerRef.current
    ) {
      try {
        await sharePeerRef.current.setRemoteDescription({
          type: event.data.answer.type,
          sdp: event.data.answer.sdp,
        });
      } catch (error) {
        console.error("Share View answer error:", error);

        setNotice("Could not connect the Share View window.");
      }
    }

    if (event.data?.type === "error") {
      setNotice("Share View could not receive the meeting video.");
    }
  };

  // Open popup directly from the button click.
  const popup = window.open(
    "/ShareView",
    "SPSMeetingShareView",
    "popup=yes,width=1200,height=700,resizable=yes"
  );

  if (!popup) {
    channel.close();
    shareChannelRef.current = null;

    setNotice(
      "Share View popup was blocked. Allow popups for this website."
    );

    return;
  }

  sharePopupRef.current = popup;

  setNotice("Opening your separate Share View window...");
}

 /* ---------------- Change meeting tab ---------------- */
async function changeTab() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    setNotice("Your browser does not support screen sharing.");
    return;
  }

  try {
    const next = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true,
      selfBrowserSurface: "exclude",
      surfaceSwitching: "include",
      systemAudio: "include",
    } as unknown as DisplayMediaStreamOptions);

    const nextVideoTrack = next.getVideoTracks()[0];

    if (!nextVideoTrack) {
      next.getTracks().forEach((track) => track.stop());
      setNotice("No video source was selected.");
      return;
    }

    const sender = shareVideoSenderRef.current;

    if (sender) {
      const outgoingVideoTrack = nextVideoTrack.clone();

      try {
        await sender.replaceTrack(outgoingVideoTrack);

        outgoingShareStreamRef.current
          ?.getTracks()
          .forEach((track) => track.stop());

        outgoingShareStreamRef.current = new MediaStream([
          outgoingVideoTrack,
        ]);
      } catch (error) {
        console.error("Share View track update failed:", error);

        outgoingVideoTrack.stop();
        next.getTracks().forEach((track) => track.stop());

        setNotice("Could not update the Share View video.");
        return;
      }
    }

    tabCleanupRef.current?.();
    stopListening();

    const previousStream = streamRef.current;

    streamRef.current = next;
    setStream(next);
    setAudioOn(true);

    previousStream
      ?.getTracks()
      .forEach((track) => track.stop());

    const settings = nextVideoTrack.getSettings();

    const sourceName =
      settings.displaySurface === "window"
        ? "window"
        : settings.displaySurface === "browser"
          ? "browser tab"
          : "screen";

    setNotice(
      `Sharing changed successfully. Selected source: ${sourceName}.`
    );

    nextVideoTrack.addEventListener(
      "ended",
      () => {
        if (
          streamRef.current?.getVideoTracks()[0] !==
          nextVideoTrack
        ) {
          return;
        }

        stopShareView();
        tabCleanupRef.current?.();

        streamRef.current = null;
        setStream(null);
        setNotice("Screen sharing stopped.");
      },
      { once: true }
    );
  } catch (error) {
    if (
      error instanceof DOMException &&
      error.name === "NotAllowedError"
    ) {
      setNotice(
        "Screen sharing was cancelled. Please click Change tab and allow sharing."
      );
      return;
    }

    if (
      error instanceof DOMException &&
      error.name === "NotFoundError"
    ) {
      setNotice("No screen or browser tab was selected.");
      return;
    }

    console.error("Screen capture error:", error);

    setNotice(
      error instanceof Error
        ? `Screen sharing failed: ${error.message}`
        : "Unable to start screen sharing. Please try again."
    );
  }
}
  function toggleTabAudio() {
    const tracks = stream?.getAudioTracks() ?? [];
    const next = !audioOn;

    tracks.forEach((track) => {
      track.enabled = next;
    });

    setAudioOn(next);
  }

  function goFullscreen() {
    videoWrapRef.current
      ?.requestFullscreen?.()
      .catch(() => {});
  }

  /* ---------------- Answers ---------------- */

  async function requestAnswer(
    question: string,
    image?: string
  ) {
    const id = ++idRef.current;

    setAnswers((previous) => [
      ...previous,
      {
        id,
        question,
        image,
        answer: "",
        status: "loading",
      },
    ]);

    try {
      if (!onRequestAnswer) {
        throw new Error(
          "The answer service is not connected yet."
        );
      }

      const answer = await onRequestAnswer({
        question,
        transcript: linesRef.current
          .map((line) => line.text)
          .join("\n"),
        language: langRef.current,
        image,
      });

      setAnswers((previous) =>
        previous.map((item) =>
          item.id === id
            ? { ...item, answer, status: "done" }
            : item
        )
      );
    } catch (error) {
      setAnswers((previous) =>
        previous.map((item) =>
          item.id === id
            ? {
                ...item,
                answer:
                  error instanceof Error
                    ? error.message
                    : "Unable to get an answer.",
                status: "error",
              }
            : item
        )
      );
    }
  }

  useEffect(() => {
    requestRef.current = requestAnswer;
  });

  function handleAnswerClick() {
    const recent = linesRef.current
      .slice(-3)
      .map((line) => line.text)
      .join(" ")
      .trim();

    if (!recent) {
      setNotice(
        "Nothing to answer yet. Start listening or type a message."
      );
      return;
    }

    requestAnswer(recent);
  }

  function handleSend() {
    const text = message.trim();

    if (!text) return;

    setMessage("");
    requestAnswer(text);
  }

  function captureScreenshot() {
    const video = videoRef.current;

    if (!video || !video.videoWidth) {
      setNotice(
        "Share a tab first to take a screenshot."
      );
      return;
    }

    const scale = Math.min(
      1,
      1280 / video.videoWidth
    );

    const canvas = document.createElement("canvas");

    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);

    canvas
      .getContext("2d")
      ?.drawImage(
        video,
        0,
        0,
        canvas.width,
        canvas.height
      );

    requestAnswer(
      "Answer the question shown in this screenshot.",
      canvas.toDataURL("image/jpeg", 0.8)
    );
  }

  /* ---------------- Tab audio -> speech to text ---------------- */

  const sendChunk = useCallback(
    async (blob: Blob, mime: string) => {
      const transcribe = transcribeRef.current;

      if (!transcribe) return;

      try {
        setInterim("Transcribing...");

        const audio = await blobToBase64(blob);

        const text = (
          await transcribe({
            audio,
            mimeType: mime.split(";")[0],
            language: langRef.current,
          })
        ).trim();

        if (text) {
          addLine(text, true, "interviewer");
        }
      } catch (err) {
        setNotice(
          err instanceof Error && err.message
            ? `Transcription failed: ${err.message}`
            : "Transcription failed. Please try again."
        );
      } finally {
        setInterim("");
      }
    },
    [addLine]
  );

  
const startTabTranscription = useCallback(() => {
  const audioTrack = streamRef.current?.getAudioTracks()[0];

  if (!audioTrack || audioTrack.readyState !== "live") {
    setNotice(
      'Tab audio is not available. Click "Change tab" and select a Chrome tab with "Also share tab audio" enabled.'
    );
    return false;
  }

  if (typeof MediaRecorder === "undefined") {
    setNotice("Audio recording is not supported in this browser.");
    return false;
  }

  const mime = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
  ].find((type) => MediaRecorder.isTypeSupported(type));

  if (!mime) {
    setNotice("This browser cannot record tab audio. Use Chrome or Edge.");
    return false;
  }

  // Stop any previous transcription.
  tabCleanupRef.current?.();

  streamRef.current?.getAudioTracks().forEach((track) => {
    track.enabled = true;
  });

  setAudioOn(true);

  const audioStream = new MediaStream([audioTrack]);

  let ctx: AudioContext | null = null;
  let meter: ReturnType<typeof setInterval> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  let active = true;
  let recorder: MediaRecorder | null = null;
  let peak = 0;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as any).webkitAudioContext;

    if (AudioCtx) {
      ctx = new AudioCtx();

      const source = ctx.createMediaStreamSource(audioStream);
      const analyser = ctx.createAnalyser();

      analyser.fftSize = 1024;
      source.connect(analyser);

      const buffer = new Uint8Array(analyser.fftSize);

      void ctx.resume();

      meter = setInterval(() => {
        if (!active) return;

        analyser.getByteTimeDomainData(buffer);

        for (let i = 0; i < buffer.length; i++) {
          const diff = Math.abs(buffer[i] - 128);

          if (diff > peak) peak = diff;
        }
      }, 80);
    }
  } catch (error) {
    console.error("Audio analyser error:", error);
    setNotice("Unable to initialize tab audio. Please try again.");
    ctx?.close().catch(() => {});
    return false;
  }

  const cleanup = () => {
    active = false;

    if (meter) clearInterval(meter);
    if (timer) clearTimeout(timer);

    try {
      if (recorder && recorder.state !== "inactive") {
        recorder.stop();
      }
    } catch (error) {
      console.warn("Recorder cleanup:", error);
    }

    ctx?.close().catch(() => {});

    if (tabCleanupRef.current === cleanup) {
      tabCleanupRef.current = null;
    }

    setTabListening(false);
    setListening(false);
    setInterim("");
  };

  tabCleanupRef.current = cleanup;

  const cycle = () => {
    if (!active) return;

    if (audioTrack.readyState !== "live") {
      setNotice("Tab audio stopped. Please select the tab again.");
      cleanup();
      return;
    }

    const parts: Blob[] = [];
    let heard = 0;

    try {
      const rec = new MediaRecorder(audioStream, {
        mimeType: mime,
      });

      recorder = rec;
      peak = 0;

      rec.ondataavailable = (event) => {
        if (event.data.size > 0) {
          parts.push(event.data);
        }
      };

      rec.onerror = (event) => {
        console.error("MediaRecorder error:", event);

        setNotice("Tab audio recording failed. Please reconnect audio.");
        cleanup();
      };

      rec.onstop = () => {
        if (!active) return;

        const blob = new Blob(parts, { type: mime });

        if (
          heard > SILENCE_THRESHOLD &&
          blob.size > 1500
        ) {
          void sendChunk(blob, mime);
        }

        // Start the next recording only after the previous
        // recorder has completely stopped.
        if (active) {
          timer = setTimeout(cycle, 100);
        }
      };

      rec.start();

      timer = setTimeout(() => {
        if (!active) return;

        heard = peak;

        if (rec.state === "recording") {
          rec.stop();
        }
      }, CHUNK_MS);
    } catch (error) {
      console.error("MediaRecorder start error:", error);

      setNotice(
        error instanceof Error
          ? `Audio recording error: ${error.message}`
          : "Unable to start tab audio recording."
      );

      cleanup();
    }
  };

  cycle();

  if (!active) return false;

  setTabListening(true);
  setListening(true);

  return true;
}, [sendChunk]);

  const hasAudio =
    (stream?.getAudioTracks().length ?? 0) > 0;
function toggleListening() {
  if (listening) {
    tabCleanupRef.current?.();
    stopListening();
    return;
  }

  if (hasAudio) {
    const started = startTabTranscription();

    if (started) {
      startListening();
    }
  } else {
    startListening();
  }
}
  function changeLanguage(next: string) {
    setLang(next);
    langRef.current = next;

    if (listening && !tabCleanupRef.current) {
      stopListening();

      setTimeout(() => {
        startListening();
      }, 250);
    }
  }

  function clearTranscript() {
    setLines([]);
    setInterim("");
  }

  /* ---------------- Exit / timer ---------------- */

  const exit = useCallback(() => {
    wantListeningRef.current = false;

    recRef.current?.stop();

    tabCleanupRef.current?.();
    stopShareView();

    streamRef.current
      ?.getTracks()
      .forEach((track) => track.stop());

    onExit();
  }, [onExit]);

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining((value) =>
        Math.max(0, value - 1)
      );
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (remaining === 0) {
      exit();
    }
  }, [remaining, exit]);

 useEffect(() => {
  return () => {
    wantListeningRef.current = false;

    recRef.current?.stop();
    tabCleanupRef.current?.();

    sharePeerRef.current?.close();
    sharePeerRef.current = null;

    shareChannelRef.current?.close();
    shareChannelRef.current = null;

    outgoingShareStreamRef.current
      ?.getTracks()
      .forEach((track) => track.stop());

    outgoingShareStreamRef.current = null;

    if (
      sharePopupRef.current &&
      !sharePopupRef.current.closed
    ) {
      sharePopupRef.current.close();
    }

    sharePopupRef.current = null;
streamRef.current
        ?.getTracks()
        .forEach((track) => track.stop());
  };
}, []);
      
   

  function copyTranscript() {
    navigator.clipboard
      ?.writeText(
        lines.map((line) => line.text).join("\n")
      )
      .then(() => setNotice("Transcript copied."))
      .catch(() => setNotice("Unable to copy."));

    setMenuOpen(false);
  }

  /* ---------------- Render ---------------- */

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-[#0A0A0B] text-white lg:flex-row">

     

      <section className="flex min-h-0 flex-1 flex-col border-white/10 lg:border-r">

        <div
          ref={videoWrapRef}
          className="relative h-[42%] min-h-[200px] shrink-0 bg-black"
        >
          {stream ? (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <Monitor
                size={28}
                className="text-[#6B7280]"
              />

              <p className="text-[14px] text-[#9CA3AF]">
                Sharing stopped. Pick a tab to continue.
              </p>
            </div>
          )}

          <div className="absolute left-3 top-3 flex flex-wrap gap-2">

            <button
              type="button"
              onClick={goFullscreen}
              className={ghostBtn}
            >
              <Maximize2 size={15} />
              Fullscreen
            </button>

            <button
              type="button"
              onClick={openShareView}
              disabled={!stream}
              className={ghostBtn}
              title="Open a separate window containing only the meeting video"
            >
              <Monitor size={15} />
              {shareViewOpen ? "Share View Open" : "Open Share View"}
            </button>

            <button
              type="button"
              onClick={changeTab}
              className={ghostBtn}
            >
              <RefreshCw size={15} />
              Change tab
            </button>

            <button
              type="button"
              onClick={toggleTabAudio}
              disabled={!hasAudio}
              title={
                hasAudio
                  ? undefined
                  : 'No tab audio shared. Use "Change tab" and tick "Also share tab audio".'
              }
              className={ghostBtn}
            >
              {audioOn ? (
                <VolumeX size={15} />
              ) : (
                <Volume2 size={15} />
              )}

              {audioOn
                ? "Stop tab audio"
                : "Start tab audio"}
            </button>
          </div>
        </div>

        {/* Transcript controls */}

        <div className="flex shrink-0 items-center justify-between gap-3 border-y border-white/10 px-4 py-2.5">

          <div className="flex items-center gap-2">

            <button
              type="button"
              onClick={toggleListening}
              className={`flex h-10 items-center gap-2 rounded-lg border px-4 text-[14px] font-medium transition ${
                listening
                  ? "border-[#3B82F6] bg-[#1D3A73] text-white"
                  : "border-white/15 bg-[#141416] text-[#E5E7EB] hover:bg-[#1C1C1F]"
              }`}
            >
              {listening
                ? tabListening
                  ? "Listening to tab"
                  : "Listening"
                : "Connect"}

              {tabListening ? (
                <Volume2 size={15} />
              ) : (
                <Mic size={15} />
              )}
            </button>

            <button
              type="button"
              onClick={clearTranscript}
              className="flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#141416] px-4 text-[14px] font-medium text-[#E5E7EB] transition hover:bg-[#1C1C1F]"
            >
              <X size={15} />
              Clear
            </button>
          </div>

          <div className="relative">
            <Globe
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
            />

            <select
              value={lang}
              onChange={(event) =>
                changeLanguage(event.target.value)
              }
              className="h-10 appearance-none rounded-lg border border-white/15 bg-[#141416] pl-10 pr-9 text-[14px] font-medium text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40"
            >
              {LANGUAGES.map((item) => (
                <option
                  key={item.value}
                  value={item.value}
                  className="bg-[#141416] text-white"
                >
                  {item.label}
                </option>
              ))}
            </select>

            <ChevronDown
              size={14}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
            />
          </div>
        </div>

        {/* Transcript chat bubbles */}

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">

          {lines.length === 0 && !interim ? (
            <div className="text-[#9CA3AF]">
              <p className="text-[15px]">
                {listening
                  ? tabListening
                    ? "Listening to the shared tab..."
                    : "Listening..."
                  : "Click Connect to start listening."}
              </p>

              {stream && !hasAudio && (
                <p className="mt-2 text-[14px] text-[#F5C26B]">
                  Tab audio is not shared, so Connect will use your microphone.
                  To capture the other person, click "Change tab",
                  pick a Chrome Tab and tick "Also share tab audio".
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">

              {lines.map((line) => (
                <div key={line.id}>
                  <div
                    className={`inline-block max-w-[92%] rounded-2xl px-4 py-3 text-[16px] leading-6 ${
                      line.isQuestion
                        ? "border border-[#3B82F6]/50 bg-[#0F1F3D] text-white"
                        : "bg-[#121A2B] text-[#E5E7EB]"
                    }`}
                  >
                    {line.text}
                  </div>

                  <p className="mt-1 text-[13px] text-[#9CA3AF]">
                    {line.speaker === "you"
                      ? "You"
                      : "Interviewer"}{" "}
                    · {line.time}

                    {line.isQuestion ? (
                      <span className="ml-1 font-medium text-[#60A5FA]">
                        · Question
                      </span>
                    ) : (
                      <span className="ml-1">
                        · No question
                      </span>
                    )}
                  </p>
                </div>
              ))}

              {interim && (
                <div className="inline-block max-w-[92%] rounded-2xl bg-[#121A2B] px-4 py-3 text-[16px] italic text-[#9CA3AF]">
                  {interim}
                </div>
              )}
            </div>
          )}

          <div ref={transcriptEndRef} />
        </div>
      </section>

      {/* RIGHT: AI answers panel */}

      <section className="flex min-h-0 flex-1 flex-col">

        <header className="flex h-[64px] shrink-0 items-center justify-between border-b border-white/10 px-5">

          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2F5BFF] to-[#6D8BFF]">
              <Sparkles size={18} />
            </span>

            <span className="text-[18px] font-semibold">
              {title}
            </span>
          </div>

          <div className="flex items-center gap-2.5">

            <div className="relative">
              <button
                type="button"
                aria-label="More options"
                onClick={() =>
                  setMenuOpen((current) => !current)
                }
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#141416] text-[#E5E7EB] transition hover:bg-[#1C1C1F]"
              >
                <MoreVertical size={17} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-11 z-10 w-48 rounded-xl border border-white/10 bg-[#141416] p-1 shadow-xl">

                  <button
                    type="button"
                    onClick={copyTranscript}
                    className="w-full rounded-lg px-3 py-2 text-left text-[14px] hover:bg-[#1C1C1F]"
                  >
                    Copy transcript
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAnswers([]);
                      setMenuOpen(false);
                    }}
                    className="w-full rounded-lg px-3 py-2 text-left text-[14px] hover:bg-[#1C1C1F]"
                  >
                    Clear answers
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={exit}
              className="flex h-9 items-center gap-2 rounded-lg bg-[#DC2626] px-4 text-[14px] font-semibold text-white transition hover:bg-[#EF4444]"
            >
              <LogOut size={15} />
              Exit
            </button>
          </div>
        </header>

        {/* Answers */}

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">

          {answers.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">

              <AudioLines
                size={26}
                className="text-[#9CA3AF]"
              />

              <p className="mt-4 text-[16px] font-semibold">
                {autoAnswer
                  ? "Listening for questions..."
                  : "Auto answer is off"}
              </p>

              <p className="mt-1.5 max-w-[340px] text-[14px] leading-6 text-[#9CA3AF]">
                {autoAnswer
                  ? "Answers will appear here as questions are detected."
                  : "Press Answer when a question is asked, or turn on Auto Answer."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">

              {answers.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-white/10 bg-[#121214] p-4"
                >
                  <p className="text-[13px] font-medium text-[#9CA3AF]">
                    {item.question}
                  </p>

                  {item.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image}
                      alt="Screenshot"
                      className="mt-3 max-h-40 rounded-lg border border-white/10"
                    />
                  )}

                  <p
                    className={`mt-3 whitespace-pre-wrap text-[15px] leading-6 ${
                      item.status === "error"
                        ? "text-[#FCA5A5]"
                        : "text-[#F3F4F6]"
                    }`}
                  >
                    {item.status === "loading"
                      ? "Thinking..."
                      : item.answer}
                  </p>
                </article>
              ))}

              <div ref={answersEndRef} />
            </div>
          )}
        </div>

        {/* Composer */}

        <div className="shrink-0 border-t border-white/10 px-5 pb-4 pt-3">

          {notice && (
            <p
              role="status"
              className="mb-2 text-[13px] text-[#93C5FD]"
            >
              {notice}
            </p>
          )}

          <button
            type="button"
            onClick={() =>
              setAutoAnswer((current) => !current)
            }
            aria-pressed={autoAnswer}
            className="mb-3 flex h-9 items-center gap-2.5 rounded-lg border border-white/10 bg-[#141416] px-4 text-[14px] font-medium text-[#D1D5DB] transition hover:bg-[#1C1C1F]"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                autoAnswer
                  ? "bg-[#22C55E]"
                  : "bg-[#6B7280]"
              }`}
            />

            Auto Answer {autoAnswer ? "On" : "Off"}
          </button>

          <div className="flex items-center gap-2.5">

            <input
              value={message}
              onChange={(event) =>
                setMessage(event.target.value)
              }
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey
                ) {
                  event.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Type a manual message..."
              className="h-11 min-w-0 flex-1 rounded-lg border border-white/10 bg-[#121214] px-4 text-[15px] text-white placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40"
            />

            <button
              type="button"
              aria-label="Capture screenshot"
              onClick={captureScreenshot}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-[#141416] text-[#E5E7EB] transition hover:bg-[#1C1C1F]"
            >
              <ScanLine size={18} />
            </button>

            <button
              type="button"
              onClick={handleSend}
              disabled={!message.trim()}
              className="h-11 rounded-lg border border-white/10 bg-[#141416] px-5 text-[15px] font-medium text-[#E5E7EB] transition hover:bg-[#1C1C1F] disabled:opacity-50"
            >
              Send
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">

            <button
              type="button"
              onClick={handleAnswerClick}
              className="flex h-11 items-center justify-center gap-2 rounded-lg bg-[#E5E7EB] text-[15px] font-semibold text-[#0A0A0B] transition hover:bg-white"
            >
              <Sparkles size={16} />
              Answer
            </button>

            <button
              type="button"
              onClick={captureScreenshot}
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#141416] text-[15px] font-semibold text-[#E5E7EB] transition hover:bg-[#1C1C1F]"
            >
              <Monitor size={16} />
              Screenshot
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}