# ADR 0016: Frames can be arrow endpoints

Status: accepted

## Context

Frames group visible nodes and can be destinations in their own right.

## Decision

Resolve arrow endpoints against nodes and frames together. Report an unknown or ambiguous endpoint. Steps, concepts and flow nodes use node IDs. Preserve frame visibility through `showWith`, which names visibility triggers. Showing an edge alone does not reveal a frame. Validate the four endpoint combinations and keep node-only maps compatible. See [Format](../FORMAT.md).

## Reason

A group can be addressed without choosing one of its members.

## Cost

Adapters must position and route frame endpoints. An ID used as an endpoint must be unambiguous.
