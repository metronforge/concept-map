import { expect, it, vi } from "vitest";
import { chooseResponsive } from "../../src/layout/stages/presentation";

for (const hard of [0, 1])
  for (const overflow of [1, 1.01])
    for (const narrow of [undefined, 0, 1])
      it(`wide defects ${hard}, excess ${overflow}px, narrow defects ${narrow}`, () => {
        const probe = vi.fn(() =>
          narrow === undefined ? undefined : { hard: narrow },
        );
        const result = chooseResponsive(
          { hard },
          overflow,
          20,
          undefined,
          probe,
        );
        const request = hard || overflow > 1;
        expect(probe).toHaveBeenCalledTimes(request ? 1 : 0);
        expect(result.presentation).toBe(
          request && narrow === 0 ? "narrow" : hard ? "panel" : "wide",
        );
        if (!hard && narrow !== 0) expect(result.switchedAt).toBeUndefined();
      });

it("uses the checked panel drawing only when it is available", () => {
  const choice = chooseResponsive({ hard: 0 }, 2, 20, undefined, () => "panel");
  expect(choice.presentation).toBe("panel");
  expect(choice.switchedAt).toBe(20);
});

it("requires both fit and one em of growth, reusing the last drawing just below the threshold", () => {
  const probe = vi.fn(() => ({ hard: 0 }));
  const choose = (width: number, overflow: number) =>
    chooseResponsive({ hard: 0 }, overflow, width, 20, probe);
  expect(choose(20.99, 0).presentation).toBe("narrow");
  expect(probe).toHaveBeenCalledWith(true);
  expect(choose(21, 2).presentation).toBe("narrow");
  expect(choose(21, 1).presentation).toBe("wide");
  expect(probe).toHaveBeenCalledTimes(2);
});
