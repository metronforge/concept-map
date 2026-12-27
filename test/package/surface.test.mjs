import ts from "typescript";
import { test } from "node:test";
import assert from "node:assert/strict";
import pkg from "../../package.json" with { type: "json" };
const entries = Object.entries(pkg.exports).filter(([, entry]) => entry.types);
const program = ts.createProgram(
  [...entries.map(([, entry]) => entry.types), "test/package/shapes.ts"],
  {
    module: ts.ModuleKind.NodeNext,
    target: ts.ScriptTarget.ES2023,
    strict: true,
    skipLibCheck: true,
    types: [],
    noEmit: true,
  },
);
const checker = program.getTypeChecker();
function symbols(entry) {
  const source = program.getSourceFile(entry.types);
  return checker.getExportsOfModule(checker.getSymbolAtLocation(source));
}
const expected = {
  ".": "Action FigureOptions Frame Mode PlayerState ResolvedMap ResolvedMapSchema SourceMap SourceMapSchema UiStrings derive initialState mapSchema renderConcepts renderDeeper renderFigure renderPanelParts renderSvg sourceMapSchema statusText",
  "./layout":
    "Band CertificateRow CheckOptions ConstraintVerdict Contact EngineFailedError Heading HeadingFinding LabelMeasurer LabelSize LabelStyle LayoutBox LayoutBudgetError LayoutDefectsError LayoutEdge LayoutEngine LayoutError LayoutGraph LayoutLane LayoutNode LayoutOptions LayoutPoint LayoutReport LayoutResult LayoutRoute Measurer NodeOverlap NodeTextMeasurement NodeTextMeasurer NodeTextOverflow NodeTextVariant ResultRejectedError RouteDefect SameRankContradictionData SameRankContradictionError SameRankHint SameRankRoutingData SameRankRoutingError SharedSegment StatedCertificate StatedHint StatedProofSource StatedRelationsData StatedRelationsError Strength TextMeasurement UnsupportedConstraintsError UnsupportedHint check checkHeadings checkNodeText describeDefects fontTableMeasurer isEngineFailedError isLayoutBudgetError isLayoutDefectsError isLayoutError isResultRejectedError isSameRankContradictionError isSameRankRoutingError isStatedRelationsError isUnsupportedConstraintsError labelsInPanel layout layoutNarrow nodeTextBounds refine validateReferences",
  "./layout/dagre": "dagreEngine",
  "./layout/elk": "elkEngine",
  "./layout/browser":
    "createDomMeasurer createHeadingMeasurer createNodeTextMeasurer domMeasurer",
  "./dom": "MapPlayer MountOptions connectConcepts mount",
  "./element": "ConceptMapElement MapInput MapLayout MapNarrowLayout",
  "./timeline": "Moment Timeline TimelineOptions timeline",
  "./trace": "recorder",
  "./color":
    "ColorDefect ColorError ColorReport ContrastMetric PairMetric Palette PaletteOptions Theme Vision checkColors palette",
  "./dsl":
    "ArrowDecl Assignment BinaryOp Change DefineDecl DslError DslErrorOptions DslModelError DslScenarioError DslSyntaxError EndDecl EntityDecl ErrorCode ErrorContext Expr FileAst FlatScenario FlatStep IconDecl InstanceDecl Lane LookDecl OpDecl Order OrderItem Outcome Parallel Param PlaceDecl Program Property Relation Repeat ScenarioDecl ScenarioItem ShowPath Span State Step StepTrace Trace TypeRef UseDecl Val ValueDecl ValueDef errorCodes isDslError loadProgram parse print runAll runScenario toSourceMap",
  "./playwright": "ReporterOptions default recordRequests",
};
test("the built entries export exactly the reviewed names", async (t) => {
  assert.deepEqual(
    entries.map(([path]) => path),
    Object.keys(expected),
  );
  // Registration is the only browser action during module evaluation.
  t.after(() => {
    delete globalThis.HTMLElement;
    delete globalThis.customElements;
  });
  globalThis.HTMLElement = class {};
  globalThis.customElements = { get: () => undefined, define() {} };
  for (const [path, entry] of entries) {
    const exports = symbols(entry);
    const declared = exports.map((symbol) => symbol.name).sort();
    assert.deepEqual(declared, expected[path].split(" "), path);
    const actual = await import(
      new URL("../../" + entry.import, import.meta.url)
    );
    const values = exports.filter((symbol) => {
      const target =
        symbol.flags & ts.SymbolFlags.Alias
          ? checker.getAliasedSymbol(symbol)
          : symbol;
      return target.flags & ts.SymbolFlags.Value;
    });
    assert.deepEqual(
      Object.keys(actual).sort(),
      values.map((symbol) => symbol.name).sort(),
      path,
    );
  }
});
test("inline signatures agree both ways with the implementation types", () => {
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.equal(
    ts.formatDiagnostics(diagnostics, {
      ...ts.sys,
      getCanonicalFileName: (x) => x,
      getNewLine: () => "\n",
    }),
    "",
  );
});
