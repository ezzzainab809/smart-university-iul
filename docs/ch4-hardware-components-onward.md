# Hardware Implementation (continued)

> Continue numbering after your System Architecture section. The headings use "X.Y"
> placeholders — replace with your chapter numbers (e.g. 7.3, 7.4, 7.5). Figure
> numbers below assume your System Architecture diagram is **Figure 7.1**; renumber
> the figures to follow it (the photos are 7.2–7.10, the diagrams 7.11–7.14).
> Table captions go ABOVE each table; figure captions go BELOW each figure.

## X.3 Hardware Components

A series of components were selected and integrated to build the voice kiosk. The
complete bill of materials is summarised in **Table 7.1**, and the individual
components are shown in the photographs in **Figures 7.2 to 7.10**; each component
is then described in detail.

**Table 7.1 — Bill of materials for the voice kiosk.**

| # | Component | Model | Interface | Purpose |
|---|---|---|---|---|
| 1 | Microcontroller | ESP32-S3-DevKitC-1 (N16R8) | — | Main processor: 16 MB flash, 8 MB Octal PSRAM, Wi-Fi |
| 2 | RFID reader | RC522 (MFRC522) | SPI | Reads the student card UID for authentication |
| 3 | Microphone | INMP441 MEMS | I2S | Captures the spoken question (16 kHz mono) |
| 4 | Audio amplifier | MAX98357A | I2S | Decodes the answer to analogue and drives the speaker |
| 5 | Speaker | 8 Ω, 5 W | — | Plays the spoken answer |
| 6 | Display | 3.5" ILI9488, 480×320 | SPI | Shows the animated robot face and status text |
| 7 | Status LED | On-board WS2812 RGB | 1-wire | Indicates the device state by colour |
| 8 | Push-to-talk button | Momentary | GPIO | Held down while speaking |
| 9 | Power supply | 5 V ≥ 2 A + bulk capacitor | — | Powers the board; capacitor absorbs current spikes |

Each component plays a specific role in the functionality and performance of the
device, as described below.

### 1. ESP32-S3 Microcontroller

The ESP32-S3-DevKitC-1 (N16R8) is the brain of the kiosk. It is a dual-core
microcontroller with built-in Wi-Fi, 16 MB of flash memory, and 8 MB of external
PSRAM. The PSRAM is essential for this project, as it holds the large audio
buffers (the recorded question and the spoken answer) that would not fit in the
chip's internal memory. All peripherals connect to the ESP32-S3, and it is the
only component that communicates with the backend over Wi-Fi. The board is shown
in **Figure 7.2**.

**[Insert photo here]**
*Figure 7.2 — ESP32-S3-DevKitC-1 development board.*

### 2. RC522 RFID Reader

The RC522 is a 13.56 MHz RFID reader connected over the SPI bus. When a student
taps their university card, the reader reads the card's unique identifier (UID)
and passes it to the ESP32-S3, which sends it to the backend for authentication.
It works by energising a passive card through its antenna and reading back the
UID the card transmits. The module is shown in **Figure 7.3**.

**[Insert photo here]**
*Figure 7.3 — RC522 RFID reader module.*

### 3. INMP441 Microphone

The INMP441 is a digital MEMS microphone that outputs audio directly over the I2S
protocol, avoiding the noise of analogue microphones. It captures the user's
spoken question at 16 kHz. It works by converting sound pressure into a digital
signal inside the module itself, which the ESP32-S3 reads sample by sample over
the I2S bus and stores in the PSRAM buffer. The microphone is shown in
**Figure 7.4**.

**[Insert photo here]**
*Figure 7.4 — INMP441 MEMS microphone module.*

### 4. MAX98357A Audio Amplifier

The MAX98357A is a combined I2S digital-to-analogue converter and class-D
amplifier on a single board. It receives the decoded answer audio from the
ESP32-S3 over a second I2S bus, converts it to an analogue signal, and amplifies
it to drive the speaker directly, with no separate amplifier needed. The amplifier
is shown in **Figure 7.5**.

**[Insert photo here]**
*Figure 7.5 — MAX98357A I2S audio amplifier.*

### 5. Speaker

An 8 Ω, 5 W speaker is wired directly to the output of the MAX98357A amplifier and
plays the spoken answer to the user. The speaker is shown in **Figure 7.6**.

**[Insert photo here]**
*Figure 7.6 — Speaker (8 Ω, 5 W).*

### 6. ILI9488 Display

The ILI9488 is a 3.5-inch colour TFT display with a resolution of 480×320,
connected over its own SPI bus. It shows the animated robot face and short status
text (the user's name, the transcription of their question, and error messages).
The display is shown in **Figure 7.7**.

**[Insert photo here]**
*Figure 7.7 — ILI9488 3.5-inch TFT display.*

### 7. WS2812 RGB LED

A WS2812 addressable RGB LED (built onto the development board) gives an
at-a-glance indication of the device state by colour — for example, solid green
when a user is authenticated and red on error. It is shown in **Figure 7.8**.

**[Insert photo here]**
*Figure 7.8 — WS2812 addressable RGB status LED.*

### 8. Push-to-Talk Button

A momentary push button is the kiosk's single user control. The user holds it
down while speaking; releasing it ends the recording. It is wired as an
active-low input with the microcontroller's internal pull-up resistor. The button
is shown in **Figure 7.9**.

**[Insert photo here]**
*Figure 7.9 — Momentary push-to-talk button.*

### 9. Power Supply

The kiosk is powered by a regulated 5 V supply rated at 2 A or more. A bulk
capacitor is placed across the 5 V rail to absorb the brief current spikes caused
by the Wi-Fi radio and the audio amplifier, which would otherwise cause the
supply voltage to dip and reset the microcontroller. The power components are
shown in **Figure 7.10**.

**[Insert photo here]**
*Figure 7.10 — 5 V power supply and bulk capacitor.*

---

## X.4 Hardware Implementation and Connections

This section describes how each component is wired to the ESP32-S3. The pin
assignments are taken from the firmware's configuration file (`config.h`). The
ESP32-S3-DevKitC-1 (N16R8) reserves GPIO 33–37 for its on-board PSRAM, so those
pins are deliberately left unused. Two separate SPI buses are used — one for the
RFID reader and one for the display — and two separate I2S peripherals — one for
the microphone and one for the speaker amplifier — so that no two timing-critical
devices share a bus.

The complete pin map is summarised in **Table 7.2**, followed by the wiring of
each peripheral.

**Table 7.2 — Pin map (ESP32-S3 GPIO assignments).**

| Subsystem | Signal | GPIO |
|---|---|---|
| RFID (RC522) | SCK / MOSI / MISO / SS / RST | 12 / 11 / 13 / 10 / 14 |
| Display (ILI9488) | SCK / MOSI / CS / DC / RST / Backlight | 4 / 9 / 5 / 6 / 7 / 16 |
| Microphone (INMP441) | BCLK / WS / SD | 8 / 15 / 18 |
| Speaker amp (MAX98357A) | BCLK / LRC / DIN | 21 / 47 / 48 |
| Status LED (WS2812) | Data | 41 |
| Push-to-talk button | Signal | 42 |

**Reserved pins (deliberately avoided).** Several GPIOs on the ESP32-S3 are
reserved by the board and must not be used for peripherals: GPIO 33–37 are
consumed by the on-board Octal PSRAM, GPIO 19–20 are the USB data lines, GPIO
43–44 are the serial UART, and GPIO 45–46 are boot strapping pins. The pin
assignments above were chosen to avoid all of these.

### X.4.1 RC522 RFID Reader (SPI)

The RFID reader is connected to the ESP32-S3 over its SPI bus as shown in **Table 7.3**.

**Table 7.3 — RC522 RFID reader wiring (SPI).**

| RC522 Pin | ESP32-S3 GPIO |
|---|---|
| SCK | 12 |
| MOSI | 11 |
| MISO | 13 |
| SS / CS | 10 |
| RST | 14 |
| VCC | 3.3 V |
| GND | GND |

### X.4.2 ILI9488 Display (SPI)

The display is connected to the ESP32-S3 over its own SPI bus as shown in **Table 7.4**.

**Table 7.4 — ILI9488 display wiring (SPI).**

| Display Pin | ESP32-S3 GPIO |
|---|---|
| SCK | 4 |
| MOSI | 9 |
| CS | 5 |
| DC | 6 |
| RST | 7 |
| Backlight (LED) | 16 |
| VCC | 3.3 V |
| GND | GND |

### X.4.3 INMP441 Microphone (I2S — port 0)

The microphone is connected to the ESP32-S3's first I2S port as shown in **Table 7.5**.

**Table 7.5 — INMP441 microphone wiring (I2S port 0).**

| INMP441 Pin | ESP32-S3 GPIO |
|---|---|
| SCK (bit clock) | 8 |
| WS (word select) | 15 |
| SD (data out) | 18 |
| L/R | GND (selects the left channel) |
| VDD | 3.3 V |
| GND | GND |

### X.4.4 MAX98357A Amplifier (I2S — port 1)

The amplifier is connected to the ESP32-S3's second I2S port as shown in **Table 7.6**.

**Table 7.6 — MAX98357A amplifier wiring (I2S port 1).**

| MAX98357A Pin | ESP32-S3 GPIO |
|---|---|
| BCLK (bit clock) | 21 |
| LRC (word select) | 47 |
| DIN (data in) | 48 |
| VIN | 5 V |
| GND | GND |
| SD (shutdown) | tied to VIN (always enabled) |

The speaker connects directly to the amplifier's two output terminals.

### X.4.5 WS2812 RGB LED and Push-to-Talk Button

- **WS2812 RGB LED:** data line on GPIO 41 (on-board; powered from the board's
  3.3 V and GND).
- **Push-to-Talk button:** one terminal to GPIO 42 (configured as an active-low
  input with the internal pull-up enabled), the other terminal to GND.

The complete set of connections between the ESP32-S3 and every peripheral is
summarised in the component connectivity diagram in **Figure 7.11**, and the
assembled device is shown in **Figure 7.12**.

**[Insert Figure 7.11 here — component connectivity diagram, `hw-block.png`]**
*Figure 7.11 — Component connectivity diagram of the voice kiosk.*

**[Insert Figure 7.12 here — photo of the assembled kiosk]**
*Figure 7.12 — The assembled voice kiosk.*

### X.4.6 Power Design

Powering the kiosk reliably required particular care, because two of its
subsystems draw large, brief current spikes: the Wi-Fi radio (especially during
its initial power-on and during transmission bursts) and the MAX98357A amplifier
(which can momentarily draw around half an amp during loud playback). On a bare
5 V supply, these spikes pulled the rail down far enough to trip the
microcontroller's brown-out reset.

Two measures solved this:

- A **bulk electrolytic capacitor (470–1000 µF)** is placed across the 5 V rail
  near the ESP32-S3 and amplifier, with smaller ceramic capacitors at each
  module's supply pin. The bulk capacitor acts as a local energy reservoir that
  absorbs the spikes so the rail voltage stays stable.
- The **boot sequence** brings up the Wi-Fi radio first with the display off and
  the CPU throttled to 80 MHz, minimising the simultaneous load during the
  worst-case power-on surge (described in the firmware section).

The board is supplied from a regulated **5 V, ≥ 2 A** source; the motors-free
design means the only significant loads are the processor, Wi-Fi, display, and
audio amplifier. The on-board regulator derives the 3.3 V used by the logic-level
peripherals (RFID, microphone, display logic) from this 5 V rail.

---

## X.5 Kiosk Firmware

The firmware is written in C++ on the Arduino framework and built with PlatformIO.
It is organised into independent modules, each responsible for one subsystem,
coordinated by a central state machine. This separation made the firmware easier
to develop and debug module by module. The development environment and the
third-party libraries used (with their versions) are listed in **Table 7.7**.

**Table 7.7 — Development environment and firmware libraries.**

| Item | Version / Setting |
|---|---|
| Framework | Arduino (via PlatformIO) |
| Platform | espressif32 @ 6.10.0 |
| Board | esp32-s3-devkitc-1 (16 MB flash, Octal PSRAM) |
| CPU / flash | 240 MHz / 80 MHz QIO |
| MFRC522 (RFID) | 1.4.10 |
| ArduinoJson (JSON parsing) | 7.4.1 |
| Adafruit NeoPixel (status LED) | 1.12.0 |
| ESP8266Audio (MP3 decoding) | 1.9.7 |
| TFT_eSPI (display) | master |

### X.5.1 Firmware Modules

The firmware modules and their responsibilities are listed in **Table 7.8**.

**Table 7.8 — Firmware modules and their responsibilities.**

| Module | File(s) | Responsibility |
|---|---|---|
| Configuration | `config.h` | All pin assignments, timeouts, and audio constants |
| State machine | `main.cpp` | Coordinates all modules and drives the interaction flow |
| Wi-Fi | `wifi_manager.*` | Connects to Wi-Fi and reconnects automatically if dropped |
| Backend client | `api_client.*` | Sends RFID auth and voice requests; receives the audio answer |
| Session | `session_manager.*` | Holds the login token and role; enforces session timeouts |
| RFID | `rfid_reader.*` | Reads and debounces the card UID |
| Audio input | `audio_input.*` | Captures microphone audio and builds the WAV file |
| Audio output | `audio_output.*` | Decodes the MP3 answer and plays it through the amplifier |
| Display | `display.*` | Low-level driver for the ILI9488 screen |
| Robot face | `robot_face.*` | Draws and animates the robot face |
| Status LED | `status_led.*` | Drives the RGB LED colour patterns |

### X.5.2 Operation and State Machine

The behaviour of the kiosk is governed by a state machine, shown in **Figure
7.13**, with the following states: **Idle** (waiting for a card tap or button
press), **Authenticating** (verifying a tapped card with the backend),
**Recording** (capturing audio while the button is held), **Sending** (uploading
the recorded audio), **Playing** (playing the spoken answer), and **Error** (shown
briefly on failure). The robot face shows a matching expression in each state —
idle, listening, thinking, speaking, happy, or error. The full sequence of one
voice interaction, from tapping the card to hearing the answer, is shown in
**Figure 7.14**.

**[Insert Figure 7.13 here — state diagram, `hw-state.png`]**
*Figure 7.13 — State machine of the kiosk firmware.*

**[Insert Figure 7.14 here — sequence diagram, `hw-seq.png`]**
*Figure 7.14 — Sequence of one voice interaction at the kiosk.*

The status LED reinforces the current state with a distinct colour and pattern,
giving the user (and the developer) immediate feedback, as summarised in **Table
7.9**.

**Table 7.9 — Status-LED colours and patterns by state.**

| State | LED colour / pattern |
|---|---|
| Idle, not authenticated | Off |
| Idle, authenticated | Solid green |
| Connecting to Wi-Fi | Slow blue blink |
| Recording / processing | Fast blue blink |
| Playing the answer | Cyan double-blink |
| Authentication success | Green triple flash, then solid green |
| Error | Red flash |

The firmware's timing behaviour is governed by the constants in **Table 7.10**,
defined in `config.h`.

**Table 7.10 — Key firmware constants.**

| Constant | Value | Meaning |
|---|---|---|
| Sample rate | 16 kHz, 16-bit mono | Microphone capture format |
| Maximum recording | 7 seconds | Hard cap on a single question |
| PCM buffer | ~224 KB (in PSRAM) | Holds the recorded audio |
| Inactivity timeout | 5 minutes | Auto-logout after no activity |
| Token lifetime | 15 minutes | Hard limit on a login session |
| RFID debounce | 2 seconds | Ignores repeat reads of the same card |
| Button debounce | 30 ms | Filters mechanical switch bounce |

### X.5.3 Key Implementation Details

**Boot sequence.** On power-up the firmware connects to Wi-Fi first, with the
display switched off and the CPU temporarily throttled to 80 MHz, so that almost
nothing else draws current during the Wi-Fi radio's power-on surge. Only once the
radio is stable does it raise the CPU back to 240 MHz, switch on the display, and
initialise the other peripherals. This ordering, together with the bulk capacitor,
eliminated the brown-out resets that otherwise occurred at boot.

**RFID authentication.** A tapped card's UID is debounced and sent to the
backend. On success the kiosk stores the returned login token and the user's
role, and for students it fetches and greets the user by name. Tapping the same
card again logs out; tapping a different card switches user.

**Voice capture (the static-noise fix).** Getting clean audio from the INMP441 on
the ESP32-S3 was the hardest part of the firmware, and an early version recorded
only static. Three corrections were needed. First, the I2S peripheral must be
configured for the **standard Philips I2S format** (the INMP441 is not the "MSB"
format that the first version used — the mismatch produced garbage). Second, with
the microphone's L/R pin tied to ground, the valid audio lands in the **left
channel slot**, so the firmware must read that specific slot. Third, the INMP441
delivers 24-bit data left-justified inside a 32-bit word, so each sample is
**arithmetic-shifted and scaled to 16-bit with a tuned digital gain**, and a
first-order **DC-blocking (high-pass) filter** removes the low-frequency rumble.
A serial self-test that prints the peak and RMS levels was added to confirm real
speech was being captured before involving the backend.

The audio is captured at 16 kHz mono into a PSRAM buffer sized for up to seven
seconds (~224 KB). The I2S driver uses a deep DMA ring (16 buffers of 256
samples), and on every cycle the firmware **drains the entire ring** rather than a
single chunk — this was essential, because each loop iteration also runs the slow
display redraw, and reading only one chunk per iteration let the ring overflow and
dropped most of the audio. When recording ends, a standard 44-byte WAV header is
prepended to the captured samples to form a complete WAV file.

**Communication with the backend.** The kiosk uses four backend endpoints:
`POST /api/auth/rfid` (verify a card UID), `GET /api/students/me/profile` (fetch
the student's name to greet them), `POST /api/voice/chat` (authenticated voice
query), and `POST /api/voice/chat/public` (anonymous voice query). The WAV file is
uploaded as a `multipart/form-data` request together with the conversation session
ID, with the login token attached for authenticated users. The backend transcribes
the speech, runs it through the AI assistant, and returns the spoken answer as MP3
audio, with the transcription and session ID carried in the response headers
(`X-Transcription`, `X-Session-Id`). If an authenticated request returns
"unauthorized" because the token has expired, the kiosk automatically retries once
as a public request so the interaction still completes.

**Voice playback.** The MP3 answer is decoded on the device and streamed to the
MAX98357A over the second I2S bus, which drives the speaker directly. The output
buffer is enlarged so playback does not stutter while the display is redrawn.

**Robot face.** The face is rendered into a full-screen framebuffer held in PSRAM
(double-buffering), and uses **dirty-rectangle partial updates** — only the
regions that change between frames (the eyes during a blink, the mouth while
speaking) are pushed to the display, rather than redrawing the whole screen. It
animates continuously (blinking, smooth eye movement, breathing, and mouth
animation while speaking), with the expression tied to the current state. Because
even a partial redraw over SPI is relatively slow, the redraw is throttled to
about seven frames per second so it cannot starve the audio capture or playback
running on the same processor — a deliberate trade-off, since clean audio matters
more than a high face frame rate.

**Resilience.** The hardware watchdog stays enabled, Wi-Fi reconnects
automatically if dropped, the session expires after five minutes of inactivity
(with a fifteen-minute hard token limit), and the audio buffers are freed after
every interaction to keep memory healthy.

---

## Figures and tables referenced in this chapter

**Figures (each is cited in the text; captions go below the figure):**
- Figure 7.1 — System architecture (your existing diagram)
- Figures 7.2–7.10 — component photographs (ESP32-S3, RC522, INMP441, MAX98357A, speaker, ILI9488, WS2812, push-to-talk button, power supply)
- Figure 7.11 — component connectivity diagram (`hw-block.png`)
- Figure 7.12 — assembled kiosk photo
- Figure 7.13 — state machine (`hw-state.png`)
- Figure 7.14 — voice-interaction sequence (`hw-seq.png`)

**Tables (each is cited in the text; captions go above the table):**
- Table 7.1 — bill of materials
- Table 7.2 — pin map (summary)
- Table 7.3 — RC522 RFID reader wiring (SPI)
- Table 7.4 — ILI9488 display wiring (SPI)
- Table 7.5 — INMP441 microphone wiring (I2S port 0)
- Table 7.6 — MAX98357A amplifier wiring (I2S port 1)
- Table 7.7 — development environment and libraries
- Table 7.8 — firmware modules
- Table 7.9 — status-LED patterns
- Table 7.10 — key firmware constants
