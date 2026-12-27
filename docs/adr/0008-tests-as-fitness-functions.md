# ADR 0008: Test architectural invariants

Status: accepted

## Context

The core has testable state and rendering contracts.

## Decision

Name the properties after [the invariants](../ARCHITECTURE.md#6-invariants). Compare player commands with the fold of `reduce`. Keep model and render mutation thresholds from falling. Use Chromium, Firefox and WebKit for behavior requiring a browser.

## Reason

Properties and mutation tests check behavior over many inputs.

## Cost

Browser tests need a real browser and mutation testing takes longer.
