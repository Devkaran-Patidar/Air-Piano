import { useEffect, useRef, useState } from "react";
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

function HandGesture({ onFingerMove }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const handLandmarkerRef = useRef(null);
  const animationRef = useRef(null);
  const streamRef = useRef(null);
  const lastVideoTimeRef = useRef(-1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      try {
        // Load MediaPipe Vision
  const vision = await FilesetResolver.forVisionTasks(
  "/wasm"
);
        // Create hand detector
        const handLandmarker = await HandLandmarker.createFromOptions(
          vision,
          {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
              delegate: "GPU",
            },

            runningMode: "VIDEO",

            numHands: 1,

            minHandDetectionConfidence: 0.5,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          }
        );

        if (!mounted) return;

        handLandmarkerRef.current = handLandmarker;

        // Open webcam
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: 640,
            height: 480,
            facingMode: "user",
          },
          audio: false,
        });

        if (!mounted) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;

        videoRef.current.srcObject = stream;

        await videoRef.current.play();

        setLoading(false);

        // Start detection
        detectHands();
      } catch (err) {
        console.error(err);

        setError(
          "Could not start camera or MediaPipe. Check camera permission."
        );

        setLoading(false);
      }
    }

    initialize();

    return () => {
      mounted = false;

      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      if (handLandmarkerRef.current) {
        handLandmarkerRef.current.close();
      }
    };
  }, []);

  function detectHands() {
    if (
      !videoRef.current ||
      !handLandmarkerRef.current ||
      videoRef.current.readyState < 2
    ) {
      animationRef.current = requestAnimationFrame(detectHands);
      return;
    }

    const video = videoRef.current;

    if (video.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = video.currentTime;
      const startTimeMs = performance.now();
      
      const results = handLandmarkerRef.current.detectForVideo(
        video,
        startTimeMs
      );

      drawResults(results);

    if (results.landmarks && results.landmarks.length > 0) {
      const landmarks = results.landmarks[0];

      // MediaPipe landmark 8 = index fingertip
      const indexFinger = landmarks[8];

      const x = indexFinger.x;
      const y = indexFinger.y;

      // Send finger position to App.jsx
      if (onFingerMove) {
        onFingerMove({
          x,
          y,
          landmark: indexFinger,
        });
      }
    } else {
      if (onFingerMove) {
        onFingerMove(null);
      }
      }
    }

    animationRef.current = requestAnimationFrame(detectHands);
  }

  function drawResults(results) {
    const canvas = canvasRef.current;
    const video = videoRef.current;

    if (!canvas || !video) return;

    const ctx = canvas.getContext("2d");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!results.landmarks) return;

    for (const landmarks of results.landmarks) {
      // Draw connections
      const connections = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],

        [0, 5],
        [5, 6],
        [6, 7],
        [7, 8],

        [5, 9],
        [9, 10],
        [10, 11],
        [11, 12],

        [9, 13],
        [13, 14],
        [14, 15],
        [15, 16],

        [13, 17],
        [17, 18],
        [18, 19],
        [19, 20],

        [0, 17],
      ];

      ctx.strokeStyle = "#00ffff";
      ctx.lineWidth = 3;

      for (const [start, end] of connections) {
        const p1 = landmarks[start];
        const p2 = landmarks[end];

        ctx.beginPath();

        ctx.moveTo(
          p1.x * canvas.width,
          p1.y * canvas.height
        );

        ctx.lineTo(
          p2.x * canvas.width,
          p2.y * canvas.height
        );

        ctx.stroke();
      }

      // Draw landmarks
      for (let i = 0; i < landmarks.length; i++) {
        const point = landmarks[i];

        ctx.beginPath();

        ctx.arc(
          point.x * canvas.width,
          point.y * canvas.height,
          i === 8 ? 10 : 5,
          0,
          Math.PI * 2
        );

        ctx.fillStyle = i === 8 ? "#ff00ff" : "#00ffff";

        ctx.fill();
      }
    }
  }

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        maxWidth: "640px",
        flex: "1 1 auto",
        minHeight: 0,
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "17px",
      }}
    >
      {loading && (
        <div style={{ color: "white", marginBottom: "10px" }}>
          Starting camera and hand tracking...
        </div>
      )}

      {error && (
        <div
          style={{
            color: "red",
            marginBottom: "10px",
          }}
        >
          {error}
        </div>
      )}

      <video
        ref={videoRef}
        width="640"
        height="480"
        autoPlay
        playsInline
        muted
        style={{
          width: "100%",
          maxHeight: "100%",
          objectFit: "contain",
          display: "block",
          transform: "scaleX(-1)",
          borderRadius: "16px",
          border: "2px solid rgba(0, 255, 255, 0.3)",
          boxShadow: "0 0 20px rgba(0, 255, 255, 0.1)",
        }}
      />

      <canvas
        ref={canvasRef}
        width="640"
        height="480"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          transform: "scaleX(-1)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}

export default HandGesture;