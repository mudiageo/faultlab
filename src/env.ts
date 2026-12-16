import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  DATABASE_URL: {
    description: "Postgres connection string (server). Leave empty for local scaffold.",
    schema: (value) => value ?? "",
  },
  ORIGIN: {
    description: "The app origin (base URL), e.g. http://localhost:5173",
    schema: (value) => value ?? "http://localhost:5173",
  },
  BETTER_AUTH_SECRET: {
    description: "Secret used to sign auth tokens. For production use 32+ chars with high entropy.",
    schema: (value) => value ?? "dev-only-secret-change-me-before-real-auth-32chars",
  },
  GITHUB_CLIENT_ID: {
    description: "GitHub OAuth client ID (optional for scaffold).",
    schema: (value) => value ?? "",
  },
  GITHUB_CLIENT_SECRET: {
    description: "GitHub OAuth client secret (optional for scaffold).",
    schema: (value) => value ?? "",
  },
  TEACHER_EMAILS: {
    description: "Comma-separated emails allowed to create teacher accounts.",
    schema: (value) => value ?? "",
  },
  AI_API_KEY: {
    description: "Gemini API key (server only). Leave empty to use the rule-based lab partner.",
    schema: (value) => value ?? "",
  },
  AI_MODEL: {
    description: "Gemini model name used by the AI lab partner.",
    schema: (value) => value ?? "gemini-2.5-flash",
  },
});
