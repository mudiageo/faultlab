# Test plan

## Digital (exhaustive over all inputs)

- Half adder: S = A xor B, C = A and B
- Full adder: S = A xor B xor Cin, Cout = AB + Cin(A xor B)
- 4-bit adder: all 512 cases equal arithmetic A + B + Cin
- 2:1 mux: Y = A when S=0, B when S=1
- NOR SR latch: set, reset, hold; S=R=1 flagged invalid
- D flip-flop: Q changes only on rising edge
- JK: hold, set, reset, toggle
- 2-bit counter: 00, 01, 10, 11, 00

## Analog

- Inverting, Rf=10k, Rin=1k: gain -10
- Non-inverting, Rf=10k, Rg=1k: gain 11
- Follower: gain 1
- RC low-pass, 1k and 100nF: cutoff about 1592 Hz
- 10k source resistance into 10k load: half voltage

## Faults and scoring

- Every shipped level differs observably from healthy.
- The true fault is never eliminated from suspects.
- Suspect count never increases.
- Indistinguishable faults are accepted as one answer.

## End to end (Playwright)

Solo attempt; switch 2D/3D mid-attempt; offline reload; teacher creates assignment, student joins, result appears.

## Manual

Low-end Android phone, desktop Chrome and Firefox, keyboard only, AI key removed, WebGL disabled.
Try 3 adults (18+) and note where they get stuck.


## Status (T18 freeze, 2026-12-17)

Automated (Vitest, `pnpm run test:unit`): all 25 files / 138 tests pass.
- Digital exhaustive truth tables + ripple adder 512 cases: passed (`sim/simulator.test.ts`).
- Sequential SR/D/JK/counter timing + race faults: passed (`sim/sequential.test.ts`).
- Analog gain/follower/RC cutoff/loading within 2%: passed (`sim/analog/simulator.test.ts`).
- Fault validity, indistinguishability, suspects never increase/true fault kept, scoring: passed (`faults/*.test.ts`, `scoring/*.test.ts`).
- Builder validation/wiring/save-load round-trip and challenge links without hidden fault: passed (`circuit/builder.test.ts`, `circuit/challenge.test.ts`).
- Teacher/student input validation, auth hashing, schema cascade, dashboard/CSV, attempt log/score recomputation: passed.

Not run locally (constraint): Playwright e2e/browser smoke (browser install skipped), and manual low-end Android/desktop Chrome/Firefox/keyboard-only/AI-key-removed/WebGL-disabled checks + 3 adult usability sessions. These remain for the human run before submission.
