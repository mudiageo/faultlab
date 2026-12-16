export const flags = {
  // Core (on)
  practiceMode: true,
  scoring: true,
  twoDView: true,
  bench3d: true,
  logicAnalyzer: true,
  analog: true,

  // In progress / gated until ready
  aiPartner: true,
  teacherMode: true,
  customBuilder: false,
  liveChallenge: false,
} as const;

export type FlagName = keyof typeof flags;
