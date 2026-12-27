# ADR 0022: Dagre is the default engine

Status: accepted

## Context

The custom element needs a default for source maps.

## Decision

Use dagre by default. Keep ELK selectable and custom resolvers available. See [Integration](../INTEGRATION.md).

## Reason

Dagre gives a small default download and meets the current quality checks.

## Cost

Other graphs or constraints may benefit from ELK.
