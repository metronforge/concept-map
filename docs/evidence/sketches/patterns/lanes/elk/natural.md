# Intermediate lanes: elk, natural

## 0-1

Lane rectangles: {"runner":[0,-12,899,372],"worker":[0,388,899,428],"browser":[0,844,899,172],"app":[0,1044,899,72]}.

| Arrow           | Endpoint lanes        | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments  |
| --------------- | --------------------- | ------------------------------------ | ----------------------------------- |
| cli_config      | ["runner","runner"]   | []                                   | []                                  |
| config_files    | ["runner","runner"]   | []                                   | []                                  |
| files_dispatch  | ["runner","runner"]   | []                                   | []                                  |
| dispatch_test   | ["runner","worker"]   | []                                   | []                                  |
| pw_browser      | ["worker","worker"]   | []                                   | []                                  |
| browser_ctx     | ["worker","worker"]   | []                                   | []                                  |
| ctx_page        | ["worker","worker"]   | []                                   | []                                  |
| pw_request      | ["worker","worker"]   | []                                   | []                                  |
| mk_browser      | ["worker","browser"]  | []                                   | []                                  |
| mk_ctx          | ["worker","browser"]  | []                                   | []                                  |
| mk_page         | ["worker","browser"]  | []                                   | []                                  |
| test_client     | ["worker","worker"]   | []                                   | []                                  |
| client_server   | ["worker","worker"]   | []                                   | []                                  |
| server_page     | ["worker","browser"]  | []                                   | []                                  |
| page_app        | ["browser","app"]     | []                                   | []                                  |
| server_app      | ["worker","app"]      | [{"lane":"browser","segments":[0]}]  | [{"lane":"browser","segments":[0]}] |
| shared          | ["worker","browser"]  | []                                   | []                                  |
| cookie_page     | ["browser","browser"] | []                                   | []                                  |
| request_cookies | ["worker","worker"]   | []                                   | []                                  |

## 1-1

Lane rectangles: {"client":[0,-12,525.5,372],"server":[0,388,525.5,172],"browser":[0,588,525.5,172]}.

| Arrow         | Endpoint lanes        | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ------------- | --------------------- | ------------------------------------ | ---------------------------------- |
| request       | ["client","client"]   | []                                   | []                                 |
| dispatch      | ["client","server"]   | []                                   | []                                 |
| input         | ["server","browser"]  | []                                   | []                                 |
| browserReply  | ["browser","browser"] | []                                   | []                                 |
| browserReturn | ["browser","server"]  | []                                   | []                                 |
| response      | ["server","server"]   | []                                   | []                                 |
| return        | ["server","client"]   | []                                   | []                                 |
| match         | ["client","client"]   | []                                   | []                                 |
| prefix        | ["client","client"]   | []                                   | []                                 |

## 1-2

Lane rectangles: {"objects":[0,-12,499.605,1001.8000000000001]}.

| Arrow    | Endpoint lanes        | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| -------- | --------------------- | ------------------------------------ | ---------------------------------- |
| browserA | ["objects","objects"] | []                                   | []                                 |
| contextA | ["objects","objects"] | []                                   | []                                 |
| pageA    | ["objects","objects"] | []                                   | []                                 |
| mainA    | ["objects","objects"] | []                                   | []                                 |
| childA   | ["objects","objects"] | []                                   | []                                 |
| browserB | ["objects","objects"] | []                                   | []                                 |
| contextB | ["objects","objects"] | []                                   | []                                 |
| pageB    | ["objects","objects"] | []                                   | []                                 |
| mainB    | ["objects","objects"] | []                                   | []                                 |
| childB   | ["objects","objects"] | []                                   | []                                 |
| owns     | ["objects","objects"] | []                                   | []                                 |
| closed   | ["objects","objects"] | []                                   | []                                 |

## 1-3

Lane rectangles: {"page":[0,-12,567.4939999999999,548.6]}.

| Arrow   | Endpoint lanes  | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ------- | --------------- | ------------------------------------ | ---------------------------------- |
| mainDOM | ["page","page"] | []                                   | []                                 |
| belongs | ["page","page"] | []                                   | []                                 |
| globals | ["page","page"] | []                                   | []                                 |
| dom     | ["page","page"] | []                                   | []                                 |
| replace | ["page","page"] | []                                   | []                                 |

## 2-1

Lane rectangles: {"test":[0,-12,583.5,72],"server":[0,88,583.5,1098],"browser":[0,1214,583.5,72]}.

| Arrow           | Endpoint lanes       | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| --------------- | -------------------- | ------------------------------------ | ---------------------------------- |
| call_resolve    | ["test","server"]    | []                                   | []                                 |
| resolve_strict  | ["server","server"]  | []                                   | []                                 |
| resolve_inner   | ["server","server"]  | []                                   | []                                 |
| detached        | ["server","server"]  | []                                   | []                                 |
| stable_visible  | ["server","server"]  | []                                   | []                                 |
| visible_enabled | ["server","server"]  | []                                   | []                                 |
| scroll_hit      | ["server","server"]  | []                                   | []                                 |
| hit_click       | ["server","server"]  | []                                   | []                                 |
| click_mouse     | ["server","browser"] | []                                   | []                                 |
| hit_retry       | ["server","server"]  | []                                   | []                                 |
| retry_stable    | ["server","server"]  | []                                   | []                                 |
| enabled_inert   | ["server","server"]  | []                                   | []                                 |
| inert_scroll    | ["server","server"]  | []                                   | []                                 |

## 2-2

Lane rectangles: {"test":[0,-12,381.5,425.20000000000005],"page":[0,517.8000000000001,381.5,425.20000000000005],"server":[0,971.0000000000001,381.5,248.5999999999998],"child":[0,1324.1999999999998,381.5,72]}.

| Arrow  | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments   |
| ------ | ------------------- | ------------------------------------ | ------------------------------------ |
| stores | ["test","test"]     | []                                   | []                                   |
| sends  | ["test","test"]     | []                                   | []                                   |
| runs   | ["test","page"]     | []                                   | []                                   |
| filter | ["page","page"]     | []                                   | []                                   |
| first  | ["page","page"]     | []                                   | []                                   |
| inner  | ["page","page"]     | []                                   | []                                   |
| inside | ["page","page"]     | []                                   | []                                   |
| find   | ["test","server"]   | [{"lane":"page","segments":[2,3,4]}] | [{"lane":"page","segments":[2,3,4]}] |
| enter  | ["server","server"] | []                                   | []                                   |
| rest   | ["server","child"]  | []                                   | []                                   |

## 2-3

Lane rectangles: {"test":[0,-12,605.5,72],"server":[0,164.6,605.5,72],"page":[0,341.20000000000005,605.5,1231.6],"continuation":[0,1600.8,605.5,72],"browser":[0,1700.8,605.5,72]}.

| Arrow         | Endpoint lanes          | Unspaced intermediate lanes/segments     | Spaced intermediate lanes/segments       |
| ------------- | ----------------------- | ---------------------------------------- | ---------------------------------------- |
| request       | ["test","server"]       | []                                       | []                                       |
| check         | ["server","page"]       | []                                       | []                                       |
| measure       | ["page","page"]         | []                                       | []                                       |
| first         | ["page","page"]         | []                                       | []                                       |
| next          | ["page","page"]         | []                                       | []                                       |
| equal         | ["page","page"]         | []                                       | []                                       |
| changed       | ["page","page"]         | []                                       | []                                       |
| reached       | ["page","page"]         | []                                       | []                                       |
| then          | ["page","page"]         | []                                       | []                                       |
| click         | ["page","continuation"] | []                                       | []                                       |
| retry         | ["page","server"]       | []                                       | []                                       |
| fresh         | ["server","page"]       | []                                       | []                                       |
| nextframe     | ["browser","page"]      | [{"lane":"continuation","segments":[0]}] | [{"lane":"continuation","segments":[0]}] |
| enabled_inert | ["page","page"]         | []                                       | []                                       |

## 2-4

Lane rectangles: {"test":[0,-12,405,72],"server":[0,164.6,405,425.20000000000005],"page":[0,694.4000000000001,405,248.60000000000002],"browser":[0,1047.6000000000001,405,72],"events":[0,1224.2,405,248.5999999999999],"result":[0,1500.8,405,248.5999999999999]}.

| Arrow   | Endpoint lanes       | Unspaced intermediate lanes/segments                                                                | Spaced intermediate lanes/segments                                                                  |
| ------- | -------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| request | ["test","server"]    | []                                                                                                  | []                                                                                                  |
| point   | ["server","server"]  | []                                                                                                  | []                                                                                                  |
| frames  | ["server","server"]  | []                                                                                                  | []                                                                                                  |
| pre     | ["server","page"]    | []                                                                                                  | []                                                                                                  |
| install | ["page","page"]      | []                                                                                                  | []                                                                                                  |
| input   | ["page","browser"]   | []                                                                                                  | []                                                                                                  |
| event   | ["browser","events"] | []                                                                                                  | []                                                                                                  |
| miss    | ["events","events"]  | []                                                                                                  | []                                                                                                  |
| collect | ["events","result"]  | []                                                                                                  | []                                                                                                  |
| blocked | ["events","result"]  | []                                                                                                  | []                                                                                                  |
| retry   | ["result","result"]  | []                                                                                                  | []                                                                                                  |
| again   | ["result","server"]  | [{"lane":"page","segments":[0]},{"lane":"browser","segments":[0]},{"lane":"events","segments":[0]}] | [{"lane":"page","segments":[0]},{"lane":"browser","segments":[0]},{"lane":"events","segments":[0]}] |

## 2-5

Lane rectangles: {"test":[0,-12,587.5,72],"server":[0,164.6,587.5,778.4000000000001],"browser":[0,1047.6000000000001,587.5,72],"app":[0,1224.2,587.5,72]}.

| Arrow    | Endpoint lanes       | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| -------- | -------------------- | ------------------------------------ | ---------------------------------- |
| request  | ["test","server"]    | []                                   | []                                 |
| skips    | ["server","server"]  | []                                   | []                                 |
| scroll   | ["server","server"]  | []                                   | []                                 |
| hidden   | ["server","server"]  | []                                   | []                                 |
| point    | ["server","server"]  | []                                   | []                                 |
| outside  | ["server","server"]  | []                                   | []                                 |
| force    | ["server","server"]  | []                                   | []                                 |
| input    | ["server","browser"] | []                                   | []                                 |
| receives | ["browser","app"]    | []                                   | []                                 |

## 2-6

Lane rectangles: {"test":[0,-12,536.5,448.6],"server":[0,464.6,536.5,72],"browser":[0,641.2,536.5,601.8],"app":[0,1347.6,536.5,72]}.

| Arrow    | Endpoint lanes        | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| -------- | --------------------- | ------------------------------------ | ---------------------------------- |
| enable   | ["test","server"]     | []                                   | []                                 |
| skip     | ["test","server"]     | []                                   | []                                 |
| input    | ["server","browser"]  | []                                   | []                                 |
| request  | ["browser","browser"] | []                                   | []                                 |
| commit   | ["browser","browser"] | []                                   | []                                 |
| load     | ["browser","browser"] | []                                   | []                                 |
| content  | ["browser","app"]     | []                                   | []                                 |
| release  | ["browser","server"]  | []                                   | []                                 |
| accept   | ["test","test"]       | []                                   | []                                 |
| ignores  | ["server","browser"]  | []                                   | []                                 |
| listens  | ["test","test"]       | []                                   | []                                 |
| url_load | ["test","browser"]    | [{"lane":"server","segments":[2]}]   | [{"lane":"server","segments":[2]}] |

## 3-1

Lane rectangles: {"client":[0,-12,641.2470000000001,625.2],"browser":[0,641.2,641.2470000000001,172]}.

| Arrow | Endpoint lanes       | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ----- | -------------------- | ------------------------------------ | ---------------------------------- |
| ba    | ["client","client"]  | []                                   | []                                 |
| ad    | ["client","client"]  | []                                   | []                                 |
| dc    | ["client","client"]  | []                                   | []                                 |
| bo    | ["client","client"]  | []                                   | []                                 |
| cn    | ["client","browser"] | []                                   | []                                 |
| cr    | ["client","browser"] | []                                   | []                                 |
| df    | ["client","browser"] | []                                   | []                                 |

## 3-2

Lane rectangles: {"server":[0,-12,739,625.2],"client":[0,641.2,739,72]}.

| Arrow | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ----- | ------------------- | ------------------------------------ | ---------------------------------- |
| mb    | ["server","server"] | []                                   | []                                 |
| bh    | ["server","server"] | []                                   | []                                 |
| hr    | ["server","server"] | []                                   | []                                 |
| ma    | ["server","client"] | []                                   | []                                 |
| mf    | ["server","client"] | []                                   | []                                 |

## 3-3

Lane rectangles: {"api":[0,-12,1049.5,348.6],"fixture":[0,364.6,1049.5,248.60000000000002],"server":[0,641.2,1049.5,248.60000000000002]}.

| Arrow      | Endpoint lanes        | Unspaced intermediate lanes/segments    | Spaced intermediate lanes/segments      |
| ---------- | --------------------- | --------------------------------------- | --------------------------------------- |
| missing    | ["api","api"]         | []                                      | []                                      |
| hook       | ["fixture","fixture"] | []                                      | []                                      |
| releaseOne | ["server","server"]   | [{"lane":"fixture","segments":[0,1,2]}] | [{"lane":"fixture","segments":[0,1,2]}] |
| releaseAll | ["server","server"]   | []                                      | []                                      |

## 4-1

Lane rectangles: {"run":[0,-12,385,601.8000000000001],"phases":[0,694.4000000000001,385,425.20000000000005],"cleanup":[0,1224.2,385,248.5999999999999]}.

| Arrow           | Endpoint lanes        | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| --------------- | --------------------- | ------------------------------------ | ---------------------------------- |
| config_ready    | ["run","run"]         | []                                   | []                                 |
| ready_global    | ["run","run"]         | []                                   | []                                 |
| global_setup    | ["run","phases"]      | []                                   | []                                 |
| setup_web       | ["phases","phases"]   | []                                   | []                                 |
| web_clean       | ["phases","phases"]   | []                                   | []                                 |
| clean_returned  | ["phases","cleanup"]  | []                                   | []                                 |
| returned_server | ["cleanup","cleanup"] | []                                   | []                                 |
| ready_server    | ["run","cleanup"]     | [{"lane":"phases","segments":[2]}]   | [{"lane":"phases","segments":[2]}] |
| probe_ready     | ["run","run"]         | []                                   | []                                 |

## 4-2

Lane rectangles: {"worker":[0,-12,402,762],"validation":[0,778,402,200]}.

| Arrow          | Endpoint lanes              | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| -------------- | --------------------------- | ------------------------------------ | ---------------------------------- |
| bc             | ["worker","worker"]         | []                                   | []                                 |
| cp             | ["worker","worker"]         | []                                   | []                                 |
| pt             | ["worker","worker"]         | []                                   | []                                 |
| tt             | ["worker","worker"]         | []                                   | []                                 |
| at             | ["worker","worker"]         | []                                   | []                                 |
| testTodo       | ["worker","worker"]         | []                                   | []                                 |
| todoPage       | ["worker","worker"]         | []                                   | []                                 |
| pageContext    | ["worker","worker"]         | []                                   | []                                 |
| contextBrowser | ["worker","worker"]         | []                                   | []                                 |
| testAccount    | ["worker","worker"]         | []                                   | []                                 |
| scope          | ["validation","validation"] | []                                   | []                                 |

## 4-3

Lane rectangles: {"runner":[0,-12,398,1025.2],"worker":[0,1117.8,398,272]}.

| Arrow         | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ------------- | ------------------- | ------------------------------------ | ---------------------------------- |
| select        | ["runner","runner"] | []                                   | []                                 |
| parallel      | ["runner","runner"] | []                                   | []                                 |
| serial        | ["runner","runner"] | []                                   | []                                 |
| hooks         | ["runner","runner"] | []                                   | []                                 |
| shard         | ["runner","runner"] | []                                   | []                                 |
| parallelShard | ["runner","runner"] | []                                   | []                                 |
| dispatch      | ["runner","runner"] | []                                   | []                                 |
| limit         | ["runner","runner"] | []                                   | []                                 |
| reuse         | ["runner","runner"] | []                                   | []                                 |
| run           | ["runner","worker"] | []                                   | []                                 |
| replace       | ["runner","worker"] | []                                   | []                                 |
| next          | ["worker","worker"] | []                                   | []                                 |
| last          | ["worker","worker"] | []                                   | []                                 |

## 4-4

Lane rectangles: {"runner":[0,-12,677.5,448.6],"worker":[0,464.6,677.5,431.20000000000005]}.

| Arrow            | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ---------------- | ------------------- | ------------------------------------ | ---------------------------------- |
| first_failed     | ["worker","worker"] | []                                   | []                                 |
| failed_later     | ["worker","worker"] | []                                   | []                                 |
| failed_stop      | ["worker","worker"] | []                                   | []                                 |
| stop_budget      | ["worker","runner"] | []                                   | []                                 |
| budget_dispatch  | ["runner","runner"] | []                                   | []                                 |
| budget_collect   | ["runner","runner"] | []                                   | []                                 |
| collect_dispatch | ["runner","runner"] | []                                   | []                                 |
| dispatch_fresh   | ["runner","worker"] | []                                   | []                                 |
| fresh_retry      | ["worker","worker"] | []                                   | []                                 |
| retry_outcome    | ["worker","runner"] | []                                   | []                                 |
| copies_dispatch  | ["runner","runner"] | []                                   | []                                 |
| later_stop       | ["worker","worker"] | []                                   | []                                 |

## 4-5

Lane rectangles: {"config":[0,-12,1496.5,601.8000000000001],"worker":[0,617.8000000000001,1496.5,425.19999999999993]}.

| Arrow           | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| --------------- | ------------------- | ------------------------------------ | ---------------------------------- |
| default_config  | ["config","config"] | []                                   | []                                 |
| config_describe | ["config","config"] | []                                   | []                                 |
| describe_reset  | ["config","config"] | []                                   | []                                 |
| reset_config    | ["config","config"] | []                                   | []                                 |
| function_value  | ["worker","worker"] | []                                   | []                                 |
| worker_test     | ["worker","worker"] | []                                   | []                                 |
| test_requested  | ["worker","worker"] | []                                   | []                                 |
| hooks_teardown  | ["worker","worker"] | []                                   | []                                 |

## 4-6

Lane rectangles: {"worker":[0,-12,550.5,648.6],"server":[0,664.6,550.5,248.60000000000002]}.

| Arrow            | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ---------------- | ------------------- | ------------------------------------ | ---------------------------------- |
| test_setup       | ["worker","worker"] | []                                   | []                                 |
| setup_body       | ["worker","worker"] | []                                   | []                                 |
| test_elapsed     | ["worker","worker"] | []                                   | []                                 |
| elapsed_body     | ["worker","worker"] | []                                   | []                                 |
| fixture_setup    | ["worker","worker"] | []                                   | []                                 |
| own_body         | ["worker","worker"] | []                                   | []                                 |
| body_after       | ["worker","worker"] | []                                   | []                                 |
| fixture_teardown | ["worker","worker"] | []                                   | []                                 |
| after_teardown   | ["worker","worker"] | []                                   | []                                 |
| body_action      | ["worker","server"] | []                                   | []                                 |
| action_expired   | ["server","server"] | []                                   | []                                 |

## 5-1

Lane rectangles: {"worker":[0,-12,552.5,772],"server":[0,788,552.5,72],"page":[0,964.6,552.5,71.99999999999989]}.

| Arrow        | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ------------ | ------------------- | ------------------------------------ | ---------------------------------- |
| value        | ["worker","worker"] | []                                   | []                                 |
| pollRetry    | ["worker","worker"] | []                                   | []                                 |
| throws       | ["worker","worker"] | []                                   | []                                 |
| blockRetry   | ["worker","worker"] | []                                   | []                                 |
| deadline     | ["worker","worker"] | []                                   | []                                 |
| record       | ["worker","worker"] | []                                   | []                                 |
| injected     | ["server","page"]   | []                                   | []                                 |
| locatorRetry | ["page","server"]   | []                                   | []                                 |
| match        | ["page","server"]   | []                                   | []                                 |

## 5-2

Lane rectangles: {"events":[0,-12,552,72],"runner":[0,164.6,552,925.2000000000002]}.

| Arrow    | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| -------- | ------------------- | ------------------------------------ | ---------------------------------- |
| toList   | ["events","runner"] | []                                   | []                                 |
| toBlob   | ["events","runner"] | []                                   | []                                 |
| caught   | ["runner","runner"] | []                                   | []                                 |
| save     | ["runner","runner"] | []                                   | []                                 |
| include  | ["runner","runner"] | []                                   | []                                 |
| patchIds | ["runner","runner"] | []                                   | []                                 |
| offset   | ["runner","runner"] | []                                   | []                                 |
| dispatch | ["runner","runner"] | []                                   | []                                 |
| pass     | ["runner","runner"] | []                                   | []                                 |
| fail     | ["runner","runner"] | []                                   | []                                 |

## 6-1

Lane rectangles: {"client":[0,-12,738,72],"server":[0,164.6,738,248.60000000000005],"page":[0,441.20000000000005,738,72],"runner":[0,541.2,738,248.60000000000002]}.

| Arrow     | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| --------- | ------------------- | ------------------------------------ | ---------------------------------- |
| start     | ["client","server"] | []                                   | []                                 |
| calls     | ["server","server"] | []                                   | []                                 |
| save      | ["server","client"] | []                                   | []                                 |
| dom       | ["server","page"]   | []                                   | []                                 |
| screen    | ["server","page"]   | []                                   | []                                 |
| resources | ["server","server"] | []                                   | []                                 |
| result    | ["runner","runner"] | []                                   | []                                 |

## 6-2

Lane rectangles: {"page":[0,-12,718.5,248.6],"server":[0,264.6,718.5,272],"source":[0,564.6,718.5,172]}.

| Arrow | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ----- | ------------------- | ------------------------------------ | ---------------------------------- |
| check | ["page","page"]     | []                                   | []                                 |
| fill  | ["page","page"]     | []                                   | []                                 |
| merge | ["server","server"] | []                                   | []                                 |
| calls | ["server","source"] | []                                   | []                                 |
