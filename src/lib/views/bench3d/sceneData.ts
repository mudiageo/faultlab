import type { Circuit } from "../../circuit/types";

export type BenchPin = {
  id: string;
  number: number;
  label: string;
};

export type BenchChip = {
  id: string;
  type: string;
  label: string;
  position: { x: number; z: number };
  pins: BenchPin[];
};

export type BenchWire = {
  id: string;
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
};

export type BenchScene = {
  chips: BenchChip[];
  wires: BenchWire[];
  probeNodes: string[];
};

const chipSpacing = 3.2;

/** Pure rendering data: no faults, simulation or scoring. */
export function buildBenchScene(circuit: Circuit): BenchScene {
  const selectable = new Set<string>();
  for (const component of circuit.components) {
    for (const pin of component.pins) selectable.add(`${component.id}.${pin.id}`);
    if (component.pins.some((pin) => pin.dir === "in")) selectable.add(component.id);
  }
  for (const net of circuit.nets) selectable.add(net.id);

  const chips: BenchChip[] = circuit.components
    .map((component, index) => ({
      id: component.id,
      type: component.type,
      label: component.label ?? component.id,
      position: { x: (index % 4) * chipSpacing - 4.8, z: Math.floor(index / 4) * chipSpacing - 1.6 },
      pins: component.pins.map((pin, pinIndex) => ({
        id: `${component.id}.${pin.id}`,
        number: pinIndex + 1,
        label: pin.label ?? pin.id,
      })),
    }));

  const wires: BenchWire[] = circuit.nets.flatMap((net) =>
    net.pins.slice(1).map((target, index) => {
      const sourceIndex = chips.findIndex((chip) => net.pins[0].startsWith(`${chip.id}.`));
      const targetIndex = chips.findIndex((chip) => target.startsWith(`${chip.id}.`));
      const fromChip = chips[sourceIndex];
      const toChip = chips[targetIndex];
      const row = index % 2 === 0 ? -0.45 : 0.45;
      return {
        id: `${net.id}-${index}`,
        from: {
          x: fromChip?.position.x ?? 0,
          y: 0.12 + row,
          z: fromChip?.position.z ?? 0,
        },
        to: {
          x: toChip?.position.x ?? chipSpacing,
          y: 0.12 + row,
          z: toChip?.position.z ?? 0,
        },
      };
    }),
  );

  return { chips, wires, probeNodes: [...selectable] };
}
