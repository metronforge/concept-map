import type { Moment } from "./moment.js";

export function edgeTrail(moment: Moment | undefined, id: string) {
  return moment?.trail.includes(id) ? " trail" : "";
}

export function nodeMarks(moment: Moment | undefined, id: string) {
  if (!moment) return "";
  const visit = moment.visited.includes(id) ? " visit" : "";
  const fail = moment.failed.includes(id) ? " failnow" : "";
  const now =
    moment.state.mode === "all" &&
    moment.now === id &&
    !moment.failed.includes(id)
      ? " oknow"
      : "";
  return visit + fail + now;
}
