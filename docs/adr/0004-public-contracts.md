# ADR 0004: Four public contracts

Status: accepted

## Context

Consumers depend on more than TypeScript signatures.

## Decision

Version the format, package API, documented DOM hooks and host CSS inputs. Check the public API reports in CI. Follow the stability and format rules in [Architecture](../ARCHITECTURE.md#5-contracts).

## Reason

Reviewers can see changes that affect any kind of consumer.

## Cost

Breaking stable contracts requires a major release.
