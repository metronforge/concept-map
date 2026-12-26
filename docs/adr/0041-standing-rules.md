# 0041. Standing rules for a process

Status: accepted by the author on 26 Dec 2026. Issue #549.

Kitchen accepts a pan and fryer on the same burner. Recommend `rule oneVesselPerBurner = pan.on == none or fryer.on == none or pan.on != fryer.on`. The empty checks allow both vessels to be off the burners.

An alternative is `invariant "One vessel per burner" { pan.on == none or fryer.on == none or pan.on != fryer.on }`. A readable rule name and the existing expression syntax are enough. Start with named instances and leave type-wide quantifiers for a separate decision.

Check rules from the main and imported files at each scenario's start and after each complete step. The effects inside a step are one operation. Report the rule, scenario, step and observed values. Leave passing rules out of the map, and keep deliberate violations as failing test scenarios for now. A pass describes only the runs checked.
