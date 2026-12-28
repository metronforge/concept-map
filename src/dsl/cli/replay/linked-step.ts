import type { Step } from "../../ast.js";
import type { RunEvent } from "../../../schema/playwright-run.js";
import { eventKey } from "../draft/events.js";
import { seconds } from "../draft/notes.js";

export interface LinkedStep {
  step: Step;
  event: RunEvent;
  number: number;
  rule?: string;
  state?: string;
}

export function eventDescription(event: RunEvent, number: number) {
  return `event ${number} ${JSON.stringify(eventKey(event))} at ${seconds(event.start)}`;
}

export interface Observed {
  events: RunEvent[];
  stopped?: RunEvent;
}
