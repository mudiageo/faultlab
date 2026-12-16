export const flags = {
  // Core (on)
  practiceMode: true,
  scoring: true,
  twoDView: true,
  bench3d: true,
  logicAnalyzer: true,

  // In progress / gated until ready
  analog: false,
  aiPartner: true,
  teacherMode: false,
  customBuilder: false,
  liveChallenge: false,
} as const;

export type FlagName = keyof typeof flags;
