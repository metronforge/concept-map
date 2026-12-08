/** The only external cancellation surface; no browser types are required. */
export interface CancellationSignal {
  readonly aborted: boolean;
}

export interface Invocation {
  readonly cancelled: () => boolean;
}

const issued = new WeakSet<Invocation>();

export function createInvocation(signal?: CancellationSignal) {
  let stopped = false;
  let polling = false;
  const invocation = Object.freeze({
    cancelled: () => {
      if (stopped || signal === undefined) return stopped;
      if (polling) {
        stopped = true;
        return true;
      }
      polling = true;
      try {
        const aborted = signal.aborted;
        if (typeof aborted !== "boolean")
          throw new TypeError("Invalid cancellation signal");
        if (aborted) stopped = true;
      } catch (error) {
        stopped = true;
        throw error;
      } finally {
        polling = false;
      }
      return stopped;
    },
  });
  issued.add(invocation);
  return Object.freeze({
    invocation,
    cancel: () => {
      stopped = true;
    },
  });
}

export function requireInvocation(invocation: Invocation): Invocation {
  if (!issued.has(invocation)) throw new TypeError("Unvalidated invocation");
  return invocation;
}

/** A necessary lifetime check, never authority to publish a drawing or claim. */
export function isCurrentInvocation(
  expected: Invocation,
  completed: Invocation,
): boolean {
  requireInvocation(expected);
  requireInvocation(completed);
  return expected === completed && !expected.cancelled();
}
