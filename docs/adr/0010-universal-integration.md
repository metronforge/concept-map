# ADR 0010: One integration for every framework

Status: accepted

## Context

Hosts need a player in plain HTML and several frameworks.

## Decision

Use the custom element as the common integration. Also expose rendering and mount for server markup and hydration. Framework guides show misuse-free lifecycle and inputs through the same entry points.

## Reason

One lifecycle and interface can serve every host.

## Cost

Frameworks still wire their own data and events.
