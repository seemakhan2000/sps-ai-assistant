
"use client";

import { useEffect, useRef } from "react";

function waitForIceGathering(pc: RTCPeerConnection) {
  return new Promise<void>((resolve) => {
    if (pc.iceGatheringState === "complete") {
      resolve();
      return;
    }

    const handleChange = () => {
      if (pc.iceGatheringState === "complete") {
        pc.removeEventListener("icegatheringstatechange", handleChange);
        resolve();
      }
    };

    pc.addEventListener("icegatheringstatechange", handleChange);
    setTimeout(() => {
      pc.removeEventListener("icegatheringstatechange", handleChange);
      resolve();
    }, 8000);
  });
}

export default function ShareViewPage() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    document.title = "SPS AI Assistant - Share View";

    const channel = new BroadcastChannel("sps-share-view");
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });

    pc.ontrack = (event) => {
      const video = videoRef.current;
      if (!video) return;

      video.srcObject =
        event.streams[0] ?? new MediaStream([event.track]);

      void video.play().catch(() => {});
    };

    channel.onmessage = async (event) => {
      const message = event.data;

      if (message?.type === "offer" && message.offer) {
        try {
         
await pc.setRemoteDescription({
  type: message.offer.type,
  sdp: message.offer.sdp,
});


          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await waitForIceGathering(pc);

         
channel.postMessage({
  type: "answer",
  answer: {
    type: pc.localDescription?.type,
    sdp: pc.localDescription?.sdp,
  },
});

        } catch (error) {
          console.error("Share View connection error:", error);
          channel.postMessage({ type: "error" });
        }
      }
    };

    channel.postMessage({ type: "ready" });

    return () => {
      pc.close();
      channel.close();

      const video = videoRef.current;
      if (video) video.srcObject = null;
    };
  }, []);

  return (
    <main className="fixed inset-0 overflow-hidden bg-black">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="h-full w-full object-contain"
      />
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-black/60 px-3 py-1 text-xs text-white/70">
        SPS Meeting Share View
      </div>
    </main>
  );
}
