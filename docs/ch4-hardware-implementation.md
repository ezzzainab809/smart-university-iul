# 4.x Hardware Implementation — The Voice Kiosk

This section describes the implementation of the physical voice kiosk, the second
interface of the system. The kiosk is a standalone device, built around an
ESP32-S3 microcontroller, that lets a user walk up, optionally tap an RFID card
to identify themselves, and hold a button to ask a question by voice. The device
records the spoken question, sends it to the same backend used by the web
application, and plays back the spoken answer through a speaker, while an animated
robot face on a colour display gives the device personality and visual feedback.
Crucially, the kiosk contains no intelligence of its own — it is a thin client
that relies entirely on the existing backend, so the Hybrid Context Fusion
pipeline and the Permission Firewall apply identically whether a question is typed
in the browser or spoken at the kiosk.

The firmware is written in C++ on the Arduino framework and built with
PlatformIO. The following subsections describe the hardware components, the pin
assignments, the overall hardware architecture, the firmware structure, and the
key implementation details of each subsystem.

---

## 4.x.1 Hardware Components

The kiosk is assembled from the following components.

| # | Component | Model | Interface | Purpose |
|---|---|---|---|---|
| 1 | Microcontroller | ESP32-S3-DevKitC-1 (N16R8) | — | Main processor: 16 MB flash, 8 MB Octal PSRAM, Wi-Fi |
| 2 | RFID reader | RC522 (MFRC522) | SPI | Reads the student card UID for authentication |
| 3 | Microphone | INMP441 MEMS | I2S | Captures the spoken question (16 kHz mono) |
| 4 | Audio amplifier | MAX98357A | I2S | Decodes the answer to analogue and drives the speaker |
| 5 | Speaker | 8 Ω, 5 W | — | Plays the spoken answer |
| 6 | Display | 3.5" ILI9488, 480×320 | SPI | Shows the animated robot face and status text |
| 7 | Status LED | Onboard WS2812 RGB | 1-wire | Indicates the device state by colour |
| 8 | Push-to-talk button | Momentary | GPIO | Held down while speaking |
| 9 | Power supply | 5 V ≥ 2 A + bulk capacitor | — | Powers the board; the capacitor absorbs current spikes |

**[Insert photo: assembled kiosk — front view, showing the display and speaker]**

**[Insert photo: internal wiring of the components on the breadboard / perfboard]**

---

## 4.x.2 Pin Assignments

The ESP32-S3 connects to every peripheral through its GPIO pins. The assignments
below are taken from the firmware's central configuration file (`config.h`), which
is the single source of truth for the wiring. The N16R8 board reserves GPIO 33–37
for its Octal PSRAM, so those pins are deliberately avoided.

| Subsystem | Signal | GPIO |
|---|---|---|
| **RFID (RC522)** | SCK | 12 |
| | MOSI | 11 |
| | MISO | 13 |
| | SS / CS | 10 |
| | RST | 14 |
| **Display (ILI9488)** | SCK | 4 |
| | MOSI | 9 |
| | CS | 5 |
| | DC | 6 |
| | RST | 7 |
| | Backlight | 16 |
| **Microphone (INMP441)** | BCLK (bit clock) | 8 |
| | WS (word select) | 15 |
| | SD (data in) | 18 |
| **Speaker amp (MAX98357A)** | BCLK | 21 |
| | LRC (word select) | 47 |
| | DIN (data out) | 48 |
| **Status LED (WS2812)** | Data | 41 |
| **Push-to-talk button** | Signal | 42 (active-low, internal pull-up) |

---

## 4.x.3 Hardware Architecture

Figure 4.x shows the hardware architecture of the kiosk. The ESP32-S3 sits at the
centre and communicates with five peripherals; it is the only component that talks
to the backend, over Wi-Fi.

**[Insert Figure: hardware block diagram — e.g., hw-block.png]**

Three design decisions shape the architecture:

- **Two separate SPI buses.** The RFID reader and the display each receive their
  own SPI pins rather than sharing one bus. This avoids chip-select contention
  between the two devices, which simplified the firmware and removed a class of
  intermittent faults.
- **Two independent I2S peripherals.** The microphone uses the ESP32-S3's first
  I2S port and the speaker amplifier uses the second. They operate half-duplex —
  the kiosk records first, then plays back — but keeping them on separate
  peripherals keeps the capture and playback paths fully independent.
- **PSRAM for large buffers.** The 8 MB external PSRAM holds the two large audio
  buffers — the ~224 KB raw recording buffer and the variable-size MP3 response
  buffer — which would not fit in the ESP32-S3's internal RAM.

A dedicated **5 V supply with a bulk capacitor** powers the board. The capacitor
absorbs the brief current spikes caused by the Wi-Fi radio and the audio
amplifier, which would otherwise cause the supply voltage to dip and reset the
microcontroller.

---

## 4.x.4 Firmware Structure

The firmware is organised into independent modules, each responsible for one
subsystem, coordinated by a central state machine in `main.cpp`. This separation
mirrors the service-oriented design of the backend and made the firmware easier to
develop and debug module by module.

| Module | File(s) | Responsibility |
|---|---|---|
| Configuration | `config.h` | All pin assignments, timeouts, and audio constants |
| State machine | `main.cpp` | Coordinates all modules and drives the interaction flow |
| Wi-Fi | `wifi_manager.*` | Connects to Wi-Fi and reconnects automatically if dropped |
| Backend client | `api_client.*` | Sends RFID auth and voice requests; receives the audio answer |
| Session | `session_manager.*` | Holds the JWT token, role, and enforces session timeouts |
| RFID | `rfid_reader.*` | Reads and debounces the card UID |
| Audio input | `audio_input.*` | Captures microphone audio and builds the WAV file |
| Audio output | `audio_output.*` | Decodes the MP3 answer and plays it through the amplifier |
| Display | `display.*` | Low-level driver for the ILI9488 screen |
| Robot face | `robot_face.*` | Draws and animates the robot face |
| Status LED | `status_led.*` | Drives the RGB LED colour patterns |

The third-party libraries used (declared in `platformio.ini`) are **MFRC522** for
the RFID reader, **ArduinoJson** for parsing the backend's JSON responses,
**Adafruit NeoPixel** for the status LED, **ESP8266Audio** for MP3 decoding, and
**TFT_eSPI** for the display.

---

## 4.x.5 Operation and State Machine

The behaviour of the kiosk is governed by a state machine. Figure 4.x shows the
states and the transitions between them.

**[Insert Figure: state diagram — e.g., hw-state.png]**

The states are:

- **Idle (unauthenticated):** the default state. The robot face plays its idle
  animation and the screen invites the user to tap a card or hold the button.
- **Authenticating:** entered when a card is tapped; the kiosk contacts the
  backend to verify the card.
- **Idle (authenticated):** after a successful tap, the user is greeted by name
  and the LED turns solid green.
- **Recording:** entered while the push-to-talk button is held; the microphone
  captures audio and the face shows a "listening" expression.
- **Sending:** entered when the button is released; the recorded audio is uploaded
  to the backend and the face shows a "thinking" expression.
- **Playing:** entered when the answer arrives; the spoken answer plays and the
  face shows a "speaking" expression.
- **Error:** shown briefly if any step fails (for example, no Wi-Fi), after which
  the kiosk returns to idle.

Figure 4.x shows the full sequence of a voice interaction, from tapping the card
to hearing the answer.

**[Insert Figure: sequence diagram — e.g., hw-seq.png]**

---

## 4.x.6 Key Implementation Details

### Boot sequence
On power-up the firmware brings the system up in a deliberate order to protect the
power supply. It first checks the PSRAM, then connects to Wi-Fi **with the display
still switched off and the CPU temporarily throttled to 80 MHz**, so that almost
nothing else is drawing current during the Wi-Fi radio's power-on surge. Only once
the radio is up and stable does it raise the CPU back to 240 MHz, switch on the
display, show a splash screen, and initialise the remaining peripherals. This
ordering, together with the bulk capacitor, eliminated the brown-out resets that
otherwise occurred at boot.

### RFID authentication
When a card is presented, the RFID module reads its UID and debounces it (ignoring
repeat reads of the same card within two seconds). The UID is sent to the
backend's `/api/auth/rfid` endpoint. On success the backend returns a JWT token
and the user's role, which are stored in the session manager; for students, the
kiosk then fetches the student's name from the profile endpoint and greets them by
name. Tapping the same card again logs the user out, and tapping a different card
switches user. The kiosk only supports single-role accounts; multi-role users are
directed to the web portal.

### Voice capture
The microphone is read over I2S using the standard Philips I2S format. The raw
32-bit samples from the INMP441 are converted to 16-bit PCM with a digital gain
adjustment and a first-order DC-blocking filter to remove low-frequency rumble.
The audio is captured at 16 kHz mono into a buffer in PSRAM, sized for up to seven
seconds of recording. Recording stops when the button is released or the seven-
second limit is reached; very short recordings (accidental taps) are discarded. On
each cycle the firmware drains the entire I2S DMA buffer rather than a single
chunk, which prevents the buffer from overflowing while the slower display redraw
is running — an important fix that stopped recordings from being truncated. When
the recording finishes, a standard 44-byte WAV header is prepended to the PCM data
to form a complete WAV file.

### Communication with the backend
The backend client uploads the WAV file as a `multipart/form-data` request,
together with the conversation session ID. Authenticated requests carry the JWT
token in the Authorization header and go to `/api/voice/chat`; unauthenticated
requests go to `/api/voice/chat/public`. The request body is assembled at its
exact size in PSRAM. The backend performs speech-to-text, runs the question
through the AI assistant, and synthesises the answer to speech, returning the
spoken answer as MP3 audio together with the transcription and session ID in the
response headers. If an authenticated request returns "unauthorized" (the token
has expired), the kiosk clears the session and automatically retries once as a
public request, so the interaction still completes.

### Voice playback
The MP3 answer is decoded on the device and streamed to the MAX98357A amplifier
over the second I2S port, which converts it to analogue and drives the speaker
directly. The output buffer is enlarged so that playback does not stutter while
the display is being redrawn between decode cycles. The audio buffer is freed
automatically when playback finishes.

### Robot face
The robot face is the kiosk's main visual element. It is rendered into a
framebuffer held in PSRAM and supports several expressions — idle, listening,
thinking, speaking, happy, and error — each tied to a state of the machine. The
face animates continuously (blinking, eye movement, and mouth animation while
speaking). Because redrawing the screen over SPI is relatively slow, the redraw is
throttled to roughly seven frames per second so that it cannot starve the audio
capture or playback running on the same processor.

### Status LED
The onboard RGB LED gives an at-a-glance indication of the device state: off when
idle and unauthenticated, solid green when authenticated, slow blue blink while
connecting to Wi-Fi, fast blue blink while recording or processing, a cyan double-
blink while playing the answer, a green flash on successful authentication, and red
on error.

### Session management and resilience
The session manager enforces two timeouts: a hard token lifetime of fifteen
minutes and a soft inactivity timeout of five minutes, after which the user is
logged out automatically. For resilience, the firmware keeps the hardware watchdog
enabled, reconnects to Wi-Fi automatically if the connection drops, and frees the
audio buffers after every interaction to keep memory healthy.

---

## 4.x.7 Summary

The hardware implementation delivers a fully functional standalone voice kiosk
that mirrors the web assistant's capabilities in a physical form. By keeping all
intelligence on the backend and treating the device as a thin voice client, the
same Hybrid Context Fusion pipeline, personalisation, and Permission Firewall
apply to both interfaces, and a user receives the same accurate, personalised, and
secure answer whether they type it in the browser or speak it at the kiosk.
