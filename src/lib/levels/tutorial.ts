export type TutorialStep = {
  id: string;
  title: string;
  body: string;
};

/** Short solo tutorial shown before the first graded level. */
export const tutorialSteps: TutorialStep[] = [
  {
    id: "switches",
    title: "Set the switches",
    body: "Switches are the circuit inputs. Toggle A and B to try different input combinations.",
  },
  {
    id: "probe",
    title: "Probe a node",
    body: "Select a pin or net, then probe it. The reading is 0, 1 or X and is added to the log.",
  },
  {
    id: "suspects",
    title: "Watch the suspects",
    body: "Each reading removes faults that cannot produce it. Fewer suspects means a better probe.",
  },
  {
    id: "diagnose",
    title: "Diagnose",
    body: "Choose the location and fault type. Faults that behave identically count as one answer.",
  },
];
