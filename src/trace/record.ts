import type { SourceMap } from "../schema.js";

export type Hop = NonNullable<SourceMap["scenarios"][number]["flow"]>[number];
export type Values = NonNullable<Hop["set"]>;

export interface Visit {
  node: string;
  edge?: string;
  reverse?: boolean;
  fail?: boolean;
  log: string[];
  values: Values;
}

export interface RunStep {
  title: string;
  text?: string;
  visits: Visit[];
  skip?: boolean;
}

export interface Options {
  id: string;
  label: string;
  repeat?: readonly string[];
  shorten?: { first: number; last: number };
  gap?: (count: number) => { title: string; text: string };
}
