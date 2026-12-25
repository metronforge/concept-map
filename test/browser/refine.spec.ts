import { expectPageSize } from "./helpers/panel-labels";
import { refinementCase } from "./candidate-maps";
import { test, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { check, describeDefects } from "../../src/layout/index";

for (const width of [1280, 390])
  for (const name of ["coffee", "door", "gcd", "agent", "side-hints"])
    for (const variant of ["dagre", "dagre-plain", "elk", "elk-plain"])
      test(`${name} ${variant} ${width}px: the checker judges the map drawn after fonts load`, async ({
        page,
      }, info) => {
        await page.setViewportSize({ width, height: 1000 });
        await page.emulateMedia({
          reducedMotion: "reduce",
          colorScheme: "light",
        });
        const { source, original, narrow } = await refinementCase(
          name,
          variant,
        );
        await page.exposeFunction("layoutNarrow", narrow);
        await page.goto("/integration/");
        await page.addStyleTag({ path: "css/concept-map.css" });
        const result = await page.evaluate(
          async ({ source, original }) => {
            const { mount, check, domMeasurer, derive } =
              await import("/assets/integration.js");
            document.body.replaceChildren();
            const host = document.createElement("div");
            host.style.width = "100%";
            host.style.containerType = "inline-size";
            document.body.append(host);
            const pending: Promise<typeof original | undefined>[] = [];
            const player = mount(host, original, {
              reducedMotion: true,
              narrowLayout: (widthEm: number) => {
                const result = window.layoutNarrow(widthEm);
                pending.push(result);
                return result;
              },
            });
            const settle = async () => {
              await document.fonts.ready;
              await new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              );
            };
            await settle();
            for (let i = 0; i < pending.length; i++) {
              await pending[i];
              await settle();
            }
            const drawn = player.map;
            const measurer = domMeasurer(player.root);
            const report = check(source, drawn, { measureLabel: measurer });
            // Refinement clones maps and changes annotations. Layout candidates
            // have their own fixed geometry, even when annotations also move.
            const geometry = (map: typeof original) =>
              JSON.stringify([
                map.nodes,
                map.lanes,
                map.frames,
                map.viewBox,
                Object.values(map.edges).map((edge) => edge.path),
              ]);
            const presentation = () =>
              getComputedStyle(
                player.root.querySelector("[data-map-edge-labels]")!,
              ).visibility === "hidden"
                ? "panel"
                : geometry(player.map) === geometry(original)
                  ? "wide"
                  : "narrow";
            const selected = presentation();
            // Check every scenario's geometry, excluding only arrow labels
            // hidden by the panel presentation. Keep lines and step numbers.
            const presented = structuredClone(drawn);
            if (selected === "panel")
              for (const edge of Object.values(presented.edges))
                delete edge.label;
            const presentationReport = check(source, presented, {
              measureLabel: measurer,
            });
            const mismatches: string[] = [];
            for (const [scenario, story] of drawn.scenarios.entries()) {
              player.dispatch({ type: "mode", mode: "step" });
              player.dispatch({ type: "scenario", index: scenario });
              for (const step of [...story.steps.keys(), "all"]) {
                player.dispatch(
                  step === "all"
                    ? { type: "mode", mode: "all" }
                    : { type: "go", step },
                );
                const frame = derive(drawn, player.state);
                const badges = [
                  ...player.root.querySelectorAll(".badge circle"),
                ].map((e) => [
                  Number(e.getAttribute("cx")),
                  Number(e.getAttribute("cy")),
                ]);
                if (
                  JSON.stringify(badges) !==
                  JSON.stringify(frame.badges.map((b) => [b.x, b.y]))
                )
                  mismatches.push(`${scenario}:${step}:badges`);
                for (const label of player.root.querySelectorAll(".etext")) {
                  const at = drawn.edges[label.dataset.edge].label.at;
                  if (
                    +label.getAttribute("x") !== at[0] ||
                    +label.getAttribute("y") !== at[1]
                  )
                    mismatches.push(`${scenario}:${step}:label`);
                }
                if (
                  JSON.stringify(
                    check(source, player.map, { measureLabel: measurer }),
                  ) !== JSON.stringify(report)
                )
                  mismatches.push(`${scenario}:${step}:report`);
                if (presentation() !== selected)
                  mismatches.push(`${scenario}:${step}:presentation`);
              }
            }
            return {
              drawn,
              report,
              presentation: selected,
              candidate: await pending.at(-1),
              requested: pending.length > 0,
              presentationReport,
              mismatches,
              arrowFill: getComputedStyle(
                player.root.querySelector(".edge path")!,
              ).fill,
            };
          },
          { source, original },
        );
        expect(result.drawn.measurement?.name).toBe("dom");
        expect(result.mismatches).toEqual([]);
        expect(result.arrowFill).toBe("none");
        await expectPageSize(page);
        expect(result.presentationReport.hard).toBe(0);
        if (name === "side-hints" && variant.startsWith("elk")) {
          const holds = result.report.constraints.map((hint) => hint.holds);
          expect(holds).toEqual([true, true, true, true]);
        }
        if (width === 1280) {
          // The two-column page cannot fit Dagre coffee (806 px) or
          // the agent without ELK scenario intent (663 px at 16 px text).
          const overflow =
            (name === "coffee" && variant.startsWith("dagre")) ||
            (name === "agent" && variant === "elk-plain");
          if (overflow) expect(result.requested).toBe(true);
          const expected =
            overflow && result.presentation === "narrow"
              ? result.candidate
              : original;
          expect(expected).toBeDefined();
          for (const field of ["nodes", "lanes", "frames", "viewBox"] as const)
            expect(result.drawn[field]).toEqual(expected![field]);
        }
        const defects = describeDefects(result.report).map((line) =>
          line.replace(/ \([^)]* em\)$/, ""),
        );
        const evidence = {
          viewport: width,
          report: result.report,
          presentation: result.presentation,
          presentationReport: result.presentationReport,
          presentationDefects: describeDefects(result.presentationReport),
          measurement: result.drawn.measurement,
          defects,
          serverHard: check(source, original).hard,
          moved: Object.keys(original.edges).flatMap((id) => {
            const a = original.edges[id],
              b = result.drawn.edges[id];
            return [
              ...(JSON.stringify(a.label?.at) !== JSON.stringify(b.label?.at)
                ? [`label:${id}`]
                : []),
              ...(JSON.stringify(a.badge) !== JSON.stringify(b.badge)
                ? [`step:${id}`]
                : []),
            ];
          }),
        };
        for (const [scenario, story] of original.scenarios.entries())
          for (const [index, badge] of (story.repeatBadges ?? []).entries())
            if (
              JSON.stringify(badge.at) !==
              JSON.stringify(
                result.drawn.scenarios[scenario].repeatBadges![index].at,
              )
            )
              evidence.moved.push(`repeat:${scenario}:${badge.step}`);
        await info.attach("font-report", {
          body: JSON.stringify(evidence, null, 2),
          contentType: "application/json",
        });
        if (process.env.FONT_EVIDENCE_DIR) {
          mkdirSync(process.env.FONT_EVIDENCE_DIR, { recursive: true });
          writeFileSync(
            `${process.env.FONT_EVIDENCE_DIR}/${info.project.name}-${name}-${variant}-${width}.json`,
            JSON.stringify(evidence, null, 2) + "\n",
          );
        }
        // Layout intent may change geometry. At narrow widths, raw reports
        // include hidden arrow labels and are evidence, not acceptance criteria.
        // The presentation report above checks everything the reader sees.
        expect(evidence.serverHard).toBe(0);
        if (width === 1280) expect(result.report.hard).toBe(0);
      });
