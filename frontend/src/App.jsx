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

function App() {
  const [activeNote, setActiveNote] = useState(null);

  // Remember the last note played by the finger
  const lastFingerNote = useRef(null);

  // Reuse one AudioContext
  const audioContextRef = useRef(null);

  function playNote(note, frequency) {
    setActiveNote(note);

    // Create AudioContext only once
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext();
    }

    const audioContext = audioContextRef.current;

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = frequency;

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    gain.gain.setValueAtTime(0.3, audioContext.currentTime);

    oscillator.start();

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + 0.5
    );

    oscillator.stop(audioContext.currentTime + 0.5);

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
        <h1 className="title"> 🎶 PianoWave ... </h1>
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