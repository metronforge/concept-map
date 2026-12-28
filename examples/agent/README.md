# Where is order 42?

A buyer asks an AI agent for a delivery update. In **Allowed**, the agent asks
for one order and gets the right answer. In **Blocked**, the host stops a
request for all orders before the tool runs. In **Failed check**, the tool
runs but returns order 24. The host records the mismatch so the agent can
ask for fresh data. All three runs use the same map.

- Two layers separate the model’s choices from the host’s checks.
- Node kinds use built-in icons, a custom check mark, a circle and a diamond.
- Two labelled exits show the policy decision.
- Each flow has a log and tracks `attempt` and `decision` as it plays.
- Dagre places nodes from top to bottom. The [right-angled example](right-angled.html) asks for
  `layout.routing: "right-angled"` with concept-map 1.4 or later.

The shapes need concept-map 1.1.0 or later.

<!-- x-release-please-start-version -->

```html
<link
  rel="stylesheet"
  href="https://esm.sh/@metronforge/concept-map@1.13.0/css"
/>
<concept-map src="./map.json" layout="dagre"></concept-map>
<script
  type="module"
  src="https://esm.sh/@metronforge/concept-map@1.13.0/element"
></script>
```

<!-- x-release-please-end -->
