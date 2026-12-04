import { test, expect } from "@playwright/test";
import { polylines } from "../../src/layout/stages/paths";

const lengths = (page: import("@playwright/test").Page, paths: string[]) =>
  page.evaluate((paths) => {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    document.body.append(svg);
    return paths.map((d) => {
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", d);
      svg.append(path);
      const total = path.getTotalLength();
      const end = total ? path.getPointAtLength(total) : { x: 0, y: 0 };
      return { total, end: [end.x, end.y] };
    });
  }, paths);

test("valid paths end where the checker says, including compact arcs", async ({
  page,
}) => {
  const paths = ["M0,0 10,20", "M0 0A10 10 0 0110 20", "M.5.5L-1e1-2"];
  const drawn = await lengths(page, paths);
  paths.forEach((d, i) => {
    const end = polylines(d).at(-1)!.at(-1)!;
    expect(drawn[i].end[0]).toBeCloseTo(end[0], 3);
    expect(drawn[i].end[1]).toBeCloseTo(end[1], 3);
  });
});

test("browsers truncate malformed paths, so the checker rejects them", async ({
  page,
}) => {
  const cases = [
    ["M0 0 L10@ 20", "M0 0 L10 20"],
    ["M0 0 A10 10 0 2 1 10 20", "M0 0 A10 10 0 1 1 10 20"],
  ];
  const drawn = await lengths(
    page,
    cases.flatMap(([bad, repaired]) => [bad, repaired]),
  );
  cases.forEach(([bad], i) => {
    expect(() => polylines(bad)).toThrow(/Invalid SVG path/);
    expect(drawn[2 * i].total).toBeLessThan(drawn[2 * i + 1].total);
  });
});
