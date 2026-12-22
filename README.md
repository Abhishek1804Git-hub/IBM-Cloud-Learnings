# Text to Speech & Speech to Text (No API Key Required)

A simple, beginner-friendly web cohort tutorial showing how to convert **Text to Speech (TTS)** and **Speech to Text (STT)** locally—**without any API key, cloud account, or billing setup**.

> **Note:** IBM Watson Cloud REST APIs always require an API key. This guide covers free, zero-key alternatives that run right on your computer in **Bash** or directly inside the **browser**.

---

## Option 1: In the Terminal (Bash — Offline, No API Key)

### A. Text to Speech (Text → Audio File)

**macOS (built-in `say` command):**

```bash
say "Hello from our web cohort project."
say -o output.aiff "Hello from our web cohort project."
```

**Linux (free `espeak-ng` package):**

```bash
sudo apt install -y espeak-ng
espeak-ng "Hello from our web cohort project."
espeak-ng -w output.wav "Hello from our web cohort project."
```

**What each part does:**

| Command Part | Plain-English Meaning |
| :--- | :--- |
| `say` / `espeak-ng` | Converts text straight into spoken audio on your computer. |
| `-o output.aiff` | Saves the spoken audio to a file on macOS instead of playing it live. |
| `-w output.wav` | Saves the spoken audio to a `.wav` file on Linux. |

---

### B. Speech to Text (Audio File → Text)

Using open-source **OpenAI Whisper** locally (runs offline, no API key):

```bash
pip install openai-whisper
whisper output.wav --model base --output_format txt
```

**What each part does:**

| Command Part | Plain-English Meaning |
| :--- | :--- |
| `pip install openai-whisper` | Installs the free local speech-to-text tool. |
| `whisper output.wav` | Reads your audio file and transcribes it to text. |
| `--model base` | Picks the fast, lightweight English/multilingual model. |
| `--output_format txt` | Writes the plain transcript to `output.txt`. |

*(If you convert audio formats first, `ffmpeg -i input.mp3 -ar 16000 output.wav` prepares clean 16 kHz WAV audio.)*

---

## Option 2: In the Browser (JavaScript Web Speech API — No API Key)

Every modern Chromium browser (Chrome, Edge) includes free built-in speech APIs.

### Text to Speech

```javascript
const message = new SpeechSynthesisUtterance("Hello from our web cohort project.");
message.lang = "en-US";
window.speechSynthesis.speak(message);
```

### Speech to Text (Microphone)

```javascript
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

const recognition = new SpeechRecognition();
recognition.lang = "en-US";
recognition.onresult = (event) => {
  console.log("Transcript:", event.results[0][0].transcript);
};
recognition.start();
```

---

## Summary

| Method | Needs API Key? | Runs Where? |
| :--- | :--- | :--- |
| `say` / `espeak-ng` | No | Local Terminal (TTS) |
| `whisper` | No | Local Terminal (STT) |
| Web Speech API | No | Browser (TTS & STT) |
| IBM Watson Cloud API | Yes (`API_KEY` + `URL`) | Cloud |
