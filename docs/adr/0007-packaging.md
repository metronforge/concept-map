# ADR 0007: Package ESM and shared schemas

Status: accepted

## Context

The library ships to Node and bundlers.

## Decision

Ship ESM, types and source maps. Use Zod 4 as a peer. Publish the MIT package with npm trusted publishing. See [release policy](0012-automated-releases.md).

## Reason

Shared schema extensions use the same Zod installation.

## Cost

CommonJS consumers use dynamic import.
