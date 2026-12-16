export type AttemptCsvRow = {
  assignment: string;
  nickname: string;
  score: number;
  completedAt: string;
  probes: number;
  correct: boolean;
  wrongGuesses: string;
};

const HEADERS = [
  "Assignment",
  "Nickname",
  "Score",
  "Completed",
  "Probes",
  "Correct",
  "Wrong diagnoses",
] as const;

/** Quote cells containing commas, quotes or line breaks so spreadsheets parse them. */
export function csvCell(value: string | number | boolean): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function attemptsCsv(rows: AttemptCsvRow[]): string {
  const lines = [HEADERS.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.assignment,
        row.nickname,
        row.score,
        row.completedAt,
        row.probes,
        row.correct ? "yes" : "no",
        row.wrongGuesses,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}
