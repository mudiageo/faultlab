# Product spec

Priority follows the build order in TASKS.md. Nothing is cut; unfinished items are hidden.

## Roles

- Solo student: no account, progress stored on device.
- Class student: class code + nickname.
- Teacher: signs in.
  All users confirm they are 18 or older.

## Circuits

| ID  | Feature                                                                                  | Acceptance                         |
| --- | ---------------------------------------------------------------------------------------- | ---------------------------------- |
| C1  | Gates AND, OR, NOT, NAND, NOR, XOR, XNOR; switches; lamps                                | Truth tables pass                  |
| C2  | Presets: half adder, full adder, 4-bit ripple adder, 2:1 and 4:1 mux, decoder            | Match TEST-PLAN                    |
| C3  | Sequential: SR latch, D and JK flip-flops, 2-bit counter, clock                          | Timing tests pass                  |
| C4  | Analog: inverting, non-inverting, follower op-amp stages; RC low-pass; divider with load | Within 2% of theory (ideal region) |
| C5  | Custom builder: place, wire, delete, undo, save, load; reject two outputs on one net     | Saved circuit reloads identically  |

## Faults

| ID  | Fault                        | Note                  |
| --- | ---------------------------- | --------------------- |
| F1  | Stuck-at-0 / stuck-at-1      | on any pin            |
| F2  | Open wire / floating input   | digital value X       |
| F3  | Wrong gate                   | swaps gate type       |
| F4  | Race condition               | changed gate delay    |
| F5  | Floating ground              | analog netlist change |
| F6  | Impedance mismatch / loading | analog netlist change |

A level is valid only if some input makes an output (or waveform) differ from the healthy circuit.

## Instruments

- I1 Logic probe: reads 0, 1 or X; each reading is logged.
- I2 Logic analyzer: several channels over time, zoom, cursor.
- I3 Oscilloscope: two channels, volts/div, time/div, measure peak-to-peak and frequency.

## Diagnosis and scoring

- S1 Student picks location and fault type. Faults that behave identically under all inputs count as the same answer, and the app says so.
- S2 After each probe, count remaining suspects (see ARCHITECTURE).
- S3 Score out of 100: correct diagnosis 50, information gained per probe 30, number of probes against the best strategy 20. Wrong guess: -10 each.
- S4 Practice mode shows the suspect count live; test mode shows it after.
- S5 Prediction mode: guess a value before probing; tracked, not penalised.

## AI lab partner

- A1 Asks why the student chose a probe; suggests how to halve the search.
- A2 Input: circuit, observations, suspect counts. Never the answer during an attempt.
- A3 End-of-attempt review in plain language.
- A4 Offline, error or rate limit: rule-based hints. The app never blocks on AI.

## Views

- V1 3D bench (default): breadboard, IC packages with pin numbers, wires, probe, instruments, orbit/zoom, reset camera.
- V2 2D schematic: same circuit, faults, probes and history; switching mid-attempt loses nothing.
- V3 Fall back to 2D if WebGL fails or frame rate stays low.

## Learning and sharing

- L1 At least 10 graded levels and a short tutorial.
- L2 Skill map by fault type and circuit type.
- L3 Challenge link for a custom broken circuit.

## Teacher

| ID  | Feature                                                                   | Acceptance                  |
| --- | ------------------------------------------------------------------------- | --------------------------- |
| T1  | Sign in, create class, get join code                                      | Student joins with nickname |
| T2  | Assignment builder: circuit, faults, probe limit, practice/test, due date | Student receives it         |
| T3  | Dashboard: scores, common wrong diagnoses, stuck students                 | Matches attempt data        |
| T4  | Attempt replay, step by step                                              | Same order and readings     |
| T5  | Live challenge, anonymised projector view                                 | Updates within 5 s          |
| T6  | AI-drafted feedback, teacher edits before sending                         | Nothing sends automatically |
| T7  | Export CSV and printable report                                           | Opens in a spreadsheet      |

## Accessibility and offline

- Full keyboard use in 2D, visible focus, labels not colour alone, high contrast, reduced motion.
- Solo mode works offline after first load; attempts sync when back online.
- Claim screen-reader support only if tested.
