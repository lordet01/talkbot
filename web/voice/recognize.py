"""Internal only. Each request contains a single 16-kHz mono PCM utterance."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import numpy as np
from faster_whisper import WhisperModel

model = WhisperModel("/model", device="cpu", compute_type="int8",
                     cpu_threads=4, num_workers=1, local_files_only=True)

class Recognizer(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, data):
        payload = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        self.reply({"ready": True})

    def do_POST(self):
        length = int(self.headers.get('Content-Length', '0'))
        if not 6400 <= length <= 384000 or length % 2:
            return self.send_error(400)
        audio = np.frombuffer(self.rfile.read(length), dtype='<i2').astype(np.float32) / 32768
        if np.max(np.abs(audio)) < 0.014:
            return self.reply({"text": ""})
        vocabulary = None
        if self.headers.get("X-Lesson") == "picnic":
            vocabulary = "strawberries, apple, under the tree, flowers, picnic, 딸기, 사과"
        segments, meta = model.transcribe(audio, beam_size=2, temperature=0, hotwords=vocabulary,
            condition_on_previous_text=False, max_new_tokens=72, vad_filter=True,
            vad_parameters={"min_silence_duration_ms":400, "speech_pad_ms":180})
        words = " ".join(s.text.strip() for s in segments
                         if s.no_speech_prob < 0.68 and s.avg_logprob > -1.4)
        if meta.language not in ("ko","en","ja","zh") and meta.language_probability > 0.70:
            words = ""
        self.reply({"text": words.strip()[:200]})

HTTPServer(("0.0.0.0", 8081), Recognizer).serve_forever()
