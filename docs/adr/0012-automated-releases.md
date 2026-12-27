# ADR 0012: Release from reviewed titles

Status: accepted

## Context

Release versions and changelog entries should be reproducible.

## Decision

Squash PRs with Conventional Commit titles. Release-please keeps one release PR. Merging it tags the release and runs CI before trusted npm publishing from the same workflow. See [Releasing](../../RELEASING.md).

## Reason

The release PR gives the author a review point.

## Cost

The author merges the release PR and CI must pass before publishing.
