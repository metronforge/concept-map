# Intermediate lanes: dagre, natural

## 0-1

Lane rectangles: {"runner":[0,0,843.25,426.6],"worker":[0,454.6,843.25,867.2000000000002],"browser":[0,1349.8000000000002,843.25,393],"app":[0,1770.8000000000002,843.25,72]}.

| Arrow           | Endpoint lanes        | Unspaced intermediate lanes/segments    | Spaced intermediate lanes/segments      |
| --------------- | --------------------- | --------------------------------------- | --------------------------------------- |
| cli_config      | ["runner","runner"]   | []                                      | []                                      |
| config_files    | ["runner","runner"]   | []                                      | []                                      |
| files_dispatch  | ["runner","runner"]   | []                                      | []                                      |
| dispatch_test   | ["runner","worker"]   | []                                      | []                                      |
| pw_browser      | ["worker","worker"]   | []                                      | []                                      |
| browser_ctx     | ["worker","worker"]   | []                                      | []                                      |
| ctx_page        | ["worker","worker"]   | []                                      | []                                      |
| pw_request      | ["worker","worker"]   | []                                      | []                                      |
| mk_browser      | ["worker","browser"]  | []                                      | []                                      |
| mk_ctx          | ["worker","browser"]  | []                                      | []                                      |
| mk_page         | ["worker","browser"]  | []                                      | []                                      |
| test_client     | ["worker","worker"]   | []                                      | []                                      |
| client_server   | ["worker","worker"]   | []                                      | []                                      |
| server_page     | ["worker","browser"]  | []                                      | []                                      |
| page_app        | ["browser","app"]     | []                                      | []                                      |
| server_app      | ["worker","app"]      | [{"lane":"browser","segments":[2,3,4]}] | [{"lane":"browser","segments":[2,3,4]}] |
| shared          | ["worker","browser"]  | []                                      | []                                      |
| cookie_page     | ["browser","browser"] | []                                      | []                                      |
| request_cookies | ["worker","worker"]   | []                                      | []                                      |

## 1-1

Lane rectangles: {"client":[0,0,359,847.6],"server":[0,875.6000000000001,359,397.20000000000005],"browser":[0,1300.8,359,172]}.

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

Lane rectangles: {"objects":[0,0,579.5,635.0000000000001]}.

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

Lane rectangles: {"page":[0,0,1273.318,184.6]}.

| Arrow   | Endpoint lanes  | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ------- | --------------- | ------------------------------------ | ---------------------------------- |
| mainDOM | ["page","page"] | []                                   | []                                 |
| belongs | ["page","page"] | []                                   | []                                 |
| globals | ["page","page"] | []                                   | []                                 |
| dom     | ["page","page"] | []                                   | []                                 |
| replace | ["page","page"] | []                                   | []                                 |

## 2-1

Lane rectangles: {"test":[0,0,603.5,72],"server":[0,100,603.5,909.2],"browser":[0,1037.2,603.5,72]}.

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

Lane rectangles: {"test":[0,0,519.5,297.2],"page":[0,325.2,519.5,297.2000000000001],"server":[0,650.4000000000001,519.5,184.60000000000002],"child":[0,863.0000000000002,519.5,72]}.

| Arrow  | Endpoint lanes      | Unspaced intermediate lanes/segments     | Spaced intermediate lanes/segments       |
| ------ | ------------------- | ---------------------------------------- | ---------------------------------------- |
| stores | ["test","test"]     | []                                       | []                                       |
| sends  | ["test","test"]     | []                                       | []                                       |
| runs   | ["test","page"]     | []                                       | []                                       |
| filter | ["page","page"]     | []                                       | []                                       |
| first  | ["page","page"]     | []                                       | []                                       |
| inner  | ["page","page"]     | []                                       | []                                       |
| inside | ["page","page"]     | []                                       | []                                       |
| find   | ["test","server"]   | [{"lane":"page","segments":[0,1,2,3,4]}] | [{"lane":"page","segments":[0,1,2,3,4]}] |
| enter  | ["server","server"] | []                                       | []                                       |
| rest   | ["server","child"]  | []                                       | []                                       |

## 2-3

Lane rectangles: {"test":[0,0,471.1235,72],"server":[0,100,471.1235,72],"page":[0,200,471.1235,847.6000000000001],"continuation":[0,1075.6000000000001,471.1235,72],"browser":[0,1175.6000000000001,471.1235,72]}.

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

Lane rectangles: {"test":[0,0,519.9324999999999,72],"server":[0,100,519.9324999999999,297.20000000000005],"page":[0,425.20000000000005,519.9324999999999,184.60000000000014],"browser":[0,637.8000000000002,519.9324999999999,72],"events":[0,737.8000000000002,519.9324999999999,184.60000000000002],"result":[0,950.4000000000002,519.9324999999999,184.5999999999998]}.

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

Lane rectangles: {"test":[0,0,477.5,72],"server":[0,100,477.5,522.4000000000001],"browser":[0,650.4000000000001,477.5,72],"app":[0,750.4000000000001,477.5,72]}.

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

Lane rectangles: {"test":[0,0,780.5125,522.4000000000001],"server":[0,550.4000000000001,780.5125,297.20000000000005],"browser":[0,875.6000000000001,780.5125,409.79999999999995],"app":[0,1313.4,780.5125,72]}.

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

Lane rectangles: {"client":[0,0,770,409.8],"browser":[0,437.8,770,522.4000000000001]}.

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

Lane rectangles: {"server":[0,0,1026,409.8],"client":[0,437.8,1026,184.59999999999997]}.

| Arrow | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ----- | ------------------- | ------------------------------------ | ---------------------------------- |
| mb    | ["server","server"] | []                                   | []                                 |
| bh    | ["server","server"] | []                                   | []                                 |
| hr    | ["server","server"] | []                                   | []                                 |
| ma    | ["server","client"] | []                                   | []                                 |
| mf    | ["server","client"] | []                                   | []                                 |

## 3-3

Lane rectangles: {"api":[0,0,1606.75,184.6],"fixture":[0,212.6,1606.75,184.6],"server":[0,425.2,1606.75,184.59999999999997]}.

| Arrow      | Endpoint lanes        | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ---------- | --------------------- | ------------------------------------ | ---------------------------------- |
| missing    | ["api","api"]         | []                                   | []                                 |
| hook       | ["fixture","fixture"] | []                                   | []                                 |
| releaseOne | ["server","server"]   | []                                   | []                                 |
| releaseAll | ["server","server"]   | []                                   | []                                 |

## 4-1

Lane rectangles: {"run":[0,0,334.4075,409.8],"phases":[0,437.8,334.4075,297.2000000000001],"cleanup":[0,763.0000000000001,334.4075,184.60000000000002]}.

| Arrow           | Endpoint lanes        | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| --------------- | --------------------- | ------------------------------------ | ---------------------------------- |
| config_ready    | ["run","run"]         | []                                   | []                                 |
| ready_global    | ["run","run"]         | []                                   | []                                 |
| global_setup    | ["run","phases"]      | []                                   | []                                 |
| setup_web       | ["phases","phases"]   | []                                   | []                                 |
| web_clean       | ["phases","phases"]   | []                                   | []                                 |
| clean_returned  | ["phases","cleanup"]  | []                                   | []                                 |
| returned_server | ["cleanup","cleanup"] | []                                   | []                                 |
| ready_server    | ["run","cleanup"]     | [{"lane":"phases","segments":[0]}]   | [{"lane":"phases","segments":[0]}] |
| probe_ready     | ["run","run"]         | []                                   | []                                 |

## 4-2

Lane rectangles: {"worker":[0,0,746,453.20000000000005],"validation":[0,481.20000000000005,746,212.60000000000002]}.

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

Lane rectangles: {"runner":[0,0,425.355,735],"worker":[0,763,425.355,271.9999999999999]}.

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

Lane rectangles: {"runner":[0,0,969.2655,509.8],"worker":[0,537.8,969.2655,409.79999999999995]}.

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

Lane rectangles: {"config":[0,0,1670.5,409.8],"worker":[0,437.8,1670.5,297.2]}.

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

Lane rectangles: {"worker":[0,0,708.4759999999999,409.8],"server":[0,437.8,708.4759999999999,184.60000000000008]}.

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

Lane rectangles: {"worker":[0,0,1479.4450000000002,184.6],"server":[0,212.6,1479.4450000000002,297.19999999999993],"page":[0,537.8,1479.4450000000002,72]}.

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

Lane rectangles: {"events":[0,0,649.5,72],"runner":[0,100,649.5,522.4000000000001]}.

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

Lane rectangles: {"client":[0,0,1157.5,297.2],"server":[0,325.2,1157.5,297.2],"page":[0,650.4,1157.5,72],"runner":[0,750.4,1157.5,184.60000000000002]}.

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

Lane rectangles: {"page":[0,0,1310,184.6],"server":[0,212.6,1310,184.6],"source":[0,425.2,1310,297.2]}.

| Arrow | Endpoint lanes      | Unspaced intermediate lanes/segments | Spaced intermediate lanes/segments |
| ----- | ------------------- | ------------------------------------ | ---------------------------------- |
| check | ["page","page"]     | []                                   | []                                 |
| fill  | ["page","page"]     | []                                   | []                                 |
| merge | ["server","server"] | []                                   | []                                 |
| calls | ["server","source"] | []                                   | []                                 |
