# ADR 0017: Compare layouts on the same inputs

Status: accepted

## Context

Engine comparisons need repeatable inputs and visible differences.

## Decision

Use identical validated sources and deterministic repeated layouts. Keep hand references separate. Publish raw metrics, JSON, SVG and provenance. Count transverse edge-pair crossings, direction changes as bends and viewBox area. Use font-table estimates for label geometry. Mark the omitted `timeout_outer` edge in the historical comparison.

## Reason

Individual measures and live players show tradeoffs without a combined score.

## Cost

Timings depend on the machine and font-table reports do not replace browser checks. The [comparison build](../../scripts/comparison/build.mjs) is the reproducible entry.
