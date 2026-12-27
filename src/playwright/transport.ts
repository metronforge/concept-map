import type { TestResult } from "@playwright/test/reporter";
import { requestSample } from "../schema/playwright-run.js";
import type { RequestSample } from "../schema/playwright-run.js";

export const requestAnnotation = "_concept-map:requests:v1";

export function requestSamples(result: TestResult) {
  const annotation = (result.annotations ?? []).findLast(
    ({ type }) => type === requestAnnotation,
  );
  if (!annotation?.description) return;
  try {
    const samples: unknown = JSON.parse(annotation.description);
    if (!Array.isArray(samples)) return;
    return samples.flatMap((sample: unknown): RequestSample[] => {
      const parsed = requestSample.safeParse(sample);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return undefined;
  }
}
