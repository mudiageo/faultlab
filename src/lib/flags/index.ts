export const flags = {
  // Core (on)
  practiceMode: true,
  scoring: true,
  twoDView: true,

  // In progress / gated until ready
  bench3d: false,
  analog: false,
  aiPartner: false,
  teacherMode: false,
  customBuilder: false,
  liveChallenge: false,
} as const;

export type FlagName = keyof typeof flags;
