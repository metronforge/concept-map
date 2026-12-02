# Unique opaque colour pairs and hues

One row per context family, theme, pair kind and unordered layer colour pair (accent remains second). Occurrences count role pairs across all reports in that family/theme. Distinct layer IDs with equal colours remain one colour-pair row. Hues are normal-vision OKLCH degrees, informational only; hue alone cannot explain separation because lightness and chroma also differ. Classification uses unrounded distances.

| Context                          | Kind         | First   | Second  | First hue | Second hue | Normal ΔE   | Worst ΔE    | Worst model  | Result | Occurrences |
| -------------------------------- | ------------ | ------- | ------- | --------- | ---------- | ----------- | ----------- | ------------ | ------ | ----------- |
| book dark                        | layer–accent | #6cc2bb | #f08a3c | 188.7     | 54.5       | 0.222190698 | 0.151465041 | deuteranopia | pass   | 1           |
| book dark                        | layer–accent | #79b3e6 | #f08a3c | 246.1     | 54.5       | 0.248100491 | 0.222166801 | protanopia   | pass   | 15          |
| book dark                        | layer–accent | #8cc47f | #f08a3c | 139.8     | 54.5       | 0.185299957 | 0.069503884 | deuteranopia | pass   | 16          |
| book dark                        | layer–accent | #a3adba | #f08a3c | 254.9     | 54.5       | 0.174311115 | 0.153691706 | deuteranopia | pass   | 11          |
| book dark                        | layer–accent | #a99ae0 | #f08a3c | 293.6     | 54.5       | 0.222767210 | 0.181138471 | tritanopia   | pass   | 11          |
| book dark                        | layer–accent | #d6b45a | #f08a3c | 88.8      | 54.5       | 0.101219828 | 0.049296862 | deuteranopia | advice | 10          |
| book dark                        | layer–accent | #d895cc | #f08a3c | 333.1     | 54.5       | 0.174804748 | 0.093873249 | tritanopia   | pass   | 10          |
| book dark                        | layer–accent | #f27a6f | #f08a3c | 26.8      | 54.5       | 0.073996191 | 0.025724854 | tritanopia   | hard   | 8           |
| book dark                        | layer–layer  | #6cc2bb | #79b3e6 | 188.7     | 246.1      | 0.087660405 | 0.022498024 | tritanopia   | hard   | 1           |
| book dark                        | layer–layer  | #6cc2bb | #8cc47f | 188.7     | 139.8      | 0.085359615 | 0.055116411 | tritanopia   | advice | 1           |
| book dark                        | layer–layer  | #6cc2bb | #d6b45a | 188.7     | 88.8       | 0.156514943 | 0.123649704 | protanopia   | pass   | 1           |
| book dark                        | layer–layer  | #79b3e6 | #8cc47f | 246.1     | 139.8      | 0.167333959 | 0.058312299 | tritanopia   | advice | 14          |
| book dark                        | layer–layer  | #79b3e6 | #a3adba | 246.1     | 254.9      | 0.074164580 | 0.063809098 | protanopia   | pass   | 4           |
| book dark                        | layer–layer  | #79b3e6 | #a99ae0 | 246.1     | 293.6      | 0.082196403 | 0.019416883 | deuteranopia | hard   | 4           |
| book dark                        | layer–layer  | #79b3e6 | #d6b45a | 246.1     | 88.8       | 0.210493925 | 0.185722548 | tritanopia   | pass   | 9           |
| book dark                        | layer–layer  | #79b3e6 | #d895cc | 246.1     | 333.1      | 0.140361544 | 0.051202967 | protanopia   | advice | 9           |
| book dark                        | layer–layer  | #79b3e6 | #f27a6f | 246.1     | 26.8       | 0.233777998 | 0.171131095 | deuteranopia | pass   | 5           |
| book dark                        | layer–layer  | #8cc47f | #a3adba | 139.8     | 254.9      | 0.124540813 | 0.047847685 | tritanopia   | advice | 5           |
| book dark                        | layer–layer  | #8cc47f | #a99ae0 | 139.8     | 293.6      | 0.211200200 | 0.074780121 | tritanopia   | pass   | 5           |
| book dark                        | layer–layer  | #8cc47f | #d6b45a | 139.8     | 88.8       | 0.099655808 | 0.042278013 | protanopia   | advice | 9           |
| book dark                        | layer–layer  | #8cc47f | #d895cc | 139.8     | 333.1      | 0.218300659 | 0.109119508 | deuteranopia | pass   | 10          |
| book dark                        | layer–layer  | #8cc47f | #f27a6f | 139.8     | 26.8       | 0.224448376 | 0.042343935 | deuteranopia | advice | 5           |
| book dark                        | layer–layer  | #a3adba | #a3adba | 254.9     | 254.9      | 0.000000000 | 0.000000000 | normal       | hard   | 2           |
| book dark                        | layer–layer  | #a3adba | #a99ae0 | 254.9     | 293.6      | 0.087175420 | 0.029264446 | tritanopia   | hard   | 9           |
| book dark                        | layer–layer  | #a3adba | #d6b45a | 254.9     | 88.8       | 0.142485385 | 0.105155027 | tritanopia   | pass   | 3           |
| book dark                        | layer–layer  | #a3adba | #d895cc | 254.9     | 333.1      | 0.105646403 | 0.022330380 | deuteranopia | hard   | 2           |
| book dark                        | layer–layer  | #a3adba | #f27a6f | 254.9     | 26.8       | 0.167436115 | 0.102021076 | deuteranopia | pass   | 4           |
| book dark                        | layer–layer  | #a99ae0 | #d6b45a | 293.6     | 88.8       | 0.219570823 | 0.110438955 | tritanopia   | pass   | 1           |
| book dark                        | layer–layer  | #a99ae0 | #d895cc | 293.6     | 333.1      | 0.076106851 | 0.033547710 | protanopia   | hard   | 3           |
| book dark                        | layer–layer  | #a99ae0 | #f27a6f | 293.6     | 26.8       | 0.185533371 | 0.162910081 | protanopia   | pass   | 3           |
| book dark                        | layer–layer  | #d6b45a | #d895cc | 88.8      | 333.1      | 0.191523137 | 0.046659562 | tritanopia   | advice | 6           |
| book dark                        | layer–layer  | #d6b45a | #f27a6f | 88.8      | 26.8       | 0.155027568 | 0.074345089 | deuteranopia | pass   | 5           |
| book dark                        | layer–layer  | #d895cc | #f27a6f | 333.1     | 26.8       | 0.127800931 | 0.112200192 | tritanopia   | pass   | 3           |
| book light                       | layer–accent | #2d6db0 | #ad4f0d | 252.2     | 48.1       | 0.259560788 | 0.220349149 | protanopia   | pass   | 15          |
| book light                       | layer–accent | #2e8079 | #ad4f0d | 187.2     | 48.1       | 0.207464670 | 0.128128874 | deuteranopia | pass   | 1           |
| book light                       | layer–accent | #3f7d3a | #ad4f0d | 142.3     | 48.1       | 0.190764540 | 0.048919980 | deuteranopia | advice | 16          |
| book light                       | layer–accent | #5c6573 | #ad4f0d | 259.2     | 48.1       | 0.166407445 | 0.126277335 | protanopia   | pass   | 11          |
| book light                       | layer–accent | #6d5bb0 | #ad4f0d | 291.0     | 48.1       | 0.231515077 | 0.193988968 | tritanopia   | pass   | 11          |
| book light                       | layer–accent | #8a6a12 | #ad4f0d | 86.3      | 48.1       | 0.087349831 | 0.006912839 | deuteranopia | hard   | 10          |
| book light                       | layer–accent | #9a4a8e | #ad4f0d | 333.3     | 48.1       | 0.169184667 | 0.072159802 | tritanopia   | pass   | 10          |
| book light                       | layer–accent | #c0362c | #ad4f0d | 28.6      | 48.1       | 0.064345627 | 0.015610655 | deuteranopia | hard   | 8           |
| book light                       | layer–layer  | #2d6db0 | #2e8079 | 252.2     | 187.2      | 0.117593050 | 0.026575658 | tritanopia   | hard   | 1           |
| book light                       | layer–layer  | #2d6db0 | #3f7d3a | 252.2     | 142.3      | 0.198903297 | 0.039601898 | tritanopia   | hard   | 14          |
| book light                       | layer–layer  | #2d6db0 | #5c6573 | 252.2     | 259.2      | 0.102110528 | 0.077979234 | tritanopia   | pass   | 4           |
| book light                       | layer–layer  | #2d6db0 | #6d5bb0 | 252.2     | 291.0      | 0.084690862 | 0.005152053 | deuteranopia | hard   | 4           |
| book light                       | layer–layer  | #2d6db0 | #8a6a12 | 252.2     | 86.3       | 0.227953359 | 0.164857777 | tritanopia   | pass   | 9           |
| book light                       | layer–layer  | #2d6db0 | #9a4a8e | 252.2     | 333.3      | 0.170370281 | 0.066838119 | protanopia   | pass   | 9           |
| book light                       | layer–layer  | #2d6db0 | #c0362c | 252.2     | 28.6       | 0.280103888 | 0.201097612 | protanopia   | pass   | 5           |
| book light                       | layer–layer  | #2e8079 | #3f7d3a | 187.2     | 142.3      | 0.085679884 | 0.034215269 | tritanopia   | hard   | 1           |
| book light                       | layer–layer  | #2e8079 | #8a6a12 | 187.2     | 86.3       | 0.143053163 | 0.121222835 | protanopia   | pass   | 1           |
| book light                       | layer–layer  | #3f7d3a | #5c6573 | 142.3     | 259.2      | 0.134613863 | 0.058719134 | tritanopia   | advice | 5           |
| book light                       | layer–layer  | #3f7d3a | #6d5bb0 | 142.3     | 291.0      | 0.239580308 | 0.067142636 | tritanopia   | pass   | 5           |
| book light                       | layer–layer  | #3f7d3a | #8a6a12 | 142.3     | 86.3       | 0.106104849 | 0.040199693 | protanopia   | advice | 9           |
| book light                       | layer–layer  | #3f7d3a | #9a4a8e | 142.3     | 333.3      | 0.254759484 | 0.118719162 | deuteranopia | pass   | 10          |
| book light                       | layer–layer  | #3f7d3a | #c0362c | 142.3     | 28.6       | 0.249246305 | 0.037579756 | deuteranopia | hard   | 5           |
| book light                       | layer–layer  | #5c6573 | #5c6573 | 259.2     | 259.2      | 0.000000000 | 0.000000000 | normal       | hard   | 2           |
| book light                       | layer–layer  | #5c6573 | #6d5bb0 | 259.2     | 291.0      | 0.112472445 | 0.032104987 | tritanopia   | hard   | 9           |
| book light                       | layer–layer  | #5c6573 | #8a6a12 | 259.2     | 86.3       | 0.135149471 | 0.103663840 | tritanopia   | pass   | 3           |
| book light                       | layer–layer  | #5c6573 | #9a4a8e | 259.2     | 333.3      | 0.135851043 | 0.041312806 | deuteranopia | advice | 2           |
| book light                       | layer–layer  | #5c6573 | #c0362c | 259.2     | 28.6       | 0.196634290 | 0.105294757 | protanopia   | pass   | 4           |
| book light                       | layer–layer  | #6d5bb0 | #8a6a12 | 291.0     | 86.3       | 0.230108986 | 0.102072443 | tritanopia   | pass   | 1           |
| book light                       | layer–layer  | #6d5bb0 | #9a4a8e | 291.0     | 333.3      | 0.096760386 | 0.056436309 | protanopia   | advice | 3           |
| book light                       | layer–layer  | #6d5bb0 | #c0362c | 291.0     | 28.6       | 0.232883402 | 0.203544480 | protanopia   | pass   | 3           |
| book light                       | layer–layer  | #8a6a12 | #9a4a8e | 86.3      | 333.3      | 0.203049581 | 0.050755542 | tritanopia   | advice | 6           |
| book light                       | layer–layer  | #8a6a12 | #c0362c | 86.3      | 28.6       | 0.149638448 | 0.010065846 | deuteranopia | hard   | 5           |
| book light                       | layer–layer  | #9a4a8e | #c0362c | 333.3     | 28.6       | 0.149797233 | 0.120391477 | tritanopia   | pass   | 3           |
| local (including defaults) dark  | layer–accent | #39766b | #285bb5 | 180.3     | 260.8      | 0.160044199 | 0.036091595 | tritanopia   | hard   | 3           |
| local (including defaults) dark  | layer–accent | #526a8a | #285bb5 | 255.8     | 260.8      | 0.099688426 | 0.036455690 | tritanopia   | hard   | 18          |
| local (including defaults) dark  | layer–layer  | #526a8a | #526a8a | 255.8     | 255.8      | 0.000000000 | 0.000000000 | normal       | hard   | 3           |
| local (including defaults) light | layer–accent | #39766b | #285bb5 | 180.3     | 260.8      | 0.160044199 | 0.036091595 | tritanopia   | hard   | 3           |
| local (including defaults) light | layer–accent | #526a8a | #285bb5 | 255.8     | 260.8      | 0.099688426 | 0.036455690 | tritanopia   | hard   | 18          |
| local (including defaults) light | layer–layer  | #526a8a | #526a8a | 255.8     | 255.8      | 0.000000000 | 0.000000000 | normal       | hard   | 3           |
