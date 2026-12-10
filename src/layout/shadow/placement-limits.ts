import type { createBudget } from "../math/budget.js";

export type PlacementLimits = Parameters<typeof createBudget>[0];

export const differenceLimits: PlacementLimits = {
  maxBits: 128,
  maxDimension: 24,
  storage: 12000,
  counters: {
    work: 45000,
    arithmetic: 18000,
    proofSteps: 3000,
    booleanNodes: 3000,
    allocatedSlots: 32000,
    admissionSteps: 100,
  },
};

export const singletonLimits: PlacementLimits = {
  maxBits: 256,
  maxDimension: 12,
  storage: 12000,
  counters: {
    work: 60000,
    arithmetic: 15000,
    proofSteps: 1000,
    booleanNodes: 1000,
    allocatedSlots: 22000,
    admissionSteps: 100,
    branchVisits: 1,
  },
};
