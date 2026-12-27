# ADR 0023: Share markup and mount lifecycle

Status: accepted

## Context

A map may arrive as server markup or receive its data in the browser.

## Decision

Use the same figure and data for rendering, mounting and hydration. Reuse matching markup. Rebuild when the active input changes and destroy observers and handlers on disconnect. See [Integration](../INTEGRATION.md).

## Reason

One lifecycle works for server rendering and client updates.

## Cost

Hosts must supply compatible server and client map data to hydrate.
