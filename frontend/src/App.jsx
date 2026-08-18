import { useRef, useState } from "react";
import "./App.css";
import HandGesture from "./HandGesture.jsx";

const notes = [
  { note: "C4", key: "A", frequency: 261.63, type: "white" },
  { note: "C#4", key: "W", frequency: 277.18, type: "black" },
  { note: "D4", key: "S", frequency: 293.66, type: "white" },
  { note: "D#4", key: "E", frequency: 311.13, type: "black" },
  { note: "E4", key: "D", frequency: 329.63, type: "white" },
  { note: "F4", key: "F", frequency: 349.23, type: "white" },
  { note: "F#4", key: "T", frequency: 369.99, type: "black" },
  { note: "G4", key: "G", frequency: 392.00, type: "white" },
  { note: "G#4", key: "Y", frequency: 415.30, type: "black" },
  { note: "A4", key: "H", frequency: 440.00, type: "white" },
  { note: "A#4", key: "U", frequency: 466.16, type: "black" },
  { note: "B4", key: "J", frequency: 493.88, type: "white" },
  { note: "C5", key: "K", frequency: 523.25, type: "white" }
];

// Builds a short algorithmic impulse response so the piano has a touch of
// room reverb without needing an audio file.
function buildImpulseResponse(ctx, seconds = 1.6, decay = 3.2) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return impulse;
}

function App() {
  const [activeNote, setActiveNote] = useState(null);

  // Remember the last note played by the finger
  const lastFingerNote = useRef(null);

  // Reuse one AudioContext + its signal chain (master gain -> dry/reverb -> compressor)
  const audioContextRef = useRef(null);
  const masterRef = useRef(null);

  function ensureAudioChain() {
    if (!audioContextRef.current) {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = 0.9;

      const convolver = ctx.createConvolver();
      convolver.buffer = buildImpulseResponse(ctx);
      const wet = ctx.createGain();
      wet.gain.value = 0.18;
      const dry = ctx.createGain();
      dry.gain.value = 1;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 20;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;

      master.connect(dry);
      master.connect(convolver);
      convolver.connect(wet);
      dry.connect(comp);
      wet.connect(comp);
      comp.connect(ctx.destination);

      audioContextRef.current = ctx;
      masterRef.current = master;
    }
    if (audioContextRef.current.state === "suspended") {
      audioContextRef.current.resume();
    }
    return audioContextRef.current;
  }

  function playNote(note, frequency) {
    setActiveNote(note);

    const audioContext = ensureAudioChain();
    const master = masterRef.current;
    const now = audioContext.currentTime;

    // Warm piano-ish voice: sine fundamental + soft triangle octave-up
    // + a slightly detuned sine for width, shaped by a fast-attack /
    // exponential-decay envelope with a lowpass that closes as it dies.
    const voiceGain = audioContext.createGain();
    voiceGain.gain.setValueAtTime(0, now);

    const filter = audioContext.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(frequency * 6, now);
    filter.Q.value = 0.6;

    voiceGain.connect(filter);
    filter.connect(master);

    const osc1 = audioContext.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(frequency, now);

    const osc2 = audioContext.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(frequency * 2, now);
    const g2 = audioContext.createGain();
    g2.gain.value = 0.18;

    const osc3 = audioContext.createOscillator();
    osc3.type = "sine";
    osc3.frequency.setValueAtTime(frequency, now);
    osc3.detune.setValueAtTime(6, now);
    const g3 = audioContext.createGain();
    g3.gain.value = 0.35;

    osc1.connect(voiceGain);
    osc2.connect(g2);
    g2.connect(voiceGain);
    osc3.connect(g3);
    g3.connect(voiceGain);

    // ADSR
    const peak = 0.55;
    const attack = 0.008;
    const decay = 0.35;
    const sustain = 0.001; // one-shot note, so we let it decay all the way out
    const releaseTime = 0.6;

    voiceGain.gain.linearRampToValueAtTime(peak, now + attack);
    voiceGain.gain.exponentialRampToValueAtTime(
      Math.max(sustain, 0.0001),
      now + attack + decay + releaseTime
    );

    filter.frequency.exponentialRampToValueAtTime(
      Math.max(frequency * 1.8, 200),
      now + attack + decay + 0.5
    );

    const stopAt = now + attack + decay + releaseTime + 0.05;
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);

    setTimeout(() => {
      setActiveNote(null);
    }, 150);
  }

  function handleFingerMove(position) {
    if (!position) {
      lastFingerNote.current = null;
      return;
    }

    const x = position.x;

    /*
      MediaPipe gives x between 0 and 1.

      Example:

      0.00 ─────────────────────────── 1.00
       C       D       E       F       G       A       B
    */

    const index = Math.min(
      notes.length - 1,
      Math.floor(x * notes.length)
    );

    const currentNote = notes[index];

    // Only play when finger enters a different key
    if (lastFingerNote.current !== currentNote.note) {
      lastFingerNote.current = currentNote.note;

      playNote(
        currentNote.note,
        currentNote.frequency
      );

      console.log(
        "Finger over:",
        currentNote.note,
        "x:",
        x
      );
    }
  }

  return (
    <div className="app">
      <div className="glass-container">
        <h1 className="title">Resonance — PianoWave</h1>
        <p>Play with your hand Gesture or mouse hover over the piano keys: A W S E D F T G Y H U J K </p>
        <div className="content-row">
          <div className="camera-section">
            <HandGesture onFingerMove={handleFingerMove} />
          </div>

          <div className="piano-section">
            <div className="status-display">
              <div className="current-note">
                {activeNote ? (
                  <>
                    <span className="playing-label">Playing: </span>
                    <span className="note-value">{activeNote}</span>
                  </>
                ) : (
                  "Move your index finger over the piano"
                )}
              </div>
            </div>

            <div className="piano-container">
              <div className="piano">
                {notes.map((item) => (
                  <button
                    key={item.note}
                    className={`piano-key ${item.type} ${
                      activeNote === item.note ? "active" : ""
                    }`}
                    onMouseEnter={() => playNote(item.note, item.frequency)}
                    onClick={() => playNote(item.note, item.frequency)}
                  >
                    <div className="key-labels">
                      <span className="note-name">{item.note.replace(/\d/, '')}</span>
                      <small className="keyboard-key">{item.key}</small>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;