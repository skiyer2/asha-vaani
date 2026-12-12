# ASHA Vaani – speak the visit, the record writes itself

**Voice-first visit recorder for India's ~10 lakh ASHA (Accredited Social Health Activist) workers.**
After a home visit, the ASHA just *speaks* in Kannada, Hindi or English (or a mix):

> "ಲಕ್ಷ್ಮಿ ಮನೆಗೆ ಹೋಗಿದ್ದೆ, 7 ತಿಂಗಳು ಪ್ರೆಗ್ನೆಂಟ್, ಬಿಪಿ 150 ಬೈ 100, ಕಾಲು ಬಾವು ಇದೆ, ಐರನ್ ಟ್ಯಾಬ್ಲೆಟ್ ಕೊಟ್ಟೆ, ಮುಂದಿನ ಚೆಕಪ್ 20ನೇ ತಾರೀಖು"

ASHA Vaani confirms who she visited, fills the register, asks by voice for anything missing, reads the record back,
takes spoken corrections, saves it offline-first, and, if a **danger sign** is found (here: high BP with swelling in pregnancy),
tells her to send the woman to the Primary Health Centre today and alerts the **ANM (Auxiliary Nurse Midwife)** dashboard.

It never diagnoses or prescribes. It only **records, reminds and escalates**.

Built for the *India Runs on Voice* hackathon (Scaler × Wispr Flow), Healthcare track.

| ASHA home | Visit + danger alert | ANM dashboard |
|---|---|---|
| ![home](docs/home.png) | ![visit](docs/visit-danger.png) | ![anm](docs/anm-dashboard.png) |

---

## Run it (one command, no keys needed)

```bash
docker compose up --build
```

Open **http://localhost:3000** in **Chrome or Edge** and allow the microphone.

* No `.env` file and no API keys are required. The app starts, shows its main screen, and voice works using the browser's built-in speech engine.
* Optional keys (Sarvam AI for better Indian-language speech, any OpenAI-compatible LLM for extraction) are listed in [`.env.example`](.env.example). Features that need a key reply **"key not set"** and the app falls back automatically.
* Without Docker: `node server.js` (Node 18+). There are **no npm dependencies**.
* Tests: `npm test` (Kannada / Hindi / English parsing, danger rules, name matching).

> Microphone access needs `localhost` or HTTPS. Firefox has no built-in speech recognition, so it falls back to typing/tapping (or set `SARVAM_API_KEY`).

## Try the demo (2 minutes)

1. **Home** → tap **🔊 Start my day** — it reads out today's due visits. You can also tap the mic and ask *"ಇಂದು ಯಾರ ಭೇಟಿ ಬಾಕಿ?"* / *"आज किसकी विज़िट बाकी है?"*
2. Tap the big **mic** and say the Lakshmi sentence above (Kannada) — or open **⌨️ Type instead** and tap a sample.
3. Two "Lakshmi"s exist (Hosahalli and Kodihalli, spelled the same in Kannada) → it asks *which village?* → say **"ಹೊಸಹಳ್ಳಿ"**.
4. It asks for **weight** (say "58 ಕೆಜಿ") and **haemoglobin** (say "ಮಾಡಿಲ್ಲ" = not measured → marked *not recorded*).
5. Read-back → correct one field by voice: **"ಇಲ್ಲ, ಬಿಪಿ 140 ಬೈ 90"** → only BP changes → say **"ಹೌದು, ಸೇವ್"**.
6. 🔴 Danger alert is spoken and shown → open the **ANM** tab to see it with the original spoken transcript.
7. Switch language to **हिंदी** and record a normal visit:
   *"सुनीता के घर गई, चार महीने की प्रेगनेंट है, बीपी 110 बाय 70, वजन 52 किलो, एचबी 11, आयरन की गोली दी, अगला चेकअप 15 तारीख"* → no questions needed → "सेव कर दो".
8. Tick **📴 Simulate no network**, record a visit → it saves with a "Will sync" badge; untick → it syncs.
9. **Report** tab: monthly counts (check-ups, high-risk cases, Td doses, iron given) generated from spoken records.

## The voice flow

| Step | ASHA says | ASHA Vaani does |
|---|---|---|
| 1 | Taps mic, describes the visit naturally | Live transcript; fills register fields as they are heard (green) |
| 2 | — | Fuzzy-matches the name against her household list → *"Lakshmi, wife of Ramesh, Hosahalli. Correct?"* |
| 3 | "haudu / haan / yes" | Two close matches → *"Lakshmi of Hosahalli or Laxmi of Kodihalli?"*; no match → *"Is this a new person?"* and registers her by voice |
| 4 | Answers follow-up questions | Asks only for missing required fields, **one at a time, max 3** (pregnancy: BP, weight, Hb, next visit; newborn: weight, next visit; child: vaccines, next visit) |
| 5 | "save" or "No, BP 140 by 90" | Reads the full record back in her language; a correction changes only that field, then reads back again |
| 6 | — | Fixed danger rules → calm spoken alert + red card + ANM dashboard |
| 7 | — | *"Saved. 3 visits left today."* Monthly report updates automatically |

**Nothing is saved without her spoken or tapped confirmation.**

## When things go wrong

| Problem | What the app does |
|---|---|
| Background noise (traffic, cattle, TV, children) | Mic noise suppression + echo cancellation; the Sarvam path measures the room's noise for 0.4 s and only treats louder sound as speech. Low-confidence or too-short results → *"Sorry, I couldn't hear clearly. Please say it again, closer to the phone."* |
| Two failures in a row | Large tap buttons for that exact question (Yes/No, BP keypad, date picker, vaccine checkboxes, person list) |
| Silence | After 5 s: *"I'm listening, please speak."* After 15 s: stops, keeps the draft, tap the mic to resume |
| Accents / spellings of names | Fuzzy matching across Latin, Kannada and Devanagari spellings and aliases; village or husband's name in the sentence boosts the right person; always confirmed |
| Off-script speech | Every Hindi number word 1–99 (बावन, अट्ठावन…), fused Kannada numbers (ಐವತ್ತೆಂಟು, ನೂರೈವತ್ತು), halves (ಎರಡೂವರೆ, ढाई, सवा, पौने), ordinals (ಏಳನೇ ತಿಂಗಳು, सातवां महीना), dotted abbreviations (ಬಿ.ಪಿ., के.जी.), relative dates (ನಾಡಿದ್ದು, परसों, "two weeks later"), many ways to say yes/no, and villages spelled differently |
| Mixed languages | One sentence can mix Kannada, Hindi and English. Number words in all three are understood: *nooru aivattu*, *डेढ़ सौ*, *one-fifty over hundred*, *ಒಂಬತ್ತು ಪಾಯಿಂಟ್ ಐದು*, *साढ़े नौ*; Kannada/Devanagari digits too. Transcript is kept exactly as spoken; values are stored in English |
| Misheard / impossible values | Range checks (BP 70–220 / 40–140, Hb 3–18, weight 30–120 kg mother / 0.5–6 kg newborn, pregnancy month 1–9). *"I heard BP 510. Please say it again."* — never guessed silently |
| Negation | "ಊತ ಇಲ್ಲ", "सूजन नहीं", "no bleeding" are recorded as *absent*, not as symptoms |
| Dates | "20th" = the next 20th; "ನಾಳೆ", "अगले हफ्ते", "15 days" understood; full date always read back |
| No network | Saved on the phone with a "Will sync" badge; synced (and ANM alerted) automatically when the network returns. App shell works offline (service worker) |
| Speech service fails / key missing | Falls back from Sarvam to the browser recogniser, then to typing/tapping. Missing Kannada voice on a device → replies shown as text |

## Danger rules (fixed, auditable – not AI)

[`public/js/rules.js`](public/js/rules.js)

* **Pregnancy:** BP ≥ 140/90 (with or without swelling) · Hb < 7 · bleeding · fits · severe headache · blurred vision · high fever · reduced baby movement · fast breathing · severe abdominal pain
* **Newborn:** not feeding · fast breathing · body cold · high fever · yellow skin · fits · weight < 2 kg
* **Child:** fits · fast breathing · high fever · not feeding

Rules run on the phone (instant alert, even offline) **and again on the server** before the ANM sees it.

## Architecture

```
Browser (mobile-first PWA)                          Node.js server (zero dependencies)
├─ speech.js  listen / speak                         ├─ static app + service worker
│    Sarvam STT/TTS via server ──────────────────▶   ├─ /api/stt, /api/tts  → Sarvam AI   (optional, "key not set")
│    or browser SpeechRecognition / speechSynthesis  ├─ /api/extract        → any OpenAI-compatible LLM (optional)
├─ parser.js  Kannada/Hindi/English → fields         ├─ /api/visits  sync + server-side danger re-check
├─ rules.js   fixed danger rules                     ├─ /api/visits/:id/ack  ANM marks alert seen
├─ store.js   offline-first save + sync queue  ───▶  ├─ /api/report  monthly counts
└─ app.js     conversation state machine             └─ data/db.json (Docker volume)
```

* **Rule parser first, LLM optional.** The built-in parser works offline and with no keys. If an LLM key is set, it only fills fields the parser missed; it never overrides heard values and never decides danger.
* **Same code on phone and server**: `parser.js`, `rules.js`, `seed.js` are shared modules, and the parser is unit-tested in Node.

### Dependencies and what happens if they get costly or stop working

| Dependency | Used for | If unavailable / costly |
|---|---|---|
| Browser speech (Chrome/Edge Web Speech API) | Default speech-to-text and voices, free | Typing + tap buttons; or Sarvam |
| Sarvam AI (optional) | Better Indic speech-to-text (`saarika`) and natural Kannada/Hindi voices (`bulbul`) | Automatic fallback to browser speech; models configurable via env; can be swapped for Bhashini (Government of India) |
| OpenAI-compatible LLM (optional) | Extra extraction help for messy transcripts | Built-in rule parser (the default) |
| Hosting | Node server + JSON file | Any VM/container; no database needed for the prototype |

## Project structure

```
server.js              HTTP server, sync API, optional AI proxies
public/index.html      app shell
public/css/style.css   high-contrast, large-text, mobile-first UI
public/js/parser.js    speech understanding (numbers, BP, Hb, weight, month, dates, symptoms, medicines, Td, vaccines, names, yes/no)
public/js/rules.js     danger-sign rules
public/js/lang.js      everything the app says, in Kannada, Hindi, English
public/js/speech.js    listening (Sarvam / browser), speaking, WAV encoding, noise floor
public/js/store.js     offline-first storage and sync queue
public/js/app.js       the voice conversation, ANM dashboard, report
public/js/seed.js      demo ASHA and 10 households (due dates relative to today)
test/parser.test.js    unit tests (node --test)
```

## Environment variables

See [`.env.example`](.env.example). All are optional.

| Variable | Default | Purpose |
|---|---|---|
| `SARVAM_API_KEY` | – | Enables Sarvam speech-to-text and voices |
| `SARVAM_STT_MODEL` / `SARVAM_TTS_MODEL` / `SARVAM_TTS_SPEAKER` | `saarika:v2.5` / `bulbul:v2` / `anushka` | Sarvam model choices |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | – / OpenAI / `gpt-4o-mini` | Optional extraction helper |
| `PORT` | `3000` | Server port |

Safety note: this is a prototype for demonstration. Danger rules follow common maternal and newborn danger signs but must be validated with health authorities before field use.
