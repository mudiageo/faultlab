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
