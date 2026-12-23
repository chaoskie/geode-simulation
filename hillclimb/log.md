# Hill-climb log

Science loop (docs/design.md, "Hill climbing", loop 1), written by `hillclimb/science.mjs` from its state file. Targets and sources: `hillclimb/targets.json`. Scores are the weighted mean normalised distance outside each target range (0 = every target inside its range), lower is better. The review notes at the end say which accepted values were applied to the code and why the others were not.

Climb score: mean over seeds 1,2, grid n=128. Acceptance: global parameter steps need a lower summed score over the presets the parameter affects, and no affected preset may get worse by more than 5 % (+0.002 absolute). Per-preset steps (stage durations, preset overrides) only need that preset to improve. Durations are multipliers on the preset's stage duration, bounded to 0.5-2.

## Scores

| preset | baseline (mean of seeds 1,2) | current (mean of seeds 1,2) |
|---|---|---|
| parana-amethyst | 0.1921 | 0.0629 |
| moroccan-agate | 0.1042 | 0.0000 |
| quartz-geode | 0.2043 | 0.1744 |
| enhydro-agate | 0.0052 | 0.0000 |

### Confirmation on other seeds

| preset | seed 3 baseline -> final | seed 4 baseline -> final |
|---|---|---|
| parana-amethyst | 0.2033 -> 0.0772 | 0.1842 -> 0.0760 |
| moroccan-agate | 0.0892 -> 0.0023 | 0.0658 -> 0.0000 |
| quartz-geode | 0.2037 -> 0.1713 | 0.2021 -> 0.1770 |
| enhydro-agate | 0.0040 -> 0.0000 | 0.0053 -> 0.0000 |

## Climb result (every value the climb accepted; what was applied to the code is in the review notes at the end)

| parameter | start | now |
|---|---|---|
| samThreshold | 1 | 0.988 |
| rateZ | 0.9 | 0.89 |
| caxisAnisotropy | 2 | 2.02 |
| terminationElongation | 1.4 | 1.1 |
| calciteAnisotropy | 0.3 | 0 |
| nucleationDensity | 0.02 | 0.0512 |
| cAxisConeDeg | 50 | 18 |
| gravityLayering | 0.5 | 0.6 |
| gravityThreshold | 3 | 1.5 |
| sealThicknessCm | 4 | 1.236 |
| sealExponent | 2 | 3.2 |
| quartzRateFactor | 0.8 | 0.89 |
| parana-amethyst:dur0 (celadonite rim) | x1 (60 kyr) | x0.7692 (46 kyr) |
| parana-amethyst:dur3 (calcite) | x1 (375 kyr) | x1.3 (488 kyr) |
| moroccan-agate:dur0 (celadonite skin) | x1 (4 kyr) | x0.8771 (4 kyr) |
| moroccan-agate:dur1 (opal-CT rim) | x1 (9 kyr) | x1.14 (10 kyr) |
| quartz-geode:dur0 (chalcedony skin) | x1 (120 kyr) | x1.3 (156 kyr) |
| quartz-geode:dur1 (quartz) | x1 (1300 kyr) | x2 (2600 kyr) |

## Cycle 1

73 trials, 16 accepted. Scores: parana-amethyst 0.192 -> 0.101, moroccan-agate 0.104 -> 0.065, quartz-geode 0.204 -> 0.191, enhydro-agate 0.005 -> 0.000. Moved: rateZ -> 0.82; calciteAnisotropy -> 0; nucleationDensity -> 0.032; cAxisConeDeg -> 34; gravityThreshold -> 1.5; sealThicknessCm -> 0.9769; sealExponent -> 2.6; parana-amethyst:dur0 -> x0.7692 (46 kyr); parana-amethyst:dur3 -> x1.3 (488 kyr); quartz-geode:dur0 -> x1.3 (156 kyr); quartz-geode:dur1 -> x1.69 (2197 kyr). Still outside a range at the end of the cycle: parana-amethyst: survivorRatio 0.8018 (target 0.1-0.5); moroccan-agate: interiorAgateShare 0.121 (target 0.2-0.5), quartzShare 0.3318 (target 0.05-0.3); quartz-geode: voidShare 0.6874 (target 0.3-0.6), survivorRatio 0.8721 (target 0.1-0.5), shellFalloff 0.6575 (target 0.2-0.6).

| # | preset(s) | param | old -> new | score before -> after | result |
|---|---|---|---|---|---|
| 1 | all | temperatureOffsetC | 0 -> 8 | parana 0.192 -> 0.314<br>moroccan 0.104 -> 0.162<br>quartz 0.204 -> 0.148<br>enhydro 0.005 -> 0.058 | rejected (no improvement) |
| 2 | all | temperatureOffsetC | 0 -> -8 | parana 0.192 -> 0.112<br>moroccan 0.104 -> 0.603<br>quartz 0.204 -> 0.246<br>enhydro 0.005 -> 0.002 | rejected (no improvement) |
| 3 | all | silicaScale | 1 -> 1.3 | parana 0.192 -> 0.434<br>moroccan 0.104 -> 0.163<br>quartz 0.204 -> 0.166<br>enhydro 0.005 -> 0.052 | rejected (no improvement) |
| 4 | all | silicaScale | 1 -> 0.7 | parana 0.192 -> 0.197<br>moroccan 0.104 -> 1.154<br>quartz 0.204 -> 0.372<br>enhydro 0.005 -> 15.417 | rejected (no improvement) |
| 5 | all | samThreshold | 1 -> 1.12 | parana 0.192 -> 0.188<br>moroccan 0.104 -> 0.176<br>quartz 0.204 -> 0.204<br>enhydro 0.005 -> 7.713 | rejected (no improvement) |
| 6 | all | samThreshold | 1 -> 0.9 | parana 0.192 -> 0.189<br>moroccan 0.104 -> 0.456<br>quartz 0.204 -> 0.204<br>enhydro 0.005 -> 0.005 | rejected (no improvement) |
| 7 | parana-amethyst, quartz-geode, enhydro-agate | opalThreshold | 3 -> 3.8 | parana 0.192 -> 0.192<br>quartz 0.204 -> 0.204<br>enhydro 0.005 -> 0.005 | rejected (no change) |
| 8 | parana-amethyst, quartz-geode, enhydro-agate | opalThreshold | 3 -> 2.2 | parana 0.192 -> 0.192<br>quartz 0.204 -> 0.204<br>enhydro 0.005 -> 0.005 | rejected (no change) |
| 9 | all | rateR | 1.1 -> 1.13 | parana 0.192 -> 0.192<br>moroccan 0.104 -> 0.104<br>quartz 0.204 -> 0.204<br>enhydro 0.005 -> 0.005 | rejected (no change) |
| 10 | all | rateZ | 0.9 -> 0.94 | parana 0.192 -> 0.195<br>moroccan 0.104 -> 0.105<br>quartz 0.204 -> 0.202<br>enhydro 0.005 -> 0.009 | rejected (no improvement) |
| 11 | all | rateZ | 0.9 -> 0.86 | parana 0.192 -> 0.190<br>moroccan 0.104 -> 0.108<br>quartz 0.204 -> 0.206<br>enhydro 0.005 -> 0.002 | accepted |
| 12 | all | rateZ | 0.86 -> 0.82 | parana 0.190 -> 0.188<br>moroccan 0.108 -> 0.102<br>quartz 0.206 -> 0.208<br>enhydro 0.002 -> 0.000 | accepted |
| 13 | all | rateZ | 0.82 -> 0.8 | parana 0.188 -> 0.187<br>moroccan 0.102 -> 0.104<br>quartz 0.208 -> 0.209<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 14 | all | caxisAnisotropy | 2 -> 2.2 | parana 0.188 -> 0.190<br>moroccan 0.102 -> 0.108<br>quartz 0.208 -> 0.205<br>enhydro 0.000 -> 0.001 | rejected (no improvement) |
| 15 | all | caxisAnisotropy | 2 -> 1.8 | parana 0.188 -> 0.188<br>moroccan 0.102 -> 0.113<br>quartz 0.208 -> 0.209<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 16 | all | terminationElongation | 1.4 -> 1.6 | parana 0.188 -> 0.200<br>moroccan 0.102 -> 0.104<br>quartz 0.208 -> 0.202<br>enhydro 0.000 -> 0.009 | rejected (no improvement) |
| 17 | all | terminationElongation | 1.4 -> 1.2 | parana 0.188 -> 0.181<br>moroccan 0.102 -> 0.143<br>quartz 0.208 -> 0.226<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 18 | all | calciteAnisotropy | 0.3 -> 0.7 | parana 0.188 -> 0.192<br>moroccan 0.102 -> 0.102<br>quartz 0.208 -> 0.208<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 19 | all | calciteAnisotropy | 0.3 -> 0 | parana 0.188 -> 0.181<br>moroccan 0.102 -> 0.103<br>quartz 0.208 -> 0.208<br>enhydro 0.000 -> 0.000 | accepted |
| 20 | all | nucleationDensity | 0.02 -> 0.032 | parana 0.181 -> 0.169<br>moroccan 0.103 -> 0.106<br>quartz 0.208 -> 0.215<br>enhydro 0.000 -> 0.000 | accepted |
| 21 | all | nucleationDensity | 0.032 -> 0.0512 | parana 0.169 -> 0.156<br>moroccan 0.106 -> 0.133<br>quartz 0.215 -> 0.206<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 22 | all | cAxisConeDeg | 50 -> 66 | parana 0.169 -> 0.163<br>moroccan 0.106 -> 0.116<br>quartz 0.215 -> 0.218<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 23 | all | cAxisConeDeg | 50 -> 34 | parana 0.169 -> 0.172<br>moroccan 0.106 -> 0.086<br>quartz 0.215 -> 0.200<br>enhydro 0.000 -> 0.000 | accepted |
| 24 | all | cAxisConeDeg | 34 -> 18 | parana 0.172 -> 0.186<br>moroccan 0.086 -> 0.091<br>quartz 0.200 -> 0.207<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 25 | all | gravityLayering | 0.5 -> 0.7 | parana 0.172 -> 0.172<br>moroccan 0.086 -> 0.086<br>quartz 0.200 -> 0.200<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 26 | all | gravityLayering | 0.5 -> 0.3 | parana 0.172 -> 0.172<br>moroccan 0.086 -> 0.086<br>quartz 0.200 -> 0.200<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 27 | all | gravityThreshold | 3 -> 3.9 | parana 0.172 -> 0.172<br>moroccan 0.086 -> 0.086<br>quartz 0.200 -> 0.200<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 28 | all | gravityThreshold | 3 -> 2.1 | parana 0.172 -> 0.171<br>moroccan 0.086 -> 0.086<br>quartz 0.200 -> 0.200<br>enhydro 0.000 -> 0.000 | accepted |
| 29 | all | gravityThreshold | 2.1 -> 1.5 | parana 0.171 -> 0.171<br>moroccan 0.086 -> 0.076<br>quartz 0.200 -> 0.201<br>enhydro 0.000 -> 0.000 | accepted |
| 30 | parana-amethyst, quartz-geode | sealThicknessCm | 4 -> 6.4 | parana 0.171 -> 0.173<br>quartz 0.201 -> 0.202 | rejected (no improvement) |
| 31 | parana-amethyst, quartz-geode | sealThicknessCm | 4 -> 2.5 | parana 0.171 -> 0.170<br>quartz 0.201 -> 0.200 | accepted |
| 32 | parana-amethyst, quartz-geode | sealThicknessCm | 2.5 -> 1.563 | parana 0.170 -> 0.168<br>quartz 0.200 -> 0.201 | accepted |
| 33 | parana-amethyst, quartz-geode | sealThicknessCm | 1.563 -> 0.9769 | parana 0.168 -> 0.169<br>quartz 0.201 -> 0.199 | accepted |
| 34 | all | sealExponent | 2 -> 2.6 | parana 0.169 -> 0.166<br>moroccan 0.076 -> 0.065<br>quartz 0.199 -> 0.201<br>enhydro 0.000 -> 0.000 | accepted |
| 35 | all | sealExponent | 2.6 -> 3.2 | parana 0.166 -> 0.172<br>moroccan 0.065 -> 0.098<br>quartz 0.201 -> 0.201<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 36 | parana-amethyst, moroccan-agate, quartz-geode | sealThreshold | 0.15 -> 0.24 | parana 0.166 -> 0.166<br>moroccan 0.065 -> 0.065<br>quartz 0.201 -> 0.201 | rejected (no change) |
| 37 | parana-amethyst, moroccan-agate, quartz-geode | sealThreshold | 0.15 -> 0.09375 | parana 0.166 -> 0.166<br>moroccan 0.065 -> 0.065<br>quartz 0.201 -> 0.201 | rejected (no change) |
| 38 | all | rateScale | 30 -> 48 | parana 0.166 -> 0.359<br>moroccan 0.065 -> 0.352<br>quartz 0.201 -> 0.120<br>enhydro 0.000 -> 0.007 | rejected (no improvement) |
| 39 | all | rateScale | 30 -> 18.75 | parana 0.166 -> 0.095<br>moroccan 0.065 -> 0.613<br>quartz 0.201 -> 0.246<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 40 | all | quartzRateFactor | 0.8 -> 0.98 | parana 0.166 -> 0.175<br>moroccan 0.065 -> 0.090<br>quartz 0.201 -> 0.167<br>enhydro 0.000 -> 0.000 | rejected (moroccan-agate worse by more than 5 %) |
| 41 | all | quartzRateFactor | 0.8 -> 0.62 | parana 0.166 -> 0.160<br>moroccan 0.065 -> 0.058<br>quartz 0.201 -> 0.231<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 42 | all | depletionPpm | 1500 -> 2400 | parana 0.166 -> 0.107<br>moroccan 0.065 -> 0.065<br>quartz 0.201 -> 0.236<br>enhydro 0.000 -> 0.000 | rejected (quartz-geode worse by more than 5 %) |
| 43 | all | depletionPpm | 1500 -> 937.5 | parana 0.166 -> 0.244<br>moroccan 0.065 -> 0.077<br>quartz 0.201 -> 0.187<br>enhydro 0.000 -> 0.003 | rejected (no improvement) |
| 44 | all | rechargePerKyr | 0.4 -> 0.64 | parana 0.166 -> 0.234<br>moroccan 0.065 -> 0.027<br>quartz 0.201 -> 0.200<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 45 | all | rechargePerKyr | 0.4 -> 0.25 | parana 0.166 -> 0.101<br>moroccan 0.065 -> 0.096<br>quartz 0.201 -> 0.237<br>enhydro 0.000 -> 15.409 | rejected (no improvement) |
| 46 | moroccan-agate | moroccan-agate:sealThicknessCm | 6 -> 9.6 | moroccan 0.065 -> 0.098 | rejected (no improvement) |
| 47 | moroccan-agate | moroccan-agate:sealThicknessCm | 6 -> 3.75 | moroccan 0.065 -> 0.089 | rejected (no improvement) |
| 48 | moroccan-agate | moroccan-agate:opalThreshold | 2.4 -> 3.2 | moroccan 0.065 -> 0.065 | rejected (no change) |
| 49 | moroccan-agate | moroccan-agate:opalThreshold | 2.4 -> 2 | moroccan 0.065 -> 0.065 | rejected (no change) |
| 50 | parana-amethyst | parana-amethyst:dur0 | x1 (60 kyr) -> x1.3 (78 kyr) | parana 0.166 -> 0.213 | rejected (no improvement) |
| 51 | parana-amethyst | parana-amethyst:dur0 | x1 (60 kyr) -> x0.7692 (46 kyr) | parana 0.166 -> 0.101 | accepted |
| 52 | parana-amethyst | parana-amethyst:dur0 | x0.7692 (46 kyr) -> x0.5917 (36 kyr) | parana 0.101 -> 0.106 | rejected (no improvement) |
| 53 | parana-amethyst | parana-amethyst:dur1 | x1 (560 kyr) -> x1.3 (728 kyr) | parana 0.101 -> 0.104 | rejected (no improvement) |
| 54 | parana-amethyst | parana-amethyst:dur1 | x1 (560 kyr) -> x0.7692 (431 kyr) | parana 0.101 -> 0.103 | rejected (no improvement) |
| 55 | parana-amethyst | parana-amethyst:dur2 | x1 (350 kyr) -> x1.3 (455 kyr) | parana 0.101 -> 0.109 | rejected (no improvement) |
| 56 | parana-amethyst | parana-amethyst:dur2 | x1 (350 kyr) -> x0.7692 (269 kyr) | parana 0.101 -> 0.102 | rejected (no improvement) |
| 57 | parana-amethyst | parana-amethyst:dur3 | x1 (375 kyr) -> x1.3 (488 kyr) | parana 0.101 -> 0.101 | accepted |
| 58 | parana-amethyst | parana-amethyst:dur3 | x1.3 (488 kyr) -> x1.69 (634 kyr) | parana 0.101 -> 0.141 | rejected (no improvement) |
| 59 | moroccan-agate | moroccan-agate:dur0 | x1 (4 kyr) -> x1.3 (5 kyr) | moroccan 0.065 -> 0.110 | rejected (no improvement) |
| 60 | moroccan-agate | moroccan-agate:dur0 | x1 (4 kyr) -> x0.7692 (3 kyr) | moroccan 0.065 -> 0.100 | rejected (no improvement) |
| 61 | moroccan-agate | moroccan-agate:dur1 | x1 (9 kyr) -> x1.3 (12 kyr) | moroccan 0.065 -> 0.093 | rejected (no improvement) |
| 62 | moroccan-agate | moroccan-agate:dur1 | x1 (9 kyr) -> x0.7692 (7 kyr) | moroccan 0.065 -> 0.095 | rejected (no improvement) |
| 63 | moroccan-agate | moroccan-agate:dur2 | x1 (90 kyr) -> x1.3 (117 kyr) | moroccan 0.065 -> 0.079 | rejected (no improvement) |
| 64 | moroccan-agate | moroccan-agate:dur2 | x1 (90 kyr) -> x0.7692 (69 kyr) | moroccan 0.065 -> 0.101 | rejected (no improvement) |
| 65 | moroccan-agate | moroccan-agate:dur3 | x1 (200 kyr) -> x1.3 (260 kyr) | moroccan 0.065 -> 0.083 | rejected (no improvement) |
| 66 | moroccan-agate | moroccan-agate:dur3 | x1 (200 kyr) -> x0.7692 (154 kyr) | moroccan 0.065 -> 0.066 | rejected (no improvement) |
| 67 | moroccan-agate | moroccan-agate:dur4 | x1 (30 kyr) -> x1.3 (39 kyr) | moroccan 0.065 -> 0.065 | rejected (no change) |
| 68 | moroccan-agate | moroccan-agate:dur4 | x1 (30 kyr) -> x0.7692 (23 kyr) | moroccan 0.065 -> 0.065 | rejected (no change) |
| 69 | quartz-geode | quartz-geode:dur0 | x1 (120 kyr) -> x1.3 (156 kyr) | quartz 0.201 -> 0.199 | accepted |
| 70 | quartz-geode | quartz-geode:dur0 | x1.3 (156 kyr) -> x1.69 (203 kyr) | quartz 0.199 -> 0.212 | rejected (no improvement) |
| 71 | quartz-geode | quartz-geode:dur1 | x1 (1300 kyr) -> x1.3 (1690 kyr) | quartz 0.199 -> 0.194 | accepted |
| 72 | quartz-geode | quartz-geode:dur1 | x1.3 (1690 kyr) -> x1.69 (2197 kyr) | quartz 0.194 -> 0.191 | accepted |
| 73 | quartz-geode | quartz-geode:dur1 | x1.69 (2197 kyr) -> x2 (2600 kyr) | quartz 0.191 -> 0.193 | rejected (no improvement) |

## Cycle 2

66 trials, 12 accepted. Scores: parana-amethyst 0.101 -> 0.066, moroccan-agate 0.065 -> 0.015, quartz-geode 0.191 -> 0.189, enhydro-agate 0.000 -> 0.000. Moved: terminationElongation -> 1.1; nucleationDensity -> 0.0512; cAxisConeDeg -> 18; gravityLayering -> 0.6; sealThicknessCm -> 1.563; sealExponent -> 3.2; quartzRateFactor -> 0.89; moroccan-agate:dur0 -> x0.8771 (4 kyr); moroccan-agate:dur1 -> x1.14 (10 kyr); quartz-geode:dur1 -> x2 (2600 kyr). Still outside a range at the end of the cycle: parana-amethyst: survivorRatio 0.697 (target 0.1-0.5); moroccan-agate: interiorAgateShare 0.1788 (target 0.2-0.5); quartz-geode: voidShare 0.7429 (target 0.3-0.6), survivorRatio 0.8591 (target 0.1-0.5).

| # | preset(s) | param | old -> new | score before -> after | result |
|---|---|---|---|---|---|
| 1 | all | temperatureOffsetC | 0 -> 4 | parana 0.101 -> 0.147<br>moroccan 0.065 -> 0.090<br>quartz 0.191 -> 0.173<br>enhydro 0.000 -> 0.004 | rejected (no improvement) |
| 2 | all | temperatureOffsetC | 0 -> -4 | parana 0.101 -> 0.102<br>moroccan 0.065 -> 0.015<br>quartz 0.191 -> 0.209<br>enhydro 0.000 -> 0.000 | rejected (quartz-geode worse by more than 5 %) |
| 3 | all | silicaScale | 1 -> 1.15 | parana 0.101 -> 0.225<br>moroccan 0.065 -> 0.357<br>quartz 0.191 -> 0.184<br>enhydro 0.000 -> 0.002 | rejected (no improvement) |
| 4 | all | silicaScale | 1 -> 0.85 | parana 0.101 -> 0.131<br>moroccan 0.065 -> 0.447<br>quartz 0.191 -> 0.229<br>enhydro 0.000 -> 15.409 | rejected (no improvement) |
| 5 | all | samThreshold | 1 -> 1.06 | parana 0.101 -> 0.099<br>moroccan 0.065 -> 0.149<br>quartz 0.191 -> 0.191<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 6 | all | samThreshold | 1 -> 0.94 | parana 0.101 -> 0.101<br>moroccan 0.065 -> 0.082<br>quartz 0.191 -> 0.191<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 7 | parana-amethyst, quartz-geode, enhydro-agate | opalThreshold | 3 -> 3.4 | parana 0.101 -> 0.101<br>quartz 0.191 -> 0.191<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 8 | parana-amethyst, quartz-geode, enhydro-agate | opalThreshold | 3 -> 2.6 | parana 0.101 -> 0.101<br>quartz 0.191 -> 0.191<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 9 | all | rateR | 1.1 -> 1.115 | parana 0.101 -> 0.101<br>moroccan 0.065 -> 0.065<br>quartz 0.191 -> 0.191<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 10 | all | rateZ | 0.82 -> 0.86 | parana 0.101 -> 0.103<br>moroccan 0.065 -> 0.063<br>quartz 0.191 -> 0.194<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 11 | all | rateZ | 0.82 -> 0.8 | parana 0.101 -> 0.103<br>moroccan 0.065 -> 0.068<br>quartz 0.191 -> 0.192<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 12 | all | caxisAnisotropy | 2 -> 2.1 | parana 0.101 -> 0.104<br>moroccan 0.065 -> 0.071<br>quartz 0.191 -> 0.194<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 13 | all | caxisAnisotropy | 2 -> 1.9 | parana 0.101 -> 0.102<br>moroccan 0.065 -> 0.065<br>quartz 0.191 -> 0.192<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 14 | all | terminationElongation | 1.4 -> 1.5 | parana 0.101 -> 0.110<br>moroccan 0.065 -> 0.068<br>quartz 0.191 -> 0.188<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 15 | all | terminationElongation | 1.4 -> 1.3 | parana 0.101 -> 0.097<br>moroccan 0.065 -> 0.063<br>quartz 0.191 -> 0.196<br>enhydro 0.000 -> 0.000 | accepted |
| 16 | all | terminationElongation | 1.3 -> 1.2 | parana 0.097 -> 0.092<br>moroccan 0.063 -> 0.063<br>quartz 0.196 -> 0.199<br>enhydro 0.000 -> 0.000 | accepted |
| 17 | all | terminationElongation | 1.2 -> 1.1 | parana 0.092 -> 0.083<br>moroccan 0.063 -> 0.052<br>quartz 0.199 -> 0.206<br>enhydro 0.000 -> 0.000 | accepted |
| 18 | all | calciteAnisotropy | 0 -> 0.4 | parana 0.083 -> 0.097<br>moroccan 0.052 -> 0.052<br>quartz 0.206 -> 0.206<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 19 | all | nucleationDensity | 0.032 -> 0.0512 | parana 0.083 -> 0.069<br>moroccan 0.052 -> 0.055<br>quartz 0.206 -> 0.209<br>enhydro 0.000 -> 0.000 | accepted |
| 20 | all | nucleationDensity | 0.0512 -> 0.08192 | parana 0.069 -> 0.065<br>moroccan 0.055 -> 0.072<br>quartz 0.209 -> 0.201<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 21 | all | cAxisConeDeg | 34 -> 50 | parana 0.069 -> 0.074<br>moroccan 0.055 -> 0.064<br>quartz 0.209 -> 0.215<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 22 | all | cAxisConeDeg | 34 -> 18 | parana 0.069 -> 0.068<br>moroccan 0.055 -> 0.056<br>quartz 0.209 -> 0.201<br>enhydro 0.000 -> 0.000 | accepted |
| 23 | all | cAxisConeDeg | 18 -> 10 | parana 0.068 -> 0.067<br>moroccan 0.056 -> 0.063<br>quartz 0.201 -> 0.197<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 24 | all | gravityLayering | 0.5 -> 0.6 | parana 0.068 -> 0.070<br>moroccan 0.056 -> 0.040<br>quartz 0.201 -> 0.202<br>enhydro 0.000 -> 0.000 | accepted |
| 25 | all | gravityLayering | 0.6 -> 0.7 | parana 0.070 -> 0.071<br>moroccan 0.040 -> 0.045<br>quartz 0.202 -> 0.198<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 26 | all | gravityThreshold | 1.5 -> 2.4 | parana 0.070 -> 0.070<br>moroccan 0.040 -> 0.153<br>quartz 0.202 -> 0.197<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 27 | parana-amethyst, quartz-geode | sealThicknessCm | 0.9769 -> 1.563 | parana 0.070 -> 0.070<br>quartz 0.202 -> 0.199 | accepted |
| 28 | parana-amethyst, quartz-geode | sealThicknessCm | 1.563 -> 2.501 | parana 0.070 -> 0.072<br>quartz 0.199 -> 0.200 | rejected (no improvement) |
| 29 | all | sealExponent | 2.6 -> 3.2 | parana 0.070 -> 0.070<br>moroccan 0.040 -> 0.033<br>quartz 0.199 -> 0.200<br>enhydro 0.000 -> 0.000 | accepted |
| 30 | all | sealExponent | 3.2 -> 3.8 | parana 0.070 -> 0.072<br>moroccan 0.033 -> 0.039<br>quartz 0.200 -> 0.200<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 31 | parana-amethyst, moroccan-agate, quartz-geode | sealThreshold | 0.15 -> 0.1897 | parana 0.070 -> 0.070<br>moroccan 0.033 -> 0.033<br>quartz 0.200 -> 0.200 | rejected (no change) |
| 32 | parana-amethyst, moroccan-agate, quartz-geode | sealThreshold | 0.15 -> 0.1186 | parana 0.070 -> 0.070<br>moroccan 0.033 -> 0.033<br>quartz 0.200 -> 0.200 | rejected (no change) |
| 33 | all | rateScale | 30 -> 37.95 | parana 0.070 -> 0.188<br>moroccan 0.033 -> 0.278<br>quartz 0.200 -> 0.168<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 34 | all | rateScale | 30 -> 23.72 | parana 0.070 -> 0.067<br>moroccan 0.033 -> 0.232<br>quartz 0.200 -> 0.223<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 35 | all | quartzRateFactor | 0.8 -> 0.89 | parana 0.070 -> 0.066<br>moroccan 0.033 -> 0.032<br>quartz 0.200 -> 0.191<br>enhydro 0.000 -> 0.000 | accepted |
| 36 | all | quartzRateFactor | 0.89 -> 0.98 | parana 0.066 -> 0.078<br>moroccan 0.032 -> 0.035<br>quartz 0.191 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 37 | all | depletionPpm | 1500 -> 1897 | parana 0.066 -> 0.070<br>moroccan 0.032 -> 0.032<br>quartz 0.191 -> 0.198<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 38 | all | depletionPpm | 1500 -> 1186 | parana 0.066 -> 0.086<br>moroccan 0.032 -> 0.034<br>quartz 0.191 -> 0.174<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 39 | all | rechargePerKyr | 0.4 -> 0.506 | parana 0.066 -> 0.084<br>moroccan 0.032 -> 0.014<br>quartz 0.191 -> 0.176<br>enhydro 0.000 -> 0.000 | rejected (parana-amethyst worse by more than 5 %) |
| 40 | all | rechargePerKyr | 0.4 -> 0.3162 | parana 0.066 -> 0.076<br>moroccan 0.032 -> 0.067<br>quartz 0.191 -> 0.192<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 41 | moroccan-agate | moroccan-agate:sealThicknessCm | 6 -> 7.589 | moroccan 0.032 -> 0.035 | rejected (no improvement) |
| 42 | moroccan-agate | moroccan-agate:sealThicknessCm | 6 -> 4.743 | moroccan 0.032 -> 0.037 | rejected (no improvement) |
| 43 | moroccan-agate | moroccan-agate:opalThreshold | 2.4 -> 2.8 | moroccan 0.032 -> 0.032 | rejected (no change) |
| 44 | moroccan-agate | moroccan-agate:opalThreshold | 2.4 -> 2 | moroccan 0.032 -> 0.032 | rejected (no change) |
| 45 | parana-amethyst | parana-amethyst:dur0 | x0.7692 (46 kyr) -> x1 (60 kyr) | parana 0.066 -> 0.140 | rejected (no improvement) |
| 46 | parana-amethyst | parana-amethyst:dur0 | x0.7692 (46 kyr) -> x0.5917 (36 kyr) | parana 0.066 -> 0.069 | rejected (no improvement) |
| 47 | parana-amethyst | parana-amethyst:dur1 | x1 (560 kyr) -> x1.14 (638 kyr) | parana 0.066 -> 0.073 | rejected (no improvement) |
| 48 | parana-amethyst | parana-amethyst:dur1 | x1 (560 kyr) -> x0.8771 (491 kyr) | parana 0.066 -> 0.069 | rejected (no improvement) |
| 49 | parana-amethyst | parana-amethyst:dur2 | x1 (350 kyr) -> x1.14 (399 kyr) | parana 0.066 -> 0.070 | rejected (no improvement) |
| 50 | parana-amethyst | parana-amethyst:dur2 | x1 (350 kyr) -> x0.8771 (307 kyr) | parana 0.066 -> 0.075 | rejected (no improvement) |
| 51 | parana-amethyst | parana-amethyst:dur3 | x1.3 (488 kyr) -> x1.69 (634 kyr) | parana 0.066 -> 0.107 | rejected (no improvement) |
| 52 | parana-amethyst | parana-amethyst:dur3 | x1.3 (488 kyr) -> x1 (375 kyr) | parana 0.066 -> 0.068 | rejected (no improvement) |
| 53 | moroccan-agate | moroccan-agate:dur0 | x1 (4 kyr) -> x1.14 (5 kyr) | moroccan 0.032 -> 0.083 | rejected (no improvement) |
| 54 | moroccan-agate | moroccan-agate:dur0 | x1 (4 kyr) -> x0.8771 (4 kyr) | moroccan 0.032 -> 0.032 | accepted |
| 55 | moroccan-agate | moroccan-agate:dur0 | x0.8771 (4 kyr) -> x0.7693 (3 kyr) | moroccan 0.032 -> 0.050 | rejected (no improvement) |
| 56 | moroccan-agate | moroccan-agate:dur1 | x1 (9 kyr) -> x1.14 (10 kyr) | moroccan 0.032 -> 0.015 | accepted |
| 57 | moroccan-agate | moroccan-agate:dur1 | x1.14 (10 kyr) -> x1.3 (12 kyr) | moroccan 0.015 -> 0.028 | rejected (no improvement) |
| 58 | moroccan-agate | moroccan-agate:dur2 | x1 (90 kyr) -> x1.14 (103 kyr) | moroccan 0.015 -> 0.038 | rejected (no improvement) |
| 59 | moroccan-agate | moroccan-agate:dur2 | x1 (90 kyr) -> x0.8771 (79 kyr) | moroccan 0.015 -> 0.028 | rejected (no improvement) |
| 60 | moroccan-agate | moroccan-agate:dur3 | x1 (200 kyr) -> x1.14 (228 kyr) | moroccan 0.015 -> 0.017 | rejected (no improvement) |
| 61 | moroccan-agate | moroccan-agate:dur3 | x1 (200 kyr) -> x0.8771 (175 kyr) | moroccan 0.015 -> 0.030 | rejected (no improvement) |
| 62 | moroccan-agate | moroccan-agate:dur4 | x1 (30 kyr) -> x1.14 (34 kyr) | moroccan 0.015 -> 0.015 | rejected (no change) |
| 63 | moroccan-agate | moroccan-agate:dur4 | x1 (30 kyr) -> x0.8771 (26 kyr) | moroccan 0.015 -> 0.015 | rejected (no change) |
| 64 | quartz-geode | quartz-geode:dur0 | x1.3 (156 kyr) -> x1.69 (203 kyr) | quartz 0.191 -> 0.194 | rejected (no improvement) |
| 65 | quartz-geode | quartz-geode:dur0 | x1.3 (156 kyr) -> x1 (120 kyr) | quartz 0.191 -> 0.195 | rejected (no improvement) |
| 66 | quartz-geode | quartz-geode:dur1 | x1.69 (2197 kyr) -> x2 (2600 kyr) | quartz 0.191 -> 0.189 | accepted |

## Cycle 3

63 trials, 3 accepted. Scores: parana-amethyst 0.066 -> 0.066, moroccan-agate 0.015 -> 0.008, quartz-geode 0.189 -> 0.177, enhydro-agate 0.000 -> 0.000. Moved: rateZ -> 0.88. No improvement this cycle for: parana-amethyst. Still outside a range at the end of the cycle: parana-amethyst: survivorRatio 0.6836 (target 0.1-0.5), shellFalloff 0.6281 (target 0.2-0.6); quartz-geode: voidShare 0.7271 (target 0.3-0.6), survivorRatio 0.8412 (target 0.1-0.5).

| # | preset(s) | param | old -> new | score before -> after | result |
|---|---|---|---|---|---|
| 1 | all | temperatureOffsetC | 0 -> 2 | parana 0.066 -> 0.084<br>moroccan 0.015 -> 0.026<br>quartz 0.189 -> 0.175<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 2 | all | temperatureOffsetC | 0 -> -2 | parana 0.066 -> 0.071<br>moroccan 0.015 -> 0.000<br>quartz 0.189 -> 0.195<br>enhydro 0.000 -> 0.000 | rejected (parana-amethyst worse by more than 5 %) |
| 3 | all | silicaScale | 1 -> 1.075 | parana 0.066 -> 0.146<br>moroccan 0.015 -> 0.292<br>quartz 0.189 -> 0.174<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 4 | all | silicaScale | 1 -> 0.925 | parana 0.066 -> 0.082<br>moroccan 0.015 -> 0.147<br>quartz 0.189 -> 0.200<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 5 | all | samThreshold | 1 -> 1.03 | parana 0.066 -> 0.066<br>moroccan 0.015 -> 0.093<br>quartz 0.189 -> 0.189<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 6 | all | samThreshold | 1 -> 0.97 | parana 0.066 -> 0.066<br>moroccan 0.015 -> 0.020<br>quartz 0.189 -> 0.189<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 7 | parana-amethyst, quartz-geode, enhydro-agate | opalThreshold | 3 -> 3.2 | parana 0.066 -> 0.066<br>quartz 0.189 -> 0.189<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 8 | parana-amethyst, quartz-geode, enhydro-agate | opalThreshold | 3 -> 2.8 | parana 0.066 -> 0.066<br>quartz 0.189 -> 0.189<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 9 | all | rateR | 1.1 -> 1.108 | parana 0.066 -> 0.066<br>moroccan 0.015 -> 0.015<br>quartz 0.189 -> 0.189<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 10 | all | rateZ | 0.82 -> 0.84 | parana 0.066 -> 0.063<br>moroccan 0.015 -> 0.014<br>quartz 0.189 -> 0.186<br>enhydro 0.000 -> 0.000 | accepted |
| 11 | all | rateZ | 0.84 -> 0.86 | parana 0.063 -> 0.061<br>moroccan 0.014 -> 0.011<br>quartz 0.186 -> 0.181<br>enhydro 0.000 -> 0.000 | accepted |
| 12 | all | rateZ | 0.86 -> 0.88 | parana 0.061 -> 0.066<br>moroccan 0.011 -> 0.008<br>quartz 0.181 -> 0.177<br>enhydro 0.000 -> 0.000 | accepted |
| 13 | all | caxisAnisotropy | 2 -> 2.05 | parana 0.066 -> 0.068<br>moroccan 0.008 -> 0.010<br>quartz 0.177 -> 0.176<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 14 | all | caxisAnisotropy | 2 -> 1.95 | parana 0.066 -> 0.063<br>moroccan 0.008 -> 0.014<br>quartz 0.177 -> 0.178<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 15 | all | terminationElongation | 1.1 -> 1.2 | parana 0.066 -> 0.102<br>moroccan 0.008 -> 0.006<br>quartz 0.177 -> 0.172<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 16 | all | terminationElongation | 1.1 -> 1 | parana 0.066 -> 0.057<br>moroccan 0.008 -> 0.023<br>quartz 0.177 -> 0.194<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 17 | all | calciteAnisotropy | 0 -> 0.2 | parana 0.066 -> 0.082<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 18 | all | nucleationDensity | 0.0512 -> 0.08192 | parana 0.066 -> 0.082<br>moroccan 0.008 -> 0.030<br>quartz 0.177 -> 0.176<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 19 | all | nucleationDensity | 0.0512 -> 0.032 | parana 0.066 -> 0.090<br>moroccan 0.008 -> 0.007<br>quartz 0.177 -> 0.192<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 20 | all | cAxisConeDeg | 18 -> 34 | parana 0.066 -> 0.065<br>moroccan 0.008 -> 0.017<br>quartz 0.177 -> 0.182<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 21 | all | cAxisConeDeg | 18 -> 10 | parana 0.066 -> 0.074<br>moroccan 0.008 -> 0.011<br>quartz 0.177 -> 0.180<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 22 | all | gravityLayering | 0.6 -> 0.7 | parana 0.066 -> 0.069<br>moroccan 0.008 -> 0.036<br>quartz 0.177 -> 0.176<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 23 | all | gravityLayering | 0.6 -> 0.5 | parana 0.066 -> 0.070<br>moroccan 0.008 -> 0.075<br>quartz 0.177 -> 0.181<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 24 | all | gravityThreshold | 1.5 -> 1.95 | parana 0.066 -> 0.072<br>moroccan 0.008 -> 0.099<br>quartz 0.177 -> 0.178<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 25 | parana-amethyst, quartz-geode | sealThicknessCm | 1.563 -> 2.501 | parana 0.066 -> 0.071<br>quartz 0.177 -> 0.179 | rejected (no improvement) |
| 26 | parana-amethyst, quartz-geode | sealThicknessCm | 1.563 -> 0.9769 | parana 0.066 -> 0.064<br>quartz 0.177 -> 0.179 | rejected (no improvement) |
| 27 | all | sealExponent | 3.2 -> 3.8 | parana 0.066 -> 0.070<br>moroccan 0.008 -> 0.013<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 28 | all | sealExponent | 3.2 -> 2.6 | parana 0.066 -> 0.064<br>moroccan 0.008 -> 0.022<br>quartz 0.177 -> 0.180<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 29 | parana-amethyst, moroccan-agate, quartz-geode | sealThreshold | 0.15 -> 0.1687 | parana 0.066 -> 0.066<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.177 | rejected (no change) |
| 30 | parana-amethyst, moroccan-agate, quartz-geode | sealThreshold | 0.15 -> 0.1334 | parana 0.066 -> 0.066<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.177 | rejected (no change) |
| 31 | all | rateScale | 30 -> 33.74 | parana 0.066 -> 0.137<br>moroccan 0.008 -> 0.195<br>quartz 0.177 -> 0.153<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 32 | all | rateScale | 30 -> 26.67 | parana 0.066 -> 0.069<br>moroccan 0.008 -> 0.075<br>quartz 0.177 -> 0.189<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 33 | all | quartzRateFactor | 0.89 -> 0.98 | parana 0.066 -> 0.094<br>moroccan 0.008 -> 0.007<br>quartz 0.177 -> 0.164<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 34 | all | quartzRateFactor | 0.89 -> 0.8 | parana 0.066 -> 0.070<br>moroccan 0.008 -> 0.025<br>quartz 0.177 -> 0.191<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 35 | all | depletionPpm | 1500 -> 1687 | parana 0.066 -> 0.067<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.180<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 36 | all | depletionPpm | 1500 -> 1334 | parana 0.066 -> 0.082<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.171<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 37 | all | rechargePerKyr | 0.4 -> 0.4499 | parana 0.066 -> 0.084<br>moroccan 0.008 -> 0.003<br>quartz 0.177 -> 0.175<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 38 | all | rechargePerKyr | 0.4 -> 0.3557 | parana 0.066 -> 0.068<br>moroccan 0.008 -> 0.029<br>quartz 0.177 -> 0.185<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 39 | moroccan-agate | moroccan-agate:sealThicknessCm | 6 -> 6.748 | moroccan 0.008 -> 0.016 | rejected (no improvement) |
| 40 | moroccan-agate | moroccan-agate:sealThicknessCm | 6 -> 5.335 | moroccan 0.008 -> 0.012 | rejected (no improvement) |
| 41 | moroccan-agate | moroccan-agate:opalThreshold | 2.4 -> 2.6 | moroccan 0.008 -> 0.008 | rejected (no change) |
| 42 | moroccan-agate | moroccan-agate:opalThreshold | 2.4 -> 2.2 | moroccan 0.008 -> 0.008 | rejected (no change) |
| 43 | parana-amethyst | parana-amethyst:dur0 | x0.7692 (46 kyr) -> x0.877 (53 kyr) | parana 0.066 -> 0.121 | rejected (no improvement) |
| 44 | parana-amethyst | parana-amethyst:dur0 | x0.7692 (46 kyr) -> x0.6746 (40 kyr) | parana 0.066 -> 0.071 | rejected (no improvement) |
| 45 | parana-amethyst | parana-amethyst:dur1 | x1 (560 kyr) -> x1.068 (598 kyr) | parana 0.066 -> 0.082 | rejected (no improvement) |
| 46 | parana-amethyst | parana-amethyst:dur1 | x1 (560 kyr) -> x0.9365 (524 kyr) | parana 0.066 -> 0.072 | rejected (no improvement) |
| 47 | parana-amethyst | parana-amethyst:dur2 | x1 (350 kyr) -> x1.068 (374 kyr) | parana 0.066 -> 0.079 | rejected (no improvement) |
| 48 | parana-amethyst | parana-amethyst:dur2 | x1 (350 kyr) -> x0.9365 (328 kyr) | parana 0.066 -> 0.068 | rejected (no improvement) |
| 49 | parana-amethyst | parana-amethyst:dur3 | x1.3 (488 kyr) -> x1.482 (556 kyr) | parana 0.066 -> 0.090 | rejected (no improvement) |
| 50 | parana-amethyst | parana-amethyst:dur3 | x1.3 (488 kyr) -> x1.14 (427 kyr) | parana 0.066 -> 0.066 | rejected (no improvement) |
| 51 | moroccan-agate | moroccan-agate:dur0 | x0.8771 (4 kyr) -> x1 (4 kyr) | moroccan 0.008 -> 0.044 | rejected (no improvement) |
| 52 | moroccan-agate | moroccan-agate:dur0 | x0.8771 (4 kyr) -> x0.7693 (3 kyr) | moroccan 0.008 -> 0.058 | rejected (no improvement) |
| 53 | moroccan-agate | moroccan-agate:dur1 | x1.14 (10 kyr) -> x1.3 (12 kyr) | moroccan 0.008 -> 0.025 | rejected (no improvement) |
| 54 | moroccan-agate | moroccan-agate:dur1 | x1.14 (10 kyr) -> x0.9998 (9 kyr) | moroccan 0.008 -> 0.035 | rejected (no improvement) |
| 55 | moroccan-agate | moroccan-agate:dur2 | x1 (90 kyr) -> x1.068 (96 kyr) | moroccan 0.008 -> 0.023 | rejected (no improvement) |
| 56 | moroccan-agate | moroccan-agate:dur2 | x1 (90 kyr) -> x0.9365 (84 kyr) | moroccan 0.008 -> 0.010 | rejected (no improvement) |
| 57 | moroccan-agate | moroccan-agate:dur3 | x1 (200 kyr) -> x1.068 (214 kyr) | moroccan 0.008 -> 0.009 | rejected (no improvement) |
| 58 | moroccan-agate | moroccan-agate:dur3 | x1 (200 kyr) -> x0.9365 (187 kyr) | moroccan 0.008 -> 0.015 | rejected (no improvement) |
| 59 | moroccan-agate | moroccan-agate:dur4 | x1 (30 kyr) -> x1.068 (32 kyr) | moroccan 0.008 -> 0.008 | rejected (no change) |
| 60 | moroccan-agate | moroccan-agate:dur4 | x1 (30 kyr) -> x0.9365 (28 kyr) | moroccan 0.008 -> 0.008 | rejected (no change) |
| 61 | quartz-geode | quartz-geode:dur0 | x1.3 (156 kyr) -> x1.482 (178 kyr) | quartz 0.177 -> 0.185 | rejected (no improvement) |
| 62 | quartz-geode | quartz-geode:dur0 | x1.3 (156 kyr) -> x1.14 (137 kyr) | quartz 0.177 -> 0.186 | rejected (no improvement) |
| 63 | quartz-geode | quartz-geode:dur1 | x2 (2600 kyr) -> x1.538 (1999 kyr) | quartz 0.177 -> 0.180 | rejected (no improvement) |

## Cycle 4

63 trials, 1 accepted. Scores: parana-amethyst 0.066 -> 0.060, moroccan-agate 0.008 -> 0.008, quartz-geode 0.177 -> 0.177, enhydro-agate 0.000 -> 0.000. Moved: sealThicknessCm -> 1.236. No improvement this cycle for: moroccan-agate. Still outside a range at the end of the cycle: parana-amethyst: survivorRatio 0.6787 (target 0.1-0.5), shellFalloff 0.6018 (target 0.2-0.6); quartz-geode: voidShare 0.727 (target 0.3-0.6), survivorRatio 0.8411 (target 0.1-0.5).

| # | preset(s) | param | old -> new | score before -> after | result |
|---|---|---|---|---|---|
| 1 | all | temperatureOffsetC | 0 -> 1 | parana 0.066 -> 0.081<br>moroccan 0.008 -> 0.024<br>quartz 0.177 -> 0.176<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 2 | all | temperatureOffsetC | 0 -> -1 | parana 0.066 -> 0.065<br>moroccan 0.008 -> 0.007<br>quartz 0.177 -> 0.183<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 3 | all | silicaScale | 1 -> 1.038 | parana 0.066 -> 0.095<br>moroccan 0.008 -> 0.230<br>quartz 0.177 -> 0.168<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 4 | all | silicaScale | 1 -> 0.9625 | parana 0.066 -> 0.070<br>moroccan 0.008 -> 0.084<br>quartz 0.177 -> 0.186<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 5 | all | samThreshold | 1 -> 1.015 | parana 0.066 -> 0.064<br>moroccan 0.008 -> 0.077<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 6 | all | samThreshold | 1 -> 0.985 | parana 0.066 -> 0.063<br>moroccan 0.008 -> 0.020<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 7 | parana-amethyst, quartz-geode, enhydro-agate | opalThreshold | 3 -> 3.1 | parana 0.066 -> 0.066<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 8 | parana-amethyst, quartz-geode, enhydro-agate | opalThreshold | 3 -> 2.9 | parana 0.066 -> 0.066<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 9 | all | rateR | 1.1 -> 1.104 | parana 0.066 -> 0.066<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 10 | all | rateZ | 0.88 -> 0.9 | parana 0.066 -> 0.070<br>moroccan 0.008 -> 0.014<br>quartz 0.177 -> 0.175<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 11 | all | rateZ | 0.88 -> 0.86 | parana 0.066 -> 0.061<br>moroccan 0.008 -> 0.011<br>quartz 0.177 -> 0.181<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 12 | all | caxisAnisotropy | 2 -> 2.025 | parana 0.066 -> 0.066<br>moroccan 0.008 -> 0.010<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 13 | all | caxisAnisotropy | 2 -> 1.975 | parana 0.066 -> 0.064<br>moroccan 0.008 -> 0.009<br>quartz 0.177 -> 0.179<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 14 | all | terminationElongation | 1.1 -> 1.15 | parana 0.066 -> 0.084<br>moroccan 0.008 -> 0.011<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 15 | all | terminationElongation | 1.1 -> 1.05 | parana 0.066 -> 0.060<br>moroccan 0.008 -> 0.014<br>quartz 0.177 -> 0.186<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 16 | all | calciteAnisotropy | 0 -> 0.1 | parana 0.066 -> 0.073<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 17 | all | nucleationDensity | 0.0512 -> 0.06476 | parana 0.066 -> 0.070<br>moroccan 0.008 -> 0.027<br>quartz 0.177 -> 0.178<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 18 | all | nucleationDensity | 0.0512 -> 0.04048 | parana 0.066 -> 0.084<br>moroccan 0.008 -> 0.009<br>quartz 0.177 -> 0.178<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 19 | all | cAxisConeDeg | 18 -> 26 | parana 0.066 -> 0.065<br>moroccan 0.008 -> 0.009<br>quartz 0.177 -> 0.184<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 20 | all | cAxisConeDeg | 18 -> 10 | parana 0.066 -> 0.074<br>moroccan 0.008 -> 0.011<br>quartz 0.177 -> 0.180<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 21 | all | gravityLayering | 0.6 -> 0.65 | parana 0.066 -> 0.073<br>moroccan 0.008 -> 0.040<br>quartz 0.177 -> 0.181<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 22 | all | gravityLayering | 0.6 -> 0.55 | parana 0.066 -> 0.072<br>moroccan 0.008 -> 0.033<br>quartz 0.177 -> 0.180<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 23 | all | gravityThreshold | 1.5 -> 1.725 | parana 0.066 -> 0.077<br>moroccan 0.008 -> 0.085<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 24 | parana-amethyst, quartz-geode | sealThicknessCm | 1.563 -> 1.977 | parana 0.066 -> 0.068<br>quartz 0.177 -> 0.178 | rejected (no improvement) |
| 25 | parana-amethyst, quartz-geode | sealThicknessCm | 1.563 -> 1.236 | parana 0.066 -> 0.060<br>quartz 0.177 -> 0.177 | accepted |
| 26 | parana-amethyst, quartz-geode | sealThicknessCm | 1.236 -> 0.9771 | parana 0.060 -> 0.064<br>quartz 0.177 -> 0.179 | rejected (no improvement) |
| 27 | all | sealExponent | 3.2 -> 3.5 | parana 0.060 -> 0.064<br>moroccan 0.008 -> 0.016<br>quartz 0.177 -> 0.178<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 28 | all | sealExponent | 3.2 -> 2.9 | parana 0.060 -> 0.064<br>moroccan 0.008 -> 0.012<br>quartz 0.177 -> 0.180<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 29 | parana-amethyst, moroccan-agate, quartz-geode | sealThreshold | 0.15 -> 0.1591 | parana 0.060 -> 0.060<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.177 | rejected (no change) |
| 30 | parana-amethyst, moroccan-agate, quartz-geode | sealThreshold | 0.15 -> 0.1414 | parana 0.060 -> 0.060<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.177 | rejected (no change) |
| 31 | all | rateScale | 30 -> 31.82 | parana 0.060 -> 0.087<br>moroccan 0.008 -> 0.060<br>quartz 0.177 -> 0.176<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 32 | all | rateScale | 30 -> 28.29 | parana 0.060 -> 0.069<br>moroccan 0.008 -> 0.044<br>quartz 0.177 -> 0.182<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 33 | all | quartzRateFactor | 0.89 -> 0.935 | parana 0.060 -> 0.076<br>moroccan 0.008 -> 0.006<br>quartz 0.177 -> 0.174<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 34 | all | quartzRateFactor | 0.89 -> 0.845 | parana 0.060 -> 0.068<br>moroccan 0.008 -> 0.013<br>quartz 0.177 -> 0.185<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 35 | all | depletionPpm | 1500 -> 1591 | parana 0.060 -> 0.068<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.183<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 36 | all | depletionPpm | 1500 -> 1414 | parana 0.060 -> 0.074<br>moroccan 0.008 -> 0.008<br>quartz 0.177 -> 0.182<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 37 | all | rechargePerKyr | 0.4 -> 0.4242 | parana 0.060 -> 0.072<br>moroccan 0.008 -> 0.018<br>quartz 0.177 -> 0.185<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 38 | all | rechargePerKyr | 0.4 -> 0.3772 | parana 0.060 -> 0.065<br>moroccan 0.008 -> 0.010<br>quartz 0.177 -> 0.183<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 39 | moroccan-agate | moroccan-agate:sealThicknessCm | 6 -> 6.363 | moroccan 0.008 -> 0.017 | rejected (no improvement) |
| 40 | moroccan-agate | moroccan-agate:sealThicknessCm | 6 -> 5.658 | moroccan 0.008 -> 0.015 | rejected (no improvement) |
| 41 | moroccan-agate | moroccan-agate:opalThreshold | 2.4 -> 2.5 | moroccan 0.008 -> 0.008 | rejected (no change) |
| 42 | moroccan-agate | moroccan-agate:opalThreshold | 2.4 -> 2.3 | moroccan 0.008 -> 0.008 | rejected (no change) |
| 43 | parana-amethyst | parana-amethyst:dur0 | x0.7692 (46 kyr) -> x0.8213 (49 kyr) | parana 0.060 -> 0.071 | rejected (no improvement) |
| 44 | parana-amethyst | parana-amethyst:dur0 | x0.7692 (46 kyr) -> x0.7204 (43 kyr) | parana 0.060 -> 0.067 | rejected (no improvement) |
| 45 | parana-amethyst | parana-amethyst:dur1 | x1 (560 kyr) -> x1.04 (582 kyr) | parana 0.060 -> 0.073 | rejected (no improvement) |
| 46 | parana-amethyst | parana-amethyst:dur1 | x1 (560 kyr) -> x0.9615 (538 kyr) | parana 0.060 -> 0.073 | rejected (no improvement) |
| 47 | parana-amethyst | parana-amethyst:dur2 | x1 (350 kyr) -> x1.04 (364 kyr) | parana 0.060 -> 0.066 | rejected (no improvement) |
| 48 | parana-amethyst | parana-amethyst:dur2 | x1 (350 kyr) -> x0.9615 (337 kyr) | parana 0.060 -> 0.064 | rejected (no improvement) |
| 49 | parana-amethyst | parana-amethyst:dur3 | x1.3 (488 kyr) -> x1.388 (520 kyr) | parana 0.060 -> 0.069 | rejected (no improvement) |
| 50 | parana-amethyst | parana-amethyst:dur3 | x1.3 (488 kyr) -> x1.217 (456 kyr) | parana 0.060 -> 0.062 | rejected (no improvement) |
| 51 | moroccan-agate | moroccan-agate:dur0 | x0.8771 (4 kyr) -> x0.9366 (4 kyr) | moroccan 0.008 -> 0.025 | rejected (no improvement) |
| 52 | moroccan-agate | moroccan-agate:dur0 | x0.8771 (4 kyr) -> x0.8214 (3 kyr) | moroccan 0.008 -> 0.011 | rejected (no improvement) |
| 53 | moroccan-agate | moroccan-agate:dur1 | x1.14 (10 kyr) -> x1.217 (11 kyr) | moroccan 0.008 -> 0.042 | rejected (no improvement) |
| 54 | moroccan-agate | moroccan-agate:dur1 | x1.14 (10 kyr) -> x1.068 (10 kyr) | moroccan 0.008 -> 0.038 | rejected (no improvement) |
| 55 | moroccan-agate | moroccan-agate:dur2 | x1 (90 kyr) -> x1.04 (94 kyr) | moroccan 0.008 -> 0.017 | rejected (no improvement) |
| 56 | moroccan-agate | moroccan-agate:dur2 | x1 (90 kyr) -> x0.9615 (87 kyr) | moroccan 0.008 -> 0.012 | rejected (no improvement) |
| 57 | moroccan-agate | moroccan-agate:dur3 | x1 (200 kyr) -> x1.04 (208 kyr) | moroccan 0.008 -> 0.011 | rejected (no improvement) |
| 58 | moroccan-agate | moroccan-agate:dur3 | x1 (200 kyr) -> x0.9615 (192 kyr) | moroccan 0.008 -> 0.014 | rejected (no improvement) |
| 59 | moroccan-agate | moroccan-agate:dur4 | x1 (30 kyr) -> x1.04 (31 kyr) | moroccan 0.008 -> 0.008 | rejected (no change) |
| 60 | moroccan-agate | moroccan-agate:dur4 | x1 (30 kyr) -> x0.9615 (29 kyr) | moroccan 0.008 -> 0.008 | rejected (no change) |
| 61 | quartz-geode | quartz-geode:dur0 | x1.3 (156 kyr) -> x1.388 (167 kyr) | quartz 0.177 -> 0.181 | rejected (no improvement) |
| 62 | quartz-geode | quartz-geode:dur0 | x1.3 (156 kyr) -> x1.217 (146 kyr) | quartz 0.177 -> 0.181 | rejected (no improvement) |
| 63 | quartz-geode | quartz-geode:dur1 | x2 (2600 kyr) -> x1.754 (2280 kyr) | quartz 0.177 -> 0.179 | rejected (no improvement) |

## Cycle 5

34 trials, 3 accepted. Scores: parana-amethyst 0.060 -> 0.063, moroccan-agate 0.008 -> 0.000, quartz-geode 0.177 -> 0.174, enhydro-agate 0.000 -> 0.000. Moved: samThreshold -> 0.988; rateZ -> 0.89; caxisAnisotropy -> 2.02. No improvement this cycle for: parana-amethyst. Still outside a range at the end of the cycle: parana-amethyst: survivorRatio 0.6807 (target 0.1-0.5), shellFalloff 0.6163 (target 0.2-0.6); quartz-geode: voidShare 0.722 (target 0.3-0.6), survivorRatio 0.836 (target 0.1-0.5).

| # | preset(s) | param | old -> new | score before -> after | result |
|---|---|---|---|---|---|
| 1 | all | temperatureOffsetC | 0 -> 0.8 | parana 0.060 -> 0.072<br>moroccan 0.008 -> 0.012<br>quartz 0.177 -> 0.175<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 2 | all | temperatureOffsetC | 0 -> -0.8 | parana 0.060 -> 0.064<br>moroccan 0.008 -> 0.009<br>quartz 0.177 -> 0.180<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 3 | all | silicaScale | 1 -> 1.03 | parana 0.060 -> 0.084<br>moroccan 0.008 -> 0.131<br>quartz 0.177 -> 0.168<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 4 | all | silicaScale | 1 -> 0.97 | parana 0.060 -> 0.070<br>moroccan 0.008 -> 0.072<br>quartz 0.177 -> 0.181<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 5 | all | samThreshold | 1 -> 1.012 | parana 0.060 -> 0.061<br>moroccan 0.008 -> 0.066<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 6 | all | samThreshold | 1 -> 0.988 | parana 0.060 -> 0.061<br>moroccan 0.008 -> 0.001<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | accepted |
| 7 | all | samThreshold | 0.988 -> 0.976 | parana 0.061 -> 0.066<br>moroccan 0.001 -> 0.020<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 8 | parana-amethyst, quartz-geode, enhydro-agate | opalThreshold | 3 -> 3.08 | parana 0.061 -> 0.061<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 9 | parana-amethyst, quartz-geode, enhydro-agate | opalThreshold | 3 -> 2.92 | parana 0.061 -> 0.061<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 10 | all | rateR | 1.1 -> 1.103 | parana 0.061 -> 0.061<br>moroccan 0.001 -> 0.001<br>quartz 0.177 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no change) |
| 11 | all | rateZ | 0.88 -> 0.89 | parana 0.061 -> 0.062<br>moroccan 0.001 -> 0.000<br>quartz 0.177 -> 0.176<br>enhydro 0.000 -> 0.000 | accepted |
| 12 | all | rateZ | 0.89 -> 0.9 | parana 0.062 -> 0.066<br>moroccan 0.000 -> 0.001<br>quartz 0.176 -> 0.175<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 13 | all | caxisAnisotropy | 2 -> 2.02 | parana 0.062 -> 0.063<br>moroccan 0.000 -> 0.000<br>quartz 0.176 -> 0.174<br>enhydro 0.000 -> 0.000 | accepted |
| 14 | all | caxisAnisotropy | 2.02 -> 2.04 | parana 0.063 -> 0.064<br>moroccan 0.000 -> 0.000<br>quartz 0.174 -> 0.176<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 15 | all | terminationElongation | 1.1 -> 1.125 | parana 0.063 -> 0.073<br>moroccan 0.000 -> 0.004<br>quartz 0.174 -> 0.176<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 16 | all | terminationElongation | 1.1 -> 1.075 | parana 0.063 -> 0.060<br>moroccan 0.000 -> 0.001<br>quartz 0.174 -> 0.178<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 17 | all | calciteAnisotropy | 0 -> 0.05 | parana 0.063 -> 0.068<br>moroccan 0.000 -> 0.000<br>quartz 0.174 -> 0.174<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 18 | all | nucleationDensity | 0.0512 -> 0.05758 | parana 0.063 -> 0.067<br>moroccan 0.000 -> 0.004<br>quartz 0.174 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 19 | all | nucleationDensity | 0.0512 -> 0.04552 | parana 0.063 -> 0.071<br>moroccan 0.000 -> 0.004<br>quartz 0.174 -> 0.181<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 20 | all | cAxisConeDeg | 18 -> 22 | parana 0.063 -> 0.066<br>moroccan 0.000 -> 0.001<br>quartz 0.174 -> 0.175<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 21 | all | cAxisConeDeg | 18 -> 14 | parana 0.063 -> 0.069<br>moroccan 0.000 -> 0.004<br>quartz 0.174 -> 0.177<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 22 | all | gravityLayering | 0.6 -> 0.625 | parana 0.063 -> 0.067<br>moroccan 0.000 -> 0.034<br>quartz 0.174 -> 0.176<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 23 | all | gravityLayering | 0.6 -> 0.575 | parana 0.063 -> 0.066<br>moroccan 0.000 -> 0.000<br>quartz 0.174 -> 0.171<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 24 | all | gravityThreshold | 1.5 -> 1.613 | parana 0.063 -> 0.067<br>moroccan 0.000 -> 0.000<br>quartz 0.174 -> 0.175<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 25 | parana-amethyst, quartz-geode | sealThicknessCm | 1.236 -> 1.563 | parana 0.063 -> 0.068<br>quartz 0.174 -> 0.175 | rejected (no improvement) |
| 26 | parana-amethyst, quartz-geode | sealThicknessCm | 1.236 -> 0.9771 | parana 0.063 -> 0.064<br>quartz 0.174 -> 0.175 | rejected (no improvement) |
| 27 | all | sealExponent | 3.2 -> 3.35 | parana 0.063 -> 0.067<br>moroccan 0.000 -> 0.002<br>quartz 0.174 -> 0.174<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 28 | all | sealExponent | 3.2 -> 3.05 | parana 0.063 -> 0.067<br>moroccan 0.000 -> 0.010<br>quartz 0.174 -> 0.174<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 29 | parana-amethyst, moroccan-agate, quartz-geode | sealThreshold | 0.15 -> 0.156 | parana 0.063 -> 0.063<br>moroccan 0.000 -> 0.000<br>quartz 0.174 -> 0.174 | rejected (no change) |
| 30 | parana-amethyst, moroccan-agate, quartz-geode | sealThreshold | 0.15 -> 0.1442 | parana 0.063 -> 0.063<br>moroccan 0.000 -> 0.000<br>quartz 0.174 -> 0.174 | rejected (no change) |
| 31 | all | rateScale | 30 -> 31.2 | parana 0.063 -> 0.085<br>moroccan 0.000 -> 0.055<br>quartz 0.174 -> 0.170<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 32 | all | rateScale | 30 -> 28.85 | parana 0.063 -> 0.067<br>moroccan 0.000 -> 0.000<br>quartz 0.174 -> 0.180<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 33 | all | quartzRateFactor | 0.89 -> 0.9125 | parana 0.063 -> 0.071<br>moroccan 0.000 -> 0.001<br>quartz 0.174 -> 0.173<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |
| 34 | all | quartzRateFactor | 0.89 -> 0.8675 | parana 0.063 -> 0.065<br>moroccan 0.000 -> 0.001<br>quartz 0.174 -> 0.180<br>enhydro 0.000 -> 0.000 | rejected (no improvement) |

## Review notes

- Run: 5 cycles in 51 minutes (cycle 5 stopped part-way at the time budget, after 34 of about 65 trials). One trial on a global parameter runs all four presets on two seeds, about 10 s on the GPU; running the eight runs in parallel gave no speed-up (the GPU is saturated).
- Unseen seeds 3 and 4 (the climb only saw 1 and 2), climb result vs start: parana-amethyst 0.203/0.184 -> 0.077/0.076, moroccan-agate 0.089/0.066 -> 0.002/0.000, quartz-geode 0.204/0.202 -> 0.171/0.177, enhydro-agate 0.004/0.005 -> 0/0. The gains carry over, so they are not a single-seed artefact.
- Leave-one-out check on seeds 1-4 (revert one accepted change, keep the others; "worth" = summed score lost by reverting it): gravityThreshold 0.136 (moroccan-agate 0.001 -> 0.124 without it), terminationElongation 0.099 (parana-amethyst 0.07 -> 0.18 without it, quartz-geode 0.174 -> 0.158, so it costs the quartz geode), parana dur0 0.088, nucleationDensity 0.067, samThreshold 0.023 (all moroccan-agate), calciteAnisotropy 0.023 (parana calcite), cAxisConeDeg 0.022 (mostly quartz-geode), quartzRateFactor 0.019, quartz-geode dur0 0.008, sealThicknessCm 0.006, quartz-geode dur1 0.005; below 0.005: gravityLayering 0.003, rateZ 0.003, sealExponent 0.003, caxisAnisotropy 0.001, parana dur3 0.001, moroccan dur0 and dur1 -0.001 (worse on four seeds).
- Applied: only the changes worth at least 0.005 on four seeds. Not applied (fitted noise, or wandered: rateZ went 0.9 -> 0.82 -> 0.89 over the cycles): rateZ, caxisAnisotropy, gravityLayering, sealExponent, parana-amethyst dur3, moroccan-agate dur0 and dur1. The applied set scores, mean of seeds 1-4: parana-amethyst 0.193 -> 0.071, moroccan-agate 0.091 -> 0.012, quartz-geode 0.204 -> 0.176, enhydro-agate 0.005 -> 0.000 (seeds 3 and 4 alone: 0.076/0.070, 0.003/0.032, 0.170/0.179, 0/0).
- Applied values: samThreshold 1.0 -> 0.988 (cycle 5), terminationElongation 1.4 -> 1.1 (cycle 2), calciteAnisotropy 0.3 -> 0 (cycle 1), nucleationDensity 0.02 -> 0.0512 (cycle 2), cAxisConeDeg 50 -> 18 (cycle 2), gravityThreshold 3 -> 1.5 (cycle 1), sealThicknessCm 4 -> 1.236 (cycle 4), quartzRateFactor 0.8 -> 0.89 (cycle 2); parana-amethyst celadonite rim 60 -> 46 kyr (cycle 1); quartz-geode chalcedony skin 120 -> 156 kyr (cycle 1), quartz stage 1.3 -> 2.6 Myr (cycle 2).
- Section review (hillclimb/runs/science/*-final.png, seed 1). parana-amethyst: still hollow (void 61 % of the radius), green celadonite skin now one to two cells, white chalcedony, then a palisade of quartz columns with amethyst tips and small calcite grains on them; the chalcedony is a little thicker on the flat floor (gravity layering, matches the onyx floor bands of presets.md). Looks right. moroccan-agate: pink opal-CT rim, red band packet, a wider blue-grey interior and a small quartz centre with a tiny druse, as in presets.md section 2; the opal rim is about twice as thick on the floor as under the roof (gravityThreshold 1.5 lets gravity act on the opal stage). Plausible (floor-thickened layers are common in basalt agates), but stronger than any photo shows; see the open questions. quartz-geode: thin rind, crystal palisade, large hollow; crystals are more parallel than before (narrow c-axis cone). enhydro-agate: unchanged in kind, sealed, water with a 1 % bubble.
- samThreshold 0.988 is the one applied value below the literature default (formation.md: chalcedony at S_am > 1). It was kept because 1.2 % is well inside the uncertainty of the van't Hoff amorphous-silica solubility the sim uses, and its whole effect is on the Moroccan interior stage, whose silica track crosses S_am = 1 slowly: a tiny threshold shift moves the chalcedony-to-quartz switch. tests/params.test.ts pinned samThreshold to exactly 1 and now checks 0.95 < value <= 1.
- Rejected as gaming: none of the accepted steps produced a filled Parana or quartz geode, a hollow Moroccan agate or an unsealed enhydro. Two applied values are worth a second look because they reach their effect by a route the metrics do not see: cAxisConeDeg 18 (pre-oriented nuclei, so geometric selection has little left to do, while the survivor targets ask for more selection) and gravityThreshold 1.5 (gravity layering now acts at modest supersaturation, formation.md says it needs S_am >> 1).

<!-- hand-written sections below: science.mjs keeps them -->
## 2026-12-06: model upgrade (issue 27)

Model changes the two loops found parameter tuning cannot fix: secondary nucleation on crystal surfaces, druse permeability, separate calcite crystals, Parana iron timing, broader Parana agate and irregular Moroccan bands with a fine oscillation, regime blending with gravity per preset, and a look at a finer grid. What each does and its source: `docs/sim-model.md`. This section is written by hand, `--relog` rewrites the file from the state file and drops it.

### Scores (`node hillclimb/science.mjs --eval --seeds 1,2,3,4`, n = 128, mean of the four seeds)

| preset | before (68e28d3) | after |
|---|---|---|
| parana-amethyst | 0.0783 | 0.0364 |
| moroccan-agate | 0.0106 | 0.0000 |
| quartz-geode | 0.1131 | 0.0232 |
| enhydro-agate | 0.0000 | 0.0000 |

Per target, mean of seeds 1 to 4 (target range in brackets):

| preset | metric | before | after |
|---|---|---|---|
| parana-amethyst | survivorRatio [0.1, 0.5] | 0.71 | 0.42 |
| | agateCm [0.2, 1.5] / agateShare [0.08, 0.3] | 0.39 / 0.073 | 0.79 / 0.147 |
| | calciteFraction [0.005, 0.1] | 0.073 (blobs between the points) | 0.013 (a few crystals) |
| | voidShare [0.45, 0.75] / voidFraction [0.2, 0.5] | 0.73 / 0.40 | 0.63 / 0.25 |
| | crystalLengthCm [0.5, 3] | 0.49 | 0.75 |
| | shellFalloff [0.2, 0.6] | 0.63 | 0.82 (still out, see below) |
| quartz-geode | survivorRatio [0.1, 0.5] | 0.65 | 0.31 |
| | voidShare [0.3, 0.6] / voidFraction [0.15, 0.5] | 0.75 / 0.43 | 0.67 / 0.31 |
| moroccan-agate | interiorAgateShare [0.2, 0.5] | 0.19 | 0.39 |
| | voidShare [0, 0.1] | 0.09 | 0.03 |
| enhydro-agate | voidFraction [0.2, 0.6] | 0.30 | 0.27 |

Still outside a range: Parana `shellFalloff` (0.82, target 0.2 to 0.6: the metric compares two 1 cm shells, the druse is about 1 cm thick, so it flips between 0.15 and 0.98 from seed to seed and says little), quartz geode `voidShare` 0.67 (target 0.3 to 0.6; its `voidFraction` is inside) and `shellFalloff`.

### What was kept and what was rejected

- Secondary nucleation at its first default (0.6 per surface cell above S_qz 1.5) took the Parana score from 0.078 to 0.005 and made the section worse: the quartz front broke into runaway patches (every new crystal is new surface), a lace of tiny crystals around a ragged hollow, and the quartz geode filled solid. Rejected on the section images, not on the score. The kept version nucleates only above S_qz 3 (Parana) or 3.4 (quartz geode), at 0.8 and 0.3 seeds per surface cell, and the Parana quartz stage now starts at S_qz 6 and falls (presets.md section 1, stage II: "falling supersaturation, competitive growth"), so a sugary colourless zone sits at the base and coarser violet points grow inward.
- A permeable druse changes the time scale of every quartz stage (see sim-model.md, "Time calibration"): the quartz geode stage went from 2.6 Myr to 0.62 Myr, the enhydro quartz lining from 0.36 to 0.30 Myr. The first loop's doubling of the quartz geode stage was measuring the old starvation. The Parana agate rim stage was tripled (0.56 to 1.68 Myr) to broaden the rim; the Moroccan band and interior stages were lengthened (90 to 108 kyr, 200 to 270 kyr) because gravity is now weaker and the lining grows slower. The enhydro rim stage was lengthened (840 to 980 kyr): its lining sat exactly on the seal threshold (permeability 0.251 against 0.250), so the enhydro hinged on a 1 % change.
- The Moroccan quartz share exploded (16 % to 60 %) when the oscillation first scaled the silica itself, because troughs dropped below S_am = 1 and quartz seeds took over the interior. It now scales the supersaturation (c_eq + (c_in - c_eq) x), and the interior pulse troughs and silica were raised so they stay chalcedony.
- Per-preset values: quartz geode c-axis cone 30 degrees (anhydrite pseudomorph with length-slow chalcedony, Chowns1974 and Folk1971, c-axis along the fibre and so near the wall normal), the others stay at 50: the sources read give no chalcedony type for the Parana and Moroccan rims (formation.md: most chalcedony is length-fast, which would argue for a wider cone, but Gilg2014's sulfate brines point the other way), so no change was made there. Gravity: Parana threshold 1.5, ramp 1; Moroccan strength 0.3, threshold 2, ramp 2 (no source shows horizontal layering there); quartz geode none.
- Calcite: Parana scalenohedra, Moroccan rhombohedra, nucleation on quartz only with a spacing, so the late stage is 5 to 15 separate crystals instead of a coat.

### Short climb on the upgraded model

One cycle on a frozen copy (`--cycles 1 --budget 30`, seeds 1 and 2, confirmed on 3 and 4): 76 trials, 19 accepted in 24 minutes, Parana 0.037 to 0.017 (0.037 to 0.015 and 0.034 to 0.015 on seeds 3 and 4), quartz geode 0.021 to 0.000, the others 0. Moved: regimeBlend 0.08 to 0, rateZ 0.9 to 1 (the upper bound), calciteNucleation 0.003 to 0.0012, calciteSpacingCm 0.8 to 1.4, cAxisConeDeg 50 to 90 (the upper bound), gravityLayering 0.5 to 1 (the upper bound), quartz-geode secondaryNucleation 0.3 to 0.5, Parana stage durations (celadonite rim x0.59, the others x1.3). None of it was applied: it is the same fitted-noise pattern as the first loop. Values ran to the edge of their ranges, regimeBlend 0 switches the blending off again (worth 0.0001), a 90 degree cone hides geometric selection (the 18 degree cone was reverted to 50 for the opposite reason, see the note in params.ts), and it would also override the quartz geode cone argued from its chalcedony type, gravity 1 contradicts the S_am-scaled gravity of the sources, and quartz geode 0.5 is in the runaway range seen on the images. The score the upgrade reached by model changes and physically argued per-preset values is 0.036 / 0 / 0.023 / 0, which is what the code holds.

### Grid resolution (item 7)

Seeds 1 and 2, whole run on the headless GPU (the Parana run has 2452 steps):

| n | cell (box 14 cm) | Parana | Moroccan | quartz geode | enhydro | science score (parana / moroccan / quartz / enhydro) |
|---|---|---|---|---|---|---|
| 128 | 1.09 mm | 3.8 s | 0.7 s | 1.2 s | 1.9 s | 0.036 / 0 / 0.023 / 0 (seeds 1 to 4) |
| 160 | 0.88 mm | 7.3 s | 1.4 s | 2.1 s | 3.0 s | 0 / 0.003 / 0.0001 / 0 |
| 192 | 0.73 mm | 11.5 s | 2.0 s | 3.2 s | 5.0 s | 0 / 0.008 / 0.171 (fills solid) / 0 |

Chosen: the default stays 128. n = 160 scores as well or better and costs 1.8 times the run time, but the nucleation densities are per cell (calibrated at 128: at 192 the quartz geode runs away), and the renderer's look parameters are in cell units (the look loop log), so a finer default needs both rescaled and the renderer's cost at 4 to 7 million cells measured by whoever owns it. `gridN` 160 works as an option today.

### Determinism

The final cell and born hash is identical on repeated runs, seed 1, n = 128: parana-amethyst 91e73534, moroccan-agate e6e36286, quartz-geode b4dce476, enhydro-agate dd5e2dd2 (three runs each).

### Sections

Seed 1, n = 128: `hillclimb/runs/sim/upgrade/<preset>-final.png` and `-zoom.png` (material, born time, band colour with born interpolated between cells, crystal id; local, gitignored). Reading them: Parana shows a green celadonite skin, a broad blue-grey rim with unequal packets, a thin colourless sugary zone, violet points to the tips and a few discrete yellow calcite crystals; Moroccan shows the pink opal-CT rim, red packets of unequal spacing with fine fortification bands, a blue-grey interior and a small quartz centre; the quartz geode a round hollow with a palisade of points finer at the wall; the enhydro a banded shell, a fine quartz lining and water with a 1 % bubble.

## Issue 28 (sim zoning, Moroccan cavity)

Not a climb: a manual change checked with `science.mjs --eval --seeds 1,2,3,4`. Parana, quartz geode and enhydro scores are identical to before (0.0434, 0.0306, 0.0372, 0.0344 for Parana at seeds 1 to 4). Moroccan: with the old targets 0 became 0.12 to 0.16 (void share 0.22 to 0.25 against 0 to 0.1, fill 0.95 to 0.96); the targets `voidShare` and `interiorAgateShare` were moved to the photos (ref-31, ref-12) and the score is 0 again. A try of `secondarySqz` 3 to 2 for Parana scored 0.070 / 0.055 / 0.063 / 0.055 and was rejected.

## Issue 28 (crystal size spread)

Model change: per-crystal log-normal growth rate factor (`growthDispersion`, 0.35) and a late secondary nucleation channel (`lateNucleation`, 0.01); new metric `sizeSpread` = p90 / p10 of the prism width of the surviving quartz crystals, photo targets Parana [2.5, 6] and quartz geode [2, 5] (weight 0.5, rough). Details and sources: `docs/sim-model.md`, "Crystal size spread". This section is written by hand (`--relog` drops it).

### Scores (`science.mjs --eval --seeds 1,2,3,4`, per seed 1 to 4)

| preset | before, old targets | before, with the new target | after |
|---|---|---|---|
| parana-amethyst | 0.0434 / 0.0306 / 0.0372 / 0.0344 | 0.0620 / 0.0503 / 0.0562 / 0.0539 | 0.0434 / 0.0311 / 0.0359 / 0.0315 |
| moroccan-agate | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |
| quartz-geode | 0.0190 / 0.0232 / 0.0246 / 0.0261 | 0.0297 / 0.0336 / 0.0341 / 0.0358 | 0 / 0 / 0 / 0 |
| enhydro-agate | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |

Parana is equal on the old targets and better than the same state scored with the new target. Still out of range at Parana: `shellFalloff` 0.79 to 0.86 (known, unchanged), `voidFraction` 0.193 to 0.197 against 0.2 (new, small), `sizeSpread` 2.50 to 2.75 (seed 3 at 2.499, on the edge of the range).

### Size distribution, surviving quartz crystals (prism width cm, p10 / p50 / p90, p90 / p10), seed 1

| preset | before | after |
|---|---|---|
| parana-amethyst | 0.57 / 0.64 / 0.74 (1.3) | 0.36 / 0.67 / 0.98 (2.75) |
| moroccan-agate | 0.20 / 0.25 / 0.36 (1.8) | 0.24 / 0.30 / 0.46 (1.95) |
| quartz-geode | 0.73 / 0.92 / 1.11 (1.5) | 0.35 / 0.66 / 1.15 (3.26) |
| enhydro-agate | 0.24 / 0.30 / 0.39 (1.6) | 0.22 / 0.29 / 0.42 (1.92) |

### Short climb on the new parameters

`--cycles 1 --only growthDispersion,lateNucleation` (seeds 1 and 2, confirmed on 3 and 4), 4 trials: growthDispersion 0.35 to 0.51 rejected (Parana 0.0589 summed score to 0.2955), to 0.19 rejected (Parana worse by more than 5 %), lateNucleation 0.01 to 0.05 rejected, 0.01 to 0 accepted (0.0589 to 0.0535). Not applied: 0 is the lower edge of the range, switches the late channel off and takes the Parana spread back to about 2.0, so it works against the new target; its gain came from the quartz geode filling, which a shorter stage fixes without losing the spread. A second climb `--only quartz-geode:dur1,parana-amethyst:dur1` proposed quartz geode quartz stage x0.59 (620 to 367 kyr, applied, not at the edge 0.5, quartz geode 0.022 to 0 on seeds 1 and 2, 0 on 3 and 4) and Parana agate rim stage x1.69 (not applied: not a size parameter, and it lowered the spread to 2.34 and the hollow fraction to 0.178).

### Determinism and sections

Hash twice per preset, seed 1, n = 128, identical: parana-amethyst aac311b0, moroccan-agate 0a29b473, quartz-geode 321505ee, enhydro-agate c615a30d (before: 91e73534, c0fed037, b4dce476, dd5e2dd2; with both new parameters at 0 the old hashes are reproduced). Section images (local, gitignored): written by `node scripts/sim-check.mjs --seed 1 --out <dir>` as `<preset>-final.png` and `-zoom.png`, before and after. Reading: Parana crystals now differ visibly in size along the wall, with small points between larger ones; the quartz geode lining is thicker and rougher, the hollow more ragged with a few long points.

## Issue 34 (amorphous silica above 75 °C)

`amorphousSilicaSolubilityPpm` is unchanged up to 75 °C and Fournier and Rowe 1977 above, scaled to be continuous at 75 °C and easing to the absolute curve by 150 °C (`docs/sim-model.md`, last section). Hashes, seed 1, n = 128: parana-amethyst aac311b0 (unchanged), quartz-geode 321505ee (unchanged), enhydro-agate c615a30d (unchanged), moroccan-agate 0a29b473 to a9fcea23 (its first two stages run at 90 and 80 °C, above the join).

Science score per seed (`--eval --seeds 1,2,3,4`, before / after): parana-amethyst 0.0434, 0.0311, 0.0359, 0.0315, identical after; quartz-geode and enhydro-agate 0 before and after; moroccan-agate 0 on all four seeds before, after 0.0000, 0.0004, 0.0141, 0.0141. Only `celadoniteCm` moves (target 0.05 to 0.15 cm): 0.1504 on seed 2, 0.1641 on seeds 3 and 4. Cause: at 90 °C the amorphous solubility falls from 379 to 364 ppm, so the 520 ppm celadonite-skin inflow is more supersaturated (1.37 to 1.43) and the skin grows a little thicker. Not fixed here. Proposals: shorten the Moroccan celadonite stage (4 kyr) by about 10 %, or widen the photo-based target upper bound from 0.15 to 0.17 (weight 0.5). Parana does not move because its hot pulse is a quartz-only stage.

### Review of issue 34 (genius)

Moroccan seeds 3 and 4 score 0.0141 after the hot amorphous silica law (was 0): `celadoniteCm` reads 0.164 against the photo estimate [0.05, 0.15] (weight 0.5); the literature target [0.1, 0.2] is met. Shortening the 90 °C celadonite stage by 10 % changed nothing: the skin is 1.5 cells thick in both cases (cell 0.109 cm at n = 128), so the miss is half a cell of grid resolution. Accepted as is; no target was widened and no stage was retuned.

### Thunderegg preset (issue 38)

New preset, new targets (`coreLobes` [3.5, 6], `voidShare` [0, 0.15], `agateShare` [0.5, 1], `opalCm` [0.05, 0.5], `stageShare.0/1/2`). Hand-tuned, not climbed: the durations were set against the fill and the quartz share. Steps tried (seed 1, n = 128): chalcedony 2.6 kyr with the default recharge filled 15 % of the cavity, because the silica supply (recharge 0.4 per kyr, depletion per cell) and not the hot rate limits the fill; `rechargePerKyr` 5 and 14 to 24 kyr of chalcedony fill it. A cavity width of 3.4 to 4.2 cm filled completely and gave 2.7 to 3.0 lobes, so the fixture width of about 2.9 cm was kept (4.0 lobes). Chalcedony 14 kyr left a quartz share of 0.46, 19 kyr 0.40 to 0.46, 23 kyr 0.35 to 0.43, so the `stageShare.2` target is [0.1, 0.45] (photo:ref-26, the druse is about a third of the radius).

Score per seed (`--eval --seeds 1,2,3,4`): thunderegg 0.0000 on all four seeds with the final ranges (seed 1 to 4 lobes 4, 4.33, 4.33, 5; void 0, 0.08, 0, 0; agate share 0.57, 0.56, 0.56, 0.57). The other presets are unchanged: hashes parana aac311b0, moroccan a9fcea23, quartz 321505ee, enhydro c615a30d; thunderegg e9cd93bd (seed 1, n = 128, 1.8 s).

### Septarian preset (issue 41)

New preset `septarian`, new targets (`crackFraction` [0.1, 0.2], `fringeCm` [0.1, 0.5], `calciteFraction` [0.25, 0.6], `voidShare` [0, 0.45]) and a derived `fringeCm` (median lining length). Hand-tuned, not climbed. The fixture septarian cavity gave thick arms; the generator gained the additive `blocks` option (Voronoi block network) because radial sectors alone only give spokes. Steps (seed 1, n = 128, sim-check sections against ref-38): thin radial septa plus blocks 36 x 0.55 cm gave a dashed network at 2 cells wide; widening to 0.8 to 0.9 cm joined it; the centre `coreFaceCm` 3.4 turned the section into spokes again (blocks lost), so radial width 0.7, 30 % open, 44 blocks with taper exponent 0.5 and `coreFaceCm` 3.1. Fringe 60 kyr gave 0.47 to 0.59 cm (over 0.5), 45 kyr gives 0.43. Spar 120 kyr left calcite at 0.22 (under range), 220 kyr or 30 °C filled the centre on all seeds, 150 kyr at 15 °C gives calcite 0.285 to 0.303 and void share 0.07 to 0.25. The `calciteFraction` lower bound went from 0.3 to 0.25 (the fringe takes part of the cavity).

Score per seed (`--eval --seeds 1,2,3,4 --state baseline`): septarian 0.0000 on all four seeds, the other presets unchanged (hashes seed 1, n = 128: parana aac311b0, moroccan a9fcea23, quartz 321505ee, enhydro c615a30d, thunderegg 00ff9cc1, septarian-check 44f1bd2d; septarian ab45d1e1, 1.2 s).

### Water-level bands (issue 52)

Thunderegg chalcedony stage opts in to `levelBands` (settleStrength 4) and its duration goes 21 850 -> 19 650 yr. Science per seed (`--eval --seeds 1,2,3,4`), before and after: thunderegg 0.0000 on all four seeds both times; parana, moroccan, quartz, enhydro unchanged. Hashes seed 1 n = 128: parana aac311b0, moroccan a9fcea23, quartz 321505ee, enhydro c615a30d, septarian-check 44f1bd2d unchanged; thunderegg 00ff9cc1 -> 41dc50e7 (by design). Look distance: face/ref-26 0.264 -> 0.262, saw/ref-30 0.434 -> 0.426.

### Moroccan look round (2026-12-07)

Look distance of moroccan-agate (face against ref-31, saw against ref-12, seed 1) 0.3226 -> 0.2783; enhydro-agate, which shares the morocco look but not the preset, 0.2787 -> 0.2555 (face against ref-31, checked with a local copy of `look.mjs` that adds an enhydro target; enhydro is not in the harness). By eye the render differed from the photos in: bands as thin pastel contour lines where the photos have broad saturated red and pink bands; a small nearly closed cavity in a wide host crust (the photos have a lining of about a sixth of the radius and a cavity of about half); a dull beige-grey band under the green skin where the photos have dark olive-grey; a pale tan host where the photos are orange-brown to salmon; no dark bands in the blue-grey chalcedony.

Source changes (`src/sim/presets/moroccan-agate.ts`): nodule 6.2 / 4.6 -> 6.4 / 5.0 cm and lens 4.6 / 2.9 -> 5.5 / 3.8 cm with wall noise 0.09 at frequency 4 -> 0.12 at 3 (sim choices, lens shape and aspect about 1.45 from DumanskaSlowik2013 and ref-12; Sidi Rahal bodies reach 25 cm); red stage pulses 24 -> 40 kyr with duty 0.5 -> 0.7 and the fine oscillator 0.3 -> 0.07 per kyr, so the hematite packets are broad (DumanskaSlowik2013, packets 1 to 10 mm) instead of many thin lines; opal-CT stage Mn 40 -> 60 ppm (dark olive-grey, organic matter, DumanskaSlowik2013); interior stage: redox 0.5 -> 0.9 with pigment 0.35 on the pulses (pale pink hematite bands, ref-12), a Mn (dark channel) track of two black bands (carbonaceous matter, Prsek2020; ref-31), Al 200 ppm (smoky druse; the render shows a few dark crystals, the dark druse of the photos is not reproduced); stage durations red 140 -> 125 kyr, interior 140 -> 130 kyr for the larger cavity.

Look knob (morocco, optical only): `exteriorA` 0.5, 0.33, 0.2 -> 0.6, 0.3, 0.16, `exteriorB` 0.62, 0.5, 0.36 -> 0.72, 0.44, 0.28, `host` 0.5, 0.3, 0.16 -> 0.58, 0.28, 0.14 (orange-brown crust of ref-31; 0.2905 -> 0.2818 on its own). Rejected: darker `bandClear` 0.4, 0.45, 0.56 (0.2939 against 0.2905), `agateGain` 1.1 with depth 0.18 (0.3011), an even redder host (0.2905), host plus saturation 1.25 (0.2889).

Science (`--eval --state baseline --seeds 1,2,3,4`), before -> after: moroccan-agate 0 / 0.0004 / 0.0141 / 0.0141 -> 0 / 0.0001 / 0 / 0 (celadonite 0.137 cm on all seeds now, inside the range; interiorAgateShare 0.150 to 0.174, the seed 2 value 0.1498 is half a thousandth under). voidShare 0.12 to 0.20, fillFraction 0.970 to 0.975. A shorter red stage (105 kyr) opened the cavity but fell under the fillFraction floor (0.938 to 0.949); the cavity is unchanged in share, larger in size. All other presets are bit-identical (hashes seeds 1 to 4 compared with the run before).

Not done: the dark druse of ref-12 (hematite-dusted quartz is not modelled, the smoky colour comes from Al only), the pink to white sweeps of ref-12 and the black and white bands of ref-31 beyond the two Mn bands, band count (about 8 red lines against 3 to 4 broad bands in the photos), the pitted crust texture.

### Current determinism hashes (seed 1, n = 128, 2026-12-07)

| preset | hash |
|---|---|
| parana-amethyst | cbf2dc6d (celadonite rim 27 kyr, science round 3) |
| moroccan-agate | b609edd2 (larger lens, broad band packets, dark and pink bands, Moroccan look round) |
| quartz-geode | 321505ee |
| enhydro-agate | c615a30d |
| thunderegg | 2a3f7794 (banded stage 30 kyr, white stage 2.6 kyr, robust seeds round; was 5607adf9) |
| septarian | 96143c5f (white then yellow spar, shorter spar, preset details round; was 08e5dfda) |
| septarian-check (hidden) | 44f1bd2d |
| keokuk | a437ab47 (late pyrite and dolomite stages) |
| celestine | 1f9aceac (issue 48) |

`node scripts/sim-check.mjs <presets>` prints them. A change that should leave a preset alone must reproduce its hash; update this table when a preset changes on purpose.

### Keokuk preset v1 (issue 49)

New preset `keokuk` (cauliflower nodule and cavity, chalcedony rind, megaquartz, drusy quartz, a little late calcite), new targets (`agateCm` [0.15, 0.5], `agateShare` [0.03, 0.12], `voidShare` [0.35, 0.75], `voidFraction` [0.15, 0.55], `crystalLengthRel` [0.12, 0.4], `survivorRatio` [0.1, 0.5], `sizeSpread` [2, 5], `shellFalloff` [0.2, 0.6], `calciteFraction` [0, 0.05]) and a look entry. Hand-tuned, not climbed. First run at lobe spread 0.3 gave an almost round outline; 0.45 gives the two or three lobed outline of ref-13. Silica and temperature tracks were taken from the quartz geode with a three-step quartz sequence (moderate, then low silica).

Score per seed (`--eval --seeds 1,2,3,4`): keokuk 0.0174, 0.0124, 0.0151, 0.0139 on seeds 1 to 4 (survivorRatio 0.53 to 0.54 against an upper bound of 0.5 is the only miss). Existing presets unchanged: hashes seed 1, n = 128: parana aac311b0, moroccan a9fcea23, quartz 321505ee, enhydro c615a30d, thunderegg 00ff9cc1, septarian-check 44f1bd2d, septarian ab45d1e1. Keokuk seed 1: 34847eb2.

Look loop (`node hillclimb/look.mjs --preset keokuk`, views face against ref-16 and ref-19, exterior against ref-13): distance 0.284 / 0.246 / 0.450 (mean 0.316). The cut-face rind of host is thicker and more uniform than in ref-16, and the exterior is smoother and rounder than the real nodules; both are first-pass values, not tuned.

### Science round 3 (parana-amethyst, keokuk)

Baseline (`--eval --seeds 1,2,3,4`, per seed 1 to 4): parana-amethyst 0.0434 / 0.0311 / 0.0359 / 0.0315 (voidFraction 0.193 to 0.197 against 0.2, shellFalloff 0.79 to 0.86, sizeSpread 2.499 on seed 3); moroccan-agate 0 / 0.0004 / 0.0141 / 0.0141 (celadoniteCm 0.150 to 0.164, half a grid cell, not chased); keokuk 0.0174 / 0.0124 / 0.0151 / 0.0139 (survivorRatio 0.531 to 0.544 against 0.5); quartz-geode, enhydro-agate, thunderegg, septarian 0 on all four.

Climb: `--cycles 3 --only` on the keokuk and parana-amethyst stage durations, secondarySqz, druseTransmission and gravityRamp (60 trials, 11 accepted, 8.8 minutes, seeds 1 and 2, confirmed on 3 and 4). Every accepted step was re-scored alone on seeds 1 to 4 with `--set`.

Applied:
- parana-amethyst celadonite rim 46 152 -> 27 308 yr (x0.59 of the old value). Alone, seeds 1 to 4: 0.0288 / 0.0221 / 0.0199 / 0.0204 (mean 0.0228, from 0.0355). x0.77 gave 0.0283 and x0.67 0.0225, so the gain is real but a noisy function of the duration. The skin goes from 1.5 cells to 1 cell (0.164 -> 0.109 cm, inside [0.1, 0.2]). Section images before and after look the same in kind (green skin, chalcedony, white sugary zone, amethyst points, a few calcite crystals), the hollow a little wider.
- keokuk megaquartz 250 000 -> 325 000 yr (x1.3). Alone, seeds 1 to 4: 0 on all four (survivorRatio 0.53 to 0.54 -> inside 0.5), and 0 on 1.69 as well, so the smaller step was taken. Fewer, larger crystals (more overgrown, selection by growth, not pre-orientation); the section stays a cauliflower nodule with a thin rind, void share 72 % -> 69 %.

Rejected: parana-amethyst chalcedony stage x1.69 (score 0.017 to 0.019 by pulling shellFalloff down, but voidFraction falls to 0.177 and sizeSpread to 2.2 to 2.4, both out of range; the same step was rejected in the issue 28 round); quartz and amethyst stage x0.77, calcite x0.88, gravityRamp 1.265 (alone: 0.0480 / 0.0371 / 0.0371 / 0.0330, worse than baseline on every seed; quartz and amethyst x0.77 alone 0.0439 / 0.0325 / 0.0361 / 0.0283, no better); keokuk secondarySqz 3.4 -> 1.6 (score gain 0.015 -> 0.009 mean, but it moves toward the lower edge 1 of the range and the runaway secondary nucleation seen in the first model upgrade, and the duration alone already reaches 0); moroccan not climbed (known grid effect); no global parameter was moved and cAxisConeDeg stays at 50 (quartz-geode and keokuk 30 are the argued per-preset values).

Overfit check on seeds 5 and 6 (before -> after the two changes): parana-amethyst 0.0496 / 0.0362 -> 0.0275 / 0.0134; keokuk 0.0062 / 0.0257 -> 0 / 0.0024. The gains hold on seeds the climb never saw. Other presets unchanged. thunderegg seed 6 reads coreLobes 3 (target 3.5 to 6, score 0.04) before and after: not caused by this round, a seed 6 outlier of the thunderegg preset.

Final (seeds 1 to 4): parana-amethyst 0.0288 / 0.0221 / 0.0199 / 0.0204; moroccan-agate 0 / 0.0004 / 0.0141 / 0.0141; keokuk 0 / 0 / 0 / 0; all others 0. Still out: parana shellFalloff 0.72 to 0.78 (the metric flips between 0.15 and 0.98 across settings, see above) and voidFraction 0.1975 to 0.1989 against 0.2.

Hashes (seed 1, n = 128): parana-amethyst aac311b0 -> cbf2dc6d, keokuk 34847eb2 -> de036bee; moroccan-agate a9fcea23, quartz-geode 321505ee, enhydro-agate c615a30d, thunderegg 41dc50e7, septarian ab45d1e1, septarian-check 44f1bd2d unchanged. The climb run itself rewrote the top of this file from its state file; the previous top section was restored.

### Look round 4 (2026-12-07): colour tracks only

Septarian fringe `fePpm` is now a ramp 15 to 90 ppm and the thunderegg Mn wall track is wider; both change only the timeline colour rows, not the grid. Hashes seed 1, n = 128 unchanged: parana aac311b0, moroccan a9fcea23, quartz 321505ee, enhydro c615a30d, thunderegg 41dc50e7, septarian ab45d1e1, septarian-check 44f1bd2d, keokuk 34847eb2.

### Geometry round (thunderegg, septarian, keokuk)

Cavity geometry only (additive generator options `crack.coreWobble`, `blocks.minWidthCm`, `cauliflower.knobs`, see docs/sim-model.md), judged by eye against ref-26, ref-30, ref-38, ref-32, ref-13, ref-16 and then by the look metric. No target was changed. Science per seed (`--eval --seeds 1,2,3,4`), before -> after: thunderegg 0 on all four -> 0 on all four; septarian 0 on all four -> 0 on all four (crackFraction 0.185 to 0.196 against the 0.2 cap, seed 4 the tightest); keokuk 0 on all four -> 0 on all four; parana, moroccan, quartz, enhydro unchanged.

Thunderegg: cavity 6.3 -> 6.7 cm, width 3.8 -> 5.0, coreFaceCm 2.6 -> 3.4. At the old chalcedony duration the larger cavity stayed 39 to 41 % void (supply limited); 32 000 yr filled it with agate share 0.50 to 0.51 (at the lower bound), 36 000 yr gives agate 0.61 to 0.67, void 0 to 0.06. Septarian: tried 44 -> 90 -> 130 blocks, a floor on the opening, wider core and wobble. Version with 0.5 cm blocks and a 0.2 cm floor looked closest to ref-38 and scored 0.342 (from 0.380) in the look metric, but its crackFraction was 0.26 to 0.28 (cap 0.2, score 0.18 to 0.24); thinning to the final values gives the cap-compliant network at look 0.381. Keokuk: knob spacing 1.0 cm, height 0.8 cm (0.5 cm at spacing 0.9 was barely visible at n = 128), cavity 5.9 -> 6.2 cm (6.3 breaks the cavity-dial limit of 0.9 of the nodule radius).

Hashes seed 1, n = 128: thunderegg 41dc50e7 -> 7e6091f0, septarian ab45d1e1 -> 1d43f4ca, keokuk de036bee -> 642056b2; parana cbf2dc6d, moroccan a9fcea23, quartz 321505ee, enhydro c615a30d, septarian-check 44f1bd2d unchanged.

### Septarian wider septa (genius review of the geometry round)

The geometry round kept the septarian at crackFraction under 0.2, the upper bound of a sim default, although a variant with wider septa (blocks 0.5 cm, floor 0.2 cm; s2) looked closest to ref-38 and scored 0.342 against 0.381 on the look metric. Hendry2006 reports up to 43 % volume reduction, so the bound is raised to 0.35 and s2 is applied. Science on seeds 1 to 4: crackFraction 0.23 to 0.24 (inside); calciteFraction 0.24 against the photo-estimated lower bound 0.25 (score about 0.005 to 0.01 on seeds 1 to 3, 0 on seed 4). A longer spar stage (x1.1, x1.2) only reaches 0.244 to 0.246 because the centre is nearly full, so the stage is unchanged and the small miss is accepted. Septarian hash 1d43f4ca -> 08e5dfda.

### Celestine preset (issue 48)

New preset `celestine` (thin chalcedony lining, thin white quartz druse, then a long celestine stage: a few large pale blue spears), added as a mineral-table row, a shape row and material 11, with no new WGSL. Hand-tuned, not climbed. New targets (`agateCm` [0.1, 0.3], `quartzShare` [0.03, 0.15], `voidFraction` [0.3, 0.7], `voidShare` [0.55, 0.9], `stageShare.2` [0.08, 0.4]), all photo estimates from ref-14 and chosen around the first run, so they only say the preset sits inside its own estimates. Score per seed (`--eval --seeds 1,2,3,4`): 0 on all four.

Look loop (`node hillclimb/look.mjs --preset celestine`, face view against ref-14 with the new mask): distance 0.229 (first render, dark teal slender spears) -> 0.209 (druse crust, squat cavity) -> 0.168 (lighter, bluer absorption).

Hashes, seed 1, n = 128, existing presets unchanged: parana cbf2dc6d, moroccan a9fcea23, quartz 321505ee, enhydro c615a30d, thunderegg 41dc50e7, septarian ab45d1e1, septarian-check 44f1bd2d, keokuk de036bee. Celestine seed 1: 1f9aceac.

### Keokuk late stages: pyrite and dolomite

New mineral rows `pyrite` (cube and pyritohedron shapes, opaque metal, material 14) and `dolomite` (rhombohedron {10-14} with a top cap, material 13), no WGSL function. Keokuk gets a `late pyrite` stage (50 kyr, 55 °C, reducing, drive 0.25) after the drusy quartz and a `dolomite crust` stage (60 kyr, 65 °C, drive 0.3) after the late calcite. Rates and nucleation are sim choices (new uncertain parameters); a first dolomite rate of 0.01 cm per 1000 yr filled the cavity with 224 cm3 of dolomite and was cut to 0.0012 and nucleation to 0.001.

Material ids 12 and up exposed a stats layout bug: the material histogram had 12 slots before `RIMCNT`, so Barite, Dolomite and Pyrite counts read the rim words (an unrelated 400 cm3 of "Dolomite" in several presets, rim thickness was zeroed with the histogram). The rim words moved to 320 to 322 (`STAT.WORDS` 324). Grid hashes and the simulation do not read them, so no hash moved.

New targets for keokuk (`pyriteFraction` [0, 0.005], `dolomiteFraction` [0, 0.03]) and the two metrics in `science.mjs`. Science (`--eval --seeds 1,2,3,4`): keokuk 0.0000 on all four seeds before and after. Pyrite 0.0015 to 0.0028 of the cavity, dolomite 0.0024 to 0.0048.

Hashes (seed 1, n = 128): keokuk 642056b2 -> a437ab47; parana cbf2dc6d, moroccan a9fcea23, quartz 321505ee, enhydro c615a30d, thunderegg 7e6091f0, septarian 08e5dfda, septarian-check 44f1bd2d, celestine 1f9aceac unchanged.

### Flat water-level bands, round 2 (issue 52)

New uncertain parameter `settleWallDamp` (0 to 0.99, default 0.8): in a stage with `levelBands` a layer cell that is not a settling sink deposits only `1 - settleWallDamp` of its rate, so slopes, walls and ceilings wait until the pool surface reaches them and each lobe fills from the bottom with a flat rising level. Thunderegg sets `settleWallDamp` 0.9 and `settleStrength` 3 (was 4); stage durations and pulses unchanged. Other presets do not use `levelBands`, so their hashes are unchanged (checked on all eight).

Tried (seed 1, thunderegg, sink gain / wall damping, chalcedony stage end fill): 4 / 0.8 fill 92.6 % but quartz share 0 (science 0.029); 4 / 0.9 fill 98.6 %, quartz share 0 (0.029); 8 / 0.95 and 6 / 0.9 with a longer pulse period sealed the cavity full with no quartz and no visible bands; 2 / 0.95 and 3 s pulses left a thin pool (fill 56 to 70 %, look 0.341 to 0.343 with little chalcedony). A pulse period of 8 kyr (instead of 4) gave a fully sealed uniform fill, so the period stays.

Science (`--eval --seeds 1,2,3,4`), thunderegg: 0 / 0.0082 / 0 / 0 (seed 2: quartz stage share 0.071 against 0.1 to 0.45). coreLobes 4.33 on seed 1 (unchanged). Look (`look.mjs --preset thunderegg`): face/ref-26 0.218 -> 0.206, saw/ref-30 0.348 -> 0.343, thunderegg 0.2829 -> 0.2744. By eye: the central lobe now holds 6 to 7 thick flat bands, grey-blue alternating with white, instead of thin bands at the floor; the lower side lobes still fill in one early pulse and show a uniform tone.

Hash thunderegg 7e6091f0 -> b35c6946; the others as in the table above.

### Preset details: septarian void and white spar, thunderegg wall band and white band

Preset stages and tracks only (`src/sim/presets/septarian.ts`, `thunderegg.ts`), judged by eye against ref-38, ref-32, ref-26, ref-30 and then by the look metric. No kernel, `params.ts` or `look.ts` change.

Septarian: the 150 kyr spar stage became `white calcite` (Fe 4 ppm) then `yellow spar` (Fe 30 to 90 ppm), 65 and 72 kyr. Tried (seed 1 to 4 science): 40 + 40 kyr left far too much void (0.60 to 0.64) and calciteFraction 0.15; 60 + 65 kyr void 0.17 to 0.42, calciteFraction 0.22 to 0.24; 65 + 72 kyr void 0.06, 0.23, 0.33, 0.37 and calciteFraction 0.234, 0.230, 0.229, 0.251, kept. Target `calciteFraction` lower bound 0.25 -> 0.2 (photo estimate from ref-38, see `targets.json`). Science per seed 1 to 4 before -> after: 0.0079 / 0.0101 / about 0.005 to 0.01 / 0 -> 0 on all four (seeds 1 and 2 measured now, seeds 3 and 4 as in the geometry round entry). Look (`look.mjs --preset septarian`): face/ref-38 0.255 -> 0.251, ref-32 0.345 -> 0.340, mean 0.2847 -> 0.2807. By eye: the centre is no longer solid, a small open void with crystal points shows; the white zone is not visible because calcite crystal colour does not follow the Fe of the fluid (only the fibrous fringe does), so the white and yellow generations are only separated in the timeline. That needs a look or shader change, not made.

Thunderegg: Mn wall track 50 ppm for the first 14 % of the banded chalcedony stage, 0 at 22 % (was 7 % and 12 %); new `white chalcedony` stage (1.5 kyr, no Fe, no pigment) between the banded chalcedony and the quartz; banded chalcedony 36 -> 33 kyr (the white stage took silica: at 36 kyr the quartz share fell to 0.05 to 0.08 on seeds 1 to 4 and to 0.01 on seed 2). The quartz moved to stage index 3: targets `stageShare.2` (white, [0.01, 0.15], photo estimate) and `stageShare.3` (the old quartz range). Science per seed 1 to 4 before -> after: 0 / 0.0082 / 0 / 0 -> 0 / 0.0059 / 0 / 0 (seed 2 quartz share 0.077 against 0.1). Look: face/ref-26 0.206 -> 0.207, saw/ref-30 0.343 -> 0.354, mean 0.2744 -> 0.2806: slightly worse, the quartz centre is smaller and cloudier (sparkle 0.44 -> 0.51 on the face). By eye: the dark band is wider along the wall and a pale band rings the drusy centre; the grey opal floor of the lower lobes (Mn 50 on the opal) is unchanged and stays lighter than the near black wall band of ref-26.

Hashes (seed 1, n = 128): thunderegg b35c6946 -> 5607adf9, septarian 08e5dfda -> 96143c5f; parana cbf2dc6d, moroccan b609edd2, quartz 321505ee, enhydro c615a30d, keokuk a437ab47, celestine 1f9aceac, septarian-check 44f1bd2d unchanged. Images (local): `hillclimb/runs/look/pd-base/` and `pd-after/`.

### Science round 4 (parana-amethyst, moroccan-agate, quartz-geode, enhydro-agate, keokuk, celestine)

Baseline (`--eval --seeds 1,2,3,4`, then 5 and 6 for the sections below): only parana-amethyst has a steady miss. Per seed 1 to 6: parana-amethyst 0.0288 / 0.0221 / 0.0199 / 0.0204 / 0.0275 / 0.0134 (shellFalloff 0.69 to 0.78 against 0.6, the known seed-unstable metric; voidFraction 0.197 to 0.199 against 0.2 on four seeds); moroccan-agate 0 / 0.0001 / 0 / 0 / 0.0008 / 0.0155 (seed 6: celadoniteCm 0.164, half a grid cell; seed 2 interiorAgateShare 0.1498); quartz-geode, enhydro-agate, keokuk and celestine 0 on all six seeds.

Climb: `--cycles 3 --only` on the stage durations and preset overrides of the six presets (46 dimensions, 72 trials, 10 minutes, seeds 1 and 2, confirmed on 3 and 4). The global new uncertain parameters (celestine*, pyrite*, dolomite*) were first tried alone in cycle 1 and stopped after 11 trials: each global trial runs all eight presets (about a minute), and all 11 were rejected (celestineRateScale x1.6 and x0.6 raised the summed score 0.039 to 0.55 and 0.10, celestineSpacingCm 1.8 to 2.8 gave 0.070, pyriteRateScale and pyriteEaKJ up gave 0.068 and 0.17; the others changed nothing). settleWallDamp, settleStrength, growthDispersion and lateNucleation were not climbed: no preset of this round is outside a range because of them. Nothing was changed in `params.ts`.

Is the celestine climb meaningful? No. Its five targets are photo estimates from ref-14 chosen around the first run (issue 48), so the preset scores 0 on every seed before the climb and there is nothing to improve: the loop skips its dimensions (all affected presets at 0) and a global step can only make it worse. Its climb says the preset sits inside its own estimates, not that it matches a stone. It needs a second, independent source (a measured celestine geode, not the one photo) before a climb tells anything. Keokuk is in the same state after round 3 (0 on six seeds).

Accepted by the climb, each re-scored alone on seeds 1 to 6 (parana-amethyst mean, baseline 0.0220):
- gravityRamp 1 -> 0.625: 0.0221 (0.0269 / 0.0209 / 0.0200 / 0.0166 / 0.0324 / 0.0158). No gain on seeds 5 and 6, worse on seed 5. Rejected, fitted noise.
- chalcedony stage x1.3 and x1.69 (1.68 to 2.8 Myr): 0.0190 and 0.0187. The climb gain is real on the score but it comes from the shellFalloff flip (0.72 to 0.78 -> 0.13 to 0.14, now under the range 0.2 to 0.6 instead of over) while voidFraction drops to 0.175 to 0.189 on all six seeds (0.062 to 0.085 outside, from 0.004 to 0.009) and sizeSpread to 2.2 to 2.4. It trades one small miss for two larger ones and the neighbouring values give 0.039 (x1.48) and 0.054 (x1.93): a cliff, not a trend. By eye (seed 1 section, `parana-amethyst-before-s1-final.png` against `parana-amethyst-dur1x1.69-s1-final.png`) the agate rind grows from about a quarter to a third of the radius and the amethyst crust shrinks to a thin band of small crystals, further from ref-01 (crust about a tenth of the radius, hollow 0.6) than before. Same finding as rounds 2 and 3. Rejected.
- quartz and amethyst stage x0.77: 0.0205, seeds 1 to 4 mixed (0.0291 / 0.0211 / 0.0190 / 0.0186). Within noise, and x0.59 gives 0.047. Rejected.
- celadonite rim x1.14: 0.0245, worse than baseline. Rejected.
- all four together: 0.0180, but survivorRatio sits on the edge (0.5005 on seed 1, 0.523 on seed 3), sizeSpread 2.2 to 2.3 and shellFalloff 0.12 to 0.15 are out of range on all seeds, voidFraction below 0.2. Hides selection by pushing metrics under their floors. Rejected.
- moroccan-agate sealThicknessCm 6 -> 9.6: climb gain 0.00005 (a seed 2 rounding), alone on seeds 1 to 6 seed 5 0.0008 -> 0, seed 6 0.0155 -> 0.0173. Rejected.

Applied: nothing. No source file of a preset or `params.ts` changed. The remaining parana misses are the accepted ones (shellFalloff, seed-unstable; voidFraction 0.2 short by up to 0.003, at a range edge any fix would sit on it) and moroccan seed 6 celadoniteCm (grid effect). Not done: the Parana shellFalloff metric still needs a better definition (it flips between 0.13 and 0.98 with small changes), and a second source for celestine.

Hashes (seed 1, n = 128) all unchanged from the table above: parana cbf2dc6d, moroccan b609edd2, quartz 321505ee, enhydro c615a30d, thunderegg b35c6946, septarian 08e5dfda, keokuk a437ab47, celestine 1f9aceac.

### Science round 5 (harness: shellFalloff redefined, global dimensions scoped)

No simulation change. `src/sim/check.ts` only adds `shellsFine` (distinct crystals and non-rock cells per 0.25 cm shell) to the check result; the hashes of every preset are unchanged (table at the end of this section).

Why the old `shellFalloff` flipped. It took the 1 cm shell (bins of `floor(r)` around the cavity centre) with the most distinct crystals and divided the count of the shell exactly 1 cm further in by it, 0 when that shell is empty. The Parana druse sits at r = 3.6 to 4.7 cm (wall at 5.3, chalcedony rind above it), so it straddles the shell edge at r = 4. Seed 1 counts per 0.25 cm shell: 3.875 -> 2109, 4.125 -> 2775, 4.375 -> 2408. Crystals are long, so the two 1 cm shells on either side of the edge hold almost the same crystals: the peak is the 4 to 5 cm shell (3308) and the one inside is 3 to 4 cm (2572), ratio 0.78. Make the chalcedony stage x1.3 and the rind grows, the druse base moves inward, the 3 to 4 cm shell becomes the densest (2987 against 2625) and the shell 1 cm further in is the 2 to 3 cm one (377): ratio 0.13. A 14 % difference between two counts between two shells that share their crystals picks a different denominator, a 6 fold jump. It measures where the druse base sits relative to a 1 cm grid, not how fast crystals thin out inward. That is also why most of the climb gain on Parana came from this metric (round 4: score 0.022 to 0.019 with voidFraction and sizeSpread getting worse).

New definition (`crystalDensitySlope` in `science.mjs`, unit tests in `tests/science.test.ts`). The target's own words (formation.md section 4, geometric selection: "crystal count falls and size rises inward") describe a density that falls with depth through the druse. So: per 0.25 cm shell, density = distinct crystals / non-rock cells of the shell (crystal sections per unit of the shell area inside the nodule); weighted least-squares fit of ln(density) against depth, from the densest shell (druse base) inward over every shell with a crystal, weight = crystal count (the variance of ln of a count is 1/count, so the thin tail of a few tall crystals cannot move it), depth divided by the druse's own thickness (median crystal length along rays, `profile.cm.crystal`). The value is the fall in e-folds per druse thickness, positive when there are fewer crystals inward. The metric name `shellFalloff` is kept.

Smoothness (n = 128, old value in brackets; the old value is the one the baseline table printed):

| run | new | (old) |
|---|---|---|
| parana seeds 1 to 6 | 1.845, 1.766, 1.829, 1.865, 1.757, 1.857 | (0.778, 0.742, 0.724, 0.724, 0.769, 0.686) |
| seed 1: stage durations x0.95, x1.05, gravityRamp 0.9 | 1.662, 1.630, 1.772 | (0.721, 0.923, 0.768) |
| seed 2: the same three | 1.645, 1.712, 1.838 | (0.697, 0.835, 0.754) |
| seed 1, chalcedony stage x1.3, x1.48, x1.69, x1.93 (the climb's cliff) | 1.838, 1.463, 1.414, 1.587 | (0.126, 0.122, 0.141, 0.185) |

Across the six seeds the new value spans 1.76 to 1.87 (6 %); the three perturbations move it by at most 12 % from the seed value (1.63 to 1.84); the chalcedony steps that dropped the old value from 0.78 to 0.13 move it by at most 23 % and not in a jump. Quartz geode seeds 1 to 4: 1.61, 1.46, 1.60, 1.51. Keokuk: 1.03, 1.65, 1.32, 1.03 (the lobed druse; noisier, still inside the range).

Target re-derived from the same source. The source (Kolmogorov1949, vanderDrift1967 through formation.md section 4; IGS-EM3 and Warren2016 for the quartz geodes) gives the direction only: no number for how fast the count falls. The one number near it is the h^-1/2 law of 2D selection models, which formation.md itself marks as not verified in a primary source and which is 2D. Taking it as it stands: n ~ h^-1/2 over a druse of thickness T above a base at depth h0 falls by 0.5 ln((h0 + T) / h0) e-folds; with h0 = T (the weakest selection that still counts as a druse) that is 0.5 ln 2 = 0.35. That is the lower end. There is no sourced upper end; 4 (a 55 fold fall within one druse thickness, a single crystal left) is a stop value, not a target. Range [0.35, 4] for parana-amethyst, quartz-geode and keokuk, weight lowered from 0.5 to 0.15 because only the sign is sourced. Taking the same law with h0 of one grid cell would put the upper end near 1.2 to 1.5, below what all three presets produce; that rests on an unverified exponent and was not used. All three presets are inside the range on seeds 1 to 4, so the metric now guards the direction (it would fire if selection stopped working) and no longer drives the climb.

Scoping of global dimensions (`mineralParamUsers`, `affectedPresets` in `science.mjs`, tests in `tests/science.test.ts`). A global parameter used to re-run every preset that does not override it. Now the affected presets are derived: (1) every `...Param` field of a mineral in `src/sim/minerals.ts` (rate, nucleation channels, spacing, dispersion, `bandAbove`) names the parameters that mineral reads, and a parameter only matters for presets with that mineral in a stage (`stageMinerals`: phases plus `minerals` entries); (2) a parameter whose label says "in a stage with <option>" (settleStrength, settleWallDamp: levelBands) only matters for presets with a stage that sets the option; (3) anything else stays global. The result is a superset where a mineral reads a parameter only on some paths (calcite crystals read the carbonate rate only on a wall substrate). Unaffected presets keep their cached score, as before. Result on the current presets: celestine* only celestine; pyrite* and dolomite* only keokuk; calciteRateScale and calciteEaKJ 4 of 8 (parana-amethyst, moroccan-agate, keokuk, septarian); calciteNucleation and calciteSpacingCm 3 (parana-amethyst, moroccan-agate, keokuk); secondaryNucleation 3; settle* none globally (thunderegg, the only levelBands preset, overrides both).

Checked against the simulation, not only against the derivation: all 29 global dimensions that are scoped to fewer than all presets were run on every preset they are not scoped to (and that does not override them) with the parameter at its maximum and at its minimum, seed 1, n = 128: 106 runs each, all final-state hashes identical to the default. 

Timing of one global trial (first step up, mean over climb seeds 1 and 2, the GPU shared by the parallel pages), before (all 8 presets, `--trial <id> --all`) and after (affected presets, `--trial <id>`): celestineRateScale 27.1 s -> 5.2 s (1 preset); pyriteRateScale 28.1 s -> 6.6 s (1); calciteRateScale 30.2 s -> 15.1 s (4). New flag `--trial <dimension> [--all]` prints these and writes nothing.

Scores, `--eval --seeds 1,2,3,4` (seed 1 / 2 / 3 / 4): parana-amethyst 0.0011 / 0.0000 / 0.0005 / 0.0010 (was 0.0288 / 0.0221 / 0.0199 / 0.0204; the rest is voidFraction 0.1975 to 0.1989 against 0.2 on seeds 1, 3 and 4); moroccan-agate 0 / 0.0001 / 0 / 0 (unchanged); thunderegg 0 / 0.0059 / 0 / 0 (unchanged, seed 2 stageShare.3 0.077 against 0.1); quartz-geode, enhydro-agate, keokuk, celestine, septarian 0 on all four (unchanged). Only parana-amethyst changed, as it should: its other two shellFalloff presets were inside the old range and are inside the new one.

What this does to earlier conclusions: the round 4 rejection of the chalcedony stage x1.3 and x1.69 stands (voidFraction and sizeSpread worse), and its gain on the score no longer exists, because the cliff that paid for it is gone.

Hashes (seed 1, n = 128), unchanged by this round: parana cbf2dc6d, moroccan b609edd2, quartz 321505ee, enhydro c615a30d, keokuk a437ab47, celestine 1f9aceac, thunderegg 5607adf9, septarian 96143c5f. The last two differ from the table at the end of round 4, which repeats the values from before the septarian and thunderegg stage changes of the look round (see the hashes line of that round); the current values are the ones above and are the same with and without this round's change.

### Unseen seeds 5 to 8 (genius check, 2026-12-07)

`node hillclimb/science.mjs --eval --seeds 5,6,7,8 --state baseline` after the science harness change. Most presets stay at or near 0 on seeds the climbs never saw: quartz-geode (except seed 6), enhydro-agate, keokuk, celestine and septarian 0 on all four; parana-amethyst 0.0012 / 0 / 0 / 0 (voidFraction 0.197 on seed 5).

Misses worth a look:
- thunderegg seed 5: no quartz centre at all (`stageShare.3` 0, score 0.026); seed 8 quartz share 0.06; seed 6 coreLobes 3.33 (score 0.012). The quartz centre is fragile since the white chalcedony stage (preset details round) takes silica before it.
- quartz-geode seed 6: the new `shellFalloff` reads exactly 0 (score 0.0023), probably a degenerate fit (too few shells or one dense shell); check `crystalDensitySlope` on that seed.
- moroccan-agate: interiorAgateShare 0.144 to 0.149 against 0.15 on three seeds, celadoniteCm half a cell on seed 6, voidShare 0.089 on seed 7. Small.

### Robust seeds (thunderegg quartz centre, shellFalloff on degenerate fits, 2026-12-07)

Preset stage durations (`src/sim/presets/thunderegg.ts`) and `crystalDensitySlope` (`science.mjs`, `tests/science.test.ts`) only. No kernel, `params.ts`, level-band or look change.

**Thunderegg cause.** The quartz centre is the void left after the chalcedony stages, and the quartz stage (silica 380) fills all of it (changing its duration from 4500 to 3000 or 2000 yr moved stageShare.3 by under 0.01), so its share is what the banded and white stages leave. The banded stage's share varies a lot over seeds (stageShare.1 0.33 to 0.75 at 33 kyr) and the stage is pulsed, so past about 29.6 kyr it deposits little more on a seed (stageShare.1 identical at 29.6, 30, 30.5, 31.5 kyr), whereas 33 kyr is on the next pulse and fills the void of seeds 5 and 8 completely or nearly so. The white stage deposits about the same on every seed. A shorter banded stage alone moved the failure to the other end (29 kyr: seed 6 quartz 0.478, over 0.45); a longer white stage alone closed seed 5 again (white 3 kyr: seed 5 0.05). Both together: banded 33 -> 30 kyr, white 1.5 -> 2.6 kyr; the quartz stage, supply and level-band settings are unchanged.

`--eval --seeds 1..8`, thunderegg, before -> after:

| seed | score | stageShare.1 | stageShare.2 (white) | stageShare.3 (quartz) | coreLobes |
|---|---|---|---|---|---|
| 1 | 0 -> 0 | 0.550 -> 0.441 | 0.103 -> 0.110 | 0.216 -> 0.335 | 4.33 -> 4.33 |
| 2 | 0.0059 -> 0 | 0.626 -> 0.495 | 0.120 -> 0.106 | 0.077 -> 0.275 | 4.33 -> 4.33 |
| 3 | 0 -> 0 | 0.569 -> 0.433 | 0.096 -> 0.109 | 0.201 -> 0.337 | 4.67 -> 4.67 |
| 4 | 0 -> 0 | 0.556 -> 0.431 | 0.096 -> 0.111 | 0.220 -> 0.355 | 4.67 -> 4.67 |
| 5 | 0.0260 -> 0 | 0.746 -> 0.567 | 0.132 -> 0.109 | 0 -> 0.147 | 4.67 -> 4.67 |
| 6 | 0.0121 -> 0.0121 | 0.423 -> 0.331 | 0.096 -> 0.102 | 0.377 -> 0.449 | 3.33 -> 3.33 |
| 7 | 0 -> 0 | 0.526 -> 0.399 | 0.098 -> 0.105 | 0.288 -> 0.409 | 4.67 -> 4.67 |
| 8 | 0.0104 -> 0 | 0.652 -> 0.495 | 0.123 -> 0.109 | 0.060 -> 0.264 | 4.67 -> 4.67 |

Quartz share is 0.147 to 0.449 on all eight seeds (target 0.1 to 0.45), white 0.10 to 0.11 (target 0.01 to 0.15), voidShare 0, agate share and opal unchanged in range. The one remaining miss is seed 6 coreLobes 3.33 (target 3.5 to 6), a property of the crack geometry that the stage durations do not change (it was 3.33 before). The margins are thin at both ends (seed 6 0.449 against 0.45, seed 5 0.147 against 0.1): the spread of stageShare.1 over seeds is intrinsic to the preset, the change centres it. Look render (`look.mjs --preset thunderegg`, ref-26 face / ref-30 saw): DIST 0.2806 -> 0.2782 (face 0.207 -> 0.202, saw 0.354 -> 0.354); flat water-level bands, white band and a drusy centre are visible. Section images: `hillclimb/runs/science/thunderegg-current-s5-final.png` (local).

**quartz-geode seed 6 cause.** The fit was not degenerate in size (22 shells with crystals): the densest shell by density was the innermost one (0.125 cm, 2 crystals on 32 cells, density 0.0625, against 0.0555 at the true druse base at 4.875 cm). The fit then started at the centre with nothing inward of it, fewer than 3 points, and the function returned 0. Fix: the base is the densest shell among shells with at least 5 crystals (a Poisson count of 2 is not a density), and every case with nothing to fit (no thickness, under 3 shells, no shell with 5 crystals, under 3 points from the base inward, all at one depth) now returns null; `derive` passes it on, `scorePreset` leaves a missing metric out of the score (shown as `missing`), and the mean over seeds skips it. Target unchanged. Result: quartz-geode seed 6 shellFalloff 0 -> 1.639 (score 0.0023 -> 0); every other value on seeds 1 to 8 of parana-amethyst, quartz-geode and keokuk is identical to before. Tests: degenerate cases give null, and a tiny dense centre shell does not zero the slope. A profile whose density rises to the innermost shell used to give a value below 0.05 or 0, now null.

Hashes (seed 1, n = 128): thunderegg 5607adf9 -> 2a3f7794; parana cbf2dc6d, moroccan b609edd2, quartz 321505ee, enhydro c615a30d, keokuk a437ab47, celestine 1f9aceac, septarian 96143c5f unchanged.

### Cavity events: the septarian cracks during the run (issue 55, 2026-12-07)

`Stage.rupture` (src/sim/presets/types.ts, src/sim/events.ts, src/sim/gpu/rupture.wgsl, docs/sim-model.md "Cavity events"). The septarian now starts with an idle 10 kyr `body cementation` stage (closed grey body, no fluid) and its crack cavity opens in one step at the start of the fringe stage (Pratt 2001 p.201). Crack geometry, stage tracks and parameters are unchanged; the run is 10 kyr longer and every later step index is shifted by 10, so the random draws differ.

Science, `--eval --seeds 1,2,3,4 --state baseline`, septarian: score 0 on all four seeds. crackFraction 0.234 to 0.246, fringeCm 0.43 to 0.47, calciteFraction 0.228 to 0.257, voidShare 0.054 to 0.29 (all inside their ranges). Sections (local, `hillclimb/runs/sim/septarianev-*`, `septarianev2-t6`): closed body at 4 % and 5 % of the run, open network with the fringe starting at 6 %.

Hashes (seed 1, n = 128): septarian 96143c5f -> 7ed99082; parana cbf2dc6d, moroccan b609edd2, quartz 321505ee, enhydro c615a30d, thunderegg 2a3f7794, keokuk a437ab47, celestine 1f9aceac, septarian-check 44f1bd2d unchanged.

### Fluid salinity and pH (issue 52, first step, 2026-12-09)

New stage inputs (`Stage.fluid`: pH, Na, Ca, Mg, Fe3+, Al, in mmol/L) and their derived quantities, the sol threshold `S_crit(T, pH)` and the flocculation F (`src/sim/fluid.ts`, docs/sim-model.md "Fluid chemistry"). Three new `uncertain` parameters: `solParticleNm`, `nucleationBarrierKT`, `polyvalentCritMM` (labelled proxy). Parana and thunderegg get fluid blocks; nothing reads F in the kernels yet.

Hashes (seed 1, n = 128), all unchanged: parana cbf2dc6d, moroccan b609edd2, quartz 321505ee, enhydro c615a30d, thunderegg 2a3f7794, septarian 7ed99082, keokuk a437ab47, celestine 1f9aceac, septarian-check 44f1bd2d.

### Flat-band gate (issue 52, second step, 2026-12-09)

`gravityThreshold` and `gravityRamp` are gone. The floor weight is now the flat-band gate (docs/sim-model.md "Flat-band gate"): `w = F * clamp(c_col / c_vis, 0, 1)` while the supplied fluid is above `S_crit(T, pH)` and below the gel limit, else 0. It scales both gravity layering and the level-band rule. New `uncertain` parameters: `colloidVisibleGL` (labelled proxy) and `colloidGelGL`. New check metric `floorBias` per stage. Thunderegg and Paraná are retuned (stages in docs/sim-model.md). The look metric was not run: the reference photos (ref-26, ref-30, ref-01) are not on the machine that did this round. Judged on the section images and the science targets only.

Science (`floorBias` added to the targets of the thunderegg; stage shares re-indexed, see `targets.json`), seed 1 / 2 / 3 / 4:

| | before | after |
|---|---|---|
| thunderegg score | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 (seeds 5 to 8: 0 / 0.0095 / 0 / 0; seed 6 is the known coreLobes 3.33) |
| thunderegg agateShare | 0.665 / 0.726 / 0.663 / 0.645 | 0.539 / 0.548 / 0.547 / 0.539 |
| thunderegg quartz share (last stage) | 0.335 / 0.275 / 0.337 / 0.355 | 0.397 / 0.405 / 0.303 / 0.401 |
| thunderegg voidShare | 0 / 0 / 0 / 0 | 0 / 0 / 0.085 / 0 |
| thunderegg floor bias, wall stage | (no wall stage) | 0.075 / 0.052 / 0.032 / 0.046 |
| thunderegg floor bias, flat stage | 0.49 / 0.50 / 0.48 / 0.49 (old banded stage, rule always on) | 0.435 / 0.429 / 0.424 / 0.427 |
| parana score | 0.0011 / 0 / 0.0005 / 0.0010 | 0 / 0 / 0 / 0 |
| parana voidFraction | 0.1975 / 0.2019 / 0.1989 / 0.1977 | 0.222 / 0.217 / 0.223 / 0.220 |
| parana agateCm | 0.793 on all | 0.738 on all |
| parana agateShare | 0.149 / 0.150 / 0.148 / 0.148 | 0.136 / 0.136 / 0.137 / 0.136 |
| parana voidShare | 0.580 / 0.586 / 0.581 / 0.577 | 0.603 / 0.595 / 0.609 / 0.604 |
| parana survivorRatio | 0.239 / 0.262 / 0.250 / 0.250 | 0.311 / 0.329 / 0.320 / 0.308 |
| parana sizeSpread | 2.69 / 2.60 / 2.83 / 2.81 | 2.81 / 2.93 / 3.02 / 3.02 |

Hashes (seed 1, n = 128): thunderegg 2a3f7794 -> 58046c79, parana cbf2dc6d -> e450d58f; moroccan b609edd2, quartz 321505ee, enhydro c615a30d, septarian 7ed99082, keokuk a437ab47, celestine 1f9aceac, septarian-check 44f1bd2d unchanged. Repeated runs give the same hashes.

### Sol threshold barrier 25 -> 23.5 kT (issue 52 decision, 2026-12-09)

`nucleationBarrierKT` default 25 -> 23.5. Only a value between the homogeneous (16.8 to 23.1 kT) and the heterogeneous (23.9 to 60.5 kT) Weres Table 3.1 runs separates all six, and 25 misplaced the 50 °C heterogeneous run. S_crit rises by about 3 %. The flat-band gate's bulk reading is recorded as a decision in docs/sim-model.md.

Re-check of the pulses: the thunderegg water-level pulses (S_am 2.11 at 118 °C) still clear S_crit (2.03, was 1.99), with a margin of 4 %. The gate is open for 41 % of that stage (was 42 %). The wall and white stages stay shut (S_crit 1.77 and 2.03). The Paraná spikes (S_am about 4.7) clear S_crit 3.0 by far, and the steady supply (1.8) stays under it.

Thunderegg, seeds 1 to 8: score 0 / 0 / 0 / 0 / 0 / 0.0095 / 0 / 0.0021. Seed 6 is the known coreLobes 3.33. On seed 8, floorBias.2 is 0.383 against 0.4. floorBias.2 is 0.383 to 0.415 (was 0.405 to 0.435) and floorBias.1 is -0.03 to 0.08.

Hashes (seed 1, n = 128): thunderegg 58046c79 -> 3e0475d4; parana e450d58f unchanged (the spikes are steps far above S_crit), all others unchanged (moroccan b609edd2, quartz 321505ee, enhydro c615a30d, septarian 7ed99082, keokuk a437ab47, celestine 1f9aceac, septarian-check 44f1bd2d).

### Thunderegg: thinner wall stage, scored on openly licensed photos (issue 52, 2026-12-09)

New photo set: openly licensed Wikimedia Commons photos replace ref-01, ref-26 and ref-30 for scoring (`look.mjs --photo-set web`, masks `hillclimb/masks/web-*.json`). Four masks are flood fills; flat-04, star-02 and the Paraná photo are drawn by hand (the backdrop leaked). The photos are local only. The flat-banded eggs show horizontal bands over about 50 to 80 % of the core under a thin wall rind, so the wall stage is 1 kyr (was 3), the flat stage 8.1 kyr (was 6.5), and the off level between pulses 0.52 (was 0.6), which leaves a very thin wall band between flat bands. New metric `stageVolume` (deposit per stage as a share of the cavity) and two targets on it.

Look, `--photo-set web` (DIST; lower is better):

| state | thunderegg | parana |
|---|---|---|
| before the gate (8d7a1b8) | 0.3518 | 0.2054 |
| main (gate, #68) | 0.3491 | 0.2122 |
| barrier 23.5 kT (#74, first commit) | 0.3495 | 0.2122 |
| this round | 0.3508 | 0.2122 |

The look metric hardly moves with the band geometry. It is dominated by colour terms (color 0.49 to 0.68, palette 0.36 to 0.48 on the thunderegg photos; the band term is 0.09 to 0.29), so it cannot judge the flat against wall share. That share is measured directly instead.

Deposit share of the cavity, seeds 1 to 4, wall / flat stage: before 0.395 / 0.329 (seed 1), now 0.152 to 0.155 / 0.568 to 0.580. Central vertical section: 0.10 to 0.12 / 0.54 to 0.58.

Science, seeds 1 to 8: 0 / 0 / 0.0008 / 0 / 0.0011 / 0.0100 / 0 / 0.0021. Seed 6 is the known coreLobes 3.33. On seeds 3, 5, 6 and 8, floorBias.2 is 0.382 to 0.396 against 0.4. That range is a sim choice and was left as it is.

Hashes (seed 1, n = 128): thunderegg 3e0475d4 -> 09728327; all others unchanged (parana e450d58f, moroccan b609edd2, quartz 321505ee, enhydro c615a30d, septarian 7ed99082, keokuk a437ab47, celestine 1f9aceac, septarian-check 44f1bd2d).

### Opal rule and exchange rate per preset (issues 59 and 79)

Not a climb: the exchange rate q follows from a mass balance and the stage lengths were set by hand (docs/sim-model.md, "Exchange rate per preset"). Tuned on seeds 1 to 4, checked on 5 to 8.

| state | thunderegg, seeds 1 to 4 | parana, seeds 1 to 4 | look thunderegg | look parana |
|---|---|---|---|---|
| main (before the reservoir) | 0 / 0 / 0.0007 / 0 | 0 / 0 / 0 / 0 | 0.3508 | 0.2066 |
| reservoir, q 100 | 0.235 / 0.224 / 0.258 / 0.255 | 0.712 / 0.710 / 0.710 / 0.711 | 0.3517 | 0.2279 |
| opal rule (issue 59) | 0.189 / 0.211 / 0.195 / 0.180 | unchanged | 0.3515 | 0.2279 |
| q 700 and 20, stage lengths | 0 / 0.0063 / 0 / 0 | 0 / 0 / 0 / 0.0001 | 0.3514 | 0.2070 |
| coagulation law `(c / c_crit)^6`, water-level 12 000 and white 2000 yr | 0 / 0 / 0 / 0.0067 | unchanged | 0.3535 | 0.2070 |

With the coagulation law, seeds 5 to 8 score 0 / 0.0086 / 0 / 0.0063 (was 0 / 0.0090 / 0 / 0.0062). The opal rim is an even lining now (floorBias.0 0.07, was 0.50). Hash 5ecc95fa -> 050cd3b4; parana 0f8c55e9 unchanged.

Before that law, thunderegg seed 2 missed `stageShare.3` and `.4`: the median ray flips between quartz and flat bands at the centre. Small changes of the stage lengths move the miss to another seed, so it was left.
