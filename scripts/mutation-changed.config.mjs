import baseline from "../stryker.config.json" with { type: "json" };

export default {
  ...baseline,
  mutate: JSON.parse(process.env.MUTATION_FILES),
  incremental: true,
  incrementalFile: ".cache/mutation/incremental.json",
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  htmlReporter: { fileName: "reports/mutation/mutation.html" },
};
