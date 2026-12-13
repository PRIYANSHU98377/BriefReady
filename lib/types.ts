export type Status = "confirmed" | "unclear" | "missing";
export type Field =
  | "scope" | "deadline" | "budget" | "style" | "content" | "technical" | "revisions" | "other";
export type Priority = "high" | "medium" | "low";

export const CORE_FIELDS: Field[] = [
  "scope", "deadline", "budget", "style", "content", "technical", "revisions",
];

export const FIELD_LABEL: Record<Field, string> = {
  scope: "Scope (what to build)",
  deadline: "Deadline",
  budget: "Budget",
  style: "Style / look",
  content: "Content & assets",
  technical: "Technical / hosting",
  revisions: "Revisions & handover",
  other: "Other",
};

export const FIELD_WEIGHT: Record<Field, number> = {
  scope: 25, deadline: 20, budget: 20, style: 10, content: 10, technical: 10, revisions: 5, other: 0,
};

export interface Item {
  id: string;
  field: Field;
  label: string;
  quote: string | null; // exact text copied from the client's message (null when missing)
  status: Status;
  question?: string;
  priority?: Priority;
  start?: number;
  end?: number;
  source: "gemini" | "rules";
}

export interface VagueFlag {
  id: string;
  phrase: string; // exact text from the message
  start: number;
  end: number;
  field: Field;
  decision: string;
  question: string;
}

export interface Question {
  id: string;
  text: string;
  priority: Priority;
  field: Field;
  why: string;
}

export interface ScoreRow {
  field: Field;
  label: string;
  points: number;
  max: number;
}

export interface Analysis {
  engine: "gemini" | "offline";
  notice?: string;
  text: string;
  items: Item[];
  vague: VagueFlag[];
  questions: Question[];
  score: number;
  scoreRows: ScoreRow[];
  rejected: number; // AI items dropped because their quote was not found in the message
  generatedAt: string;
}
