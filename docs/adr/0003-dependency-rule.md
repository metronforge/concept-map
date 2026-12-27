# ADR 0003: One dependency rule

Status: accepted

## Context

Core logic runs without a browser.

## Decision

Keep dependencies acyclic: schema, model, render, then DOM. Keep port types independent of DOM APIs. Package root exports core and `./dom` exports the shell. CI checks the import graph, core TypeScript build and package entries.

## Reason

An import check catches coupling at the boundary.

## Cost

DOM-specific work needs an adapter.
