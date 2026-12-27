# ADR 0019: Record runs from executing code

Status: accepted

## Context

A hand-written trace can drift from the operation it describes.

## Decision

Use the independent `./trace` entry to record hops along the authored graph and copy changed values and log text into ordinary scenarios. Validate each hop and require an edge name when it is ambiguous. To shorten repeated steps, omitted runs must return to their starting box.

## Reason

The observed run and the author's explanation can share the same map.

## Cost

The recorder shows one run, and long runs need skipping or shortening.
