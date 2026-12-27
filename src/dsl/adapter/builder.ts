import {
  implicitValue,
  type Change,
  type State,
  type StepTrace,
  type Val,
} from "../interpreter.js";
import { equal } from "../interpreter/values.js";
import type { Program } from "../program.js";
import { refusalReason } from "./refusal.js";

interface MapNode {
  label: string;
  kind?: string;
  layer: string;
  lane?: string;
  fail?: boolean;
}

interface MapEdge {
  kind?: string;
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface MapStep {
  id: string;
  title: string;
  text: string;
  show: string[];
  current: string[];
  edges: string[];
  log: string[];
  deeper?: { title: string; href: string }[];
}

/** Map identifiers must match ^[A-Za-z][A-Za-z0-9_-]*$. */
export function slug(text: string): string {
  const s = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return /^[a-z]/.test(s) ? s : `s-${s || "x"}`;
}

export function unique(base: string, taken: Set<string>): string {
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
  taken.add(id);
  return id;
}

export function formatValue(
  v: Val | undefined,
  labelOf: (ref: string) => string,
): string {
  if (v === undefined) return "unset";
  if (v === null) return "none";
  if (typeof v === "object") {
    if ("enum" in v) return v.enum;
    if ("ref" in v) return labelOf(v.ref);
    if (!v.set.length) return "{ }";
    return `{ ${v.set.map((x) => formatValue(x, labelOf)).join(", ")} }`;
  }
  return String(v);
}

export class Builder {
  readonly nodes: Record<string, MapNode> = {};
  readonly edges: Record<string, MapEdge> = {};
  readonly layers: Record<string, { label: string }> = {};
  private readonly stateKeys = new Map<string, string>();
  private readonly stateIds = new Set<string>();
  private readonly edgeKeys = new Map<string, string>();
  private readonly edgeIds = new Set<string>();
  private readonly instanceTypes: Map<string, string>;
  private readonly labels: Map<string, string>;

  constructor(private readonly program: Program) {
    this.instanceTypes = new Map(
      program.instances.map((i) => [i.name, i.type]),
    );
    this.labels = new Map(
      program.instances.map((i) => [i.name, i.label ?? i.name]),
    );
  }

  labelOf = (ref: string): string => this.labels.get(ref) ?? ref;

  typeOf(ref: string): string {
    return this.instanceTypes.get(ref) ?? "Entity";
  }

  stateValue(state: State, entity: string, name: string): Val | undefined {
    return this.valueOrImplicit(state[entity]?.[name], entity, name);
  }

  private valueOrImplicit(
    value: Val | undefined,
    entity: string,
    name: string,
  ) {
    if (value !== undefined) return value;
    const type = this.typeOf(entity);
    const decl = this.program.entities.find((e) => e.name === type);
    const property = decl?.properties.find((p) => p.name === name);
    return property && implicitValue(property.type);
  }

  stateId(
    entity: string,
    values: (Val | undefined)[],
    parts: string[],
  ): string {
    // Empty text and the word "empty" have the same label but are different states.
    const key = JSON.stringify([entity, values]);
    const known = this.stateKeys.get(key);
    if (known) return known;
    const id = unique(
      slug(`${entity}-${parts.join("-") || "initial"}`),
      this.stateIds,
    );
    this.stateKeys.set(key, id);
    return id;
  }

  node(id: string, label: string, layer: string): string {
    this.layers[layer] ??= { label: layer };
    this.nodes[id] ??= { label, layer };
    return id;
  }

  edge(from: string, to: string, label: string, dashed = false): string {
    const key = `${from}\u0000${to}\u0000${label}\u0000${dashed}`;
    const known = this.edgeKeys.get(key);
    if (known) return known;
    const id = unique(slug(label), this.edgeIds);
    this.edgeKeys.set(key, id);
    this.edges[id] = { from, to, label, ...(dashed ? { dashed } : {}) };
    return id;
  }

  refusalReason(step: StepTrace): string {
    return refusalReason(
      this.program,
      step,
      (owner, property, value) =>
        `${this.labelOf(owner)}.${property} is ${formatValue(value, this.labelOf)}`,
    );
  }

  /**
   * Draws what actually happened beside the expected step: a failure-styled
   * node reached by a dashed arrow from where the step started.
   */
  conflict(
    step: StepTrace,
    anchor: string | undefined,
    out: MapStep,
    scenario: string,
  ): void {
    if (
      step.actual === undefined ||
      anchor === undefined ||
      (step.refused !== undefined && step.by === undefined)
    )
      return;
    const anchorNode = this.nodes[anchor];
    const id = unique(
      slug(`${scenario}-${step.label}-actual`),
      this.conflictIds,
    );
    this.nodes[id] = {
      label: step.actual,
      layer: anchorNode?.layer ?? "Entity",
      ...(anchorNode?.lane !== undefined ? { lane: anchorNode.lane } : {}),
      fail: true,
    };
    this.layers[this.nodes[id]!.layer] ??= { label: this.nodes[id]!.layer };
    out.show.push(id);
    out.current.push(id);
    out.edges.push(this.edge(anchor, id, "actual", true));
  }

  private readonly conflictIds = new Set<string>();

  /** What a reader sees change: setting an implicit value again is left out. */
  describe(changes: readonly Change[]): string[] {
    return changes.flatMap(({ entity, property, from: stored, to }) => {
      const from = this.valueOrImplicit(stored, entity, property);
      if (from !== undefined && equal(from, to)) return [];
      const [before, after] = [from, to].map((v) =>
        formatValue(v, this.labelOf),
      );
      return `${this.labelOf(entity)}.${property}: ${before} → ${after}`;
    });
  }
}
