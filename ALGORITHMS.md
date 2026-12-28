# Algorithms

## Environment and planning

A cell has four wall bits in north, east, south, west order and a positive entry cost. Each edge updates both cells. Prim, Kruskal and randomized stack traversal generate spanning trees. Families open loops, carve rooms, assign costs, change the goal or replace the layout between episodes. Dynamic changes occur only at episode boundaries. Static reachability is checked before a challenge. A disconnected endpoint is rejected. Isolated obstacle cells are allowed.

A* uses Manhattan distance and breaks ties toward greater traveled cost. All entry costs are at least one, so the heuristic is admissible. Dijkstra supplies a cross-check in tests. BFS and DFS ignore costs for expansion order. The separate optimal reference uses A*. In local mode, the Planner receives only the current observation and routes through known passages to an unknown cell or the goal. On arrival it observes the new exits, updates its map and replans. Only the full-map option computes the entire route before movement.

## Q-learning

A state is either a cell index or a tuple of wall mask, signs of horizontal and vertical goal offsets and visited flags for legal neighbors. Actions passing through walls are masked. Exploration probability is ε times decay raised to completed episodes. Otherwise maximize Q plus a distance-reduction bonus multiplied by shape, plus novelty times (first visit indicator minus 0.35 times the episode visit count). Tiny seeded noise breaks ties.

Reward is goal bonus minus penalty times entry cost plus shape times the decrease in Manhattan distance. Update the action value by adding α times (reward + γ max legal successor Q − current Q). Goal transitions have zero future value. Time limits truncate training. Extrinsic route efficiency is independent of shaping.

## Meta-optimization and recursion

Each population starts with the incumbent. Mutants optionally blend parameters with the original strategy, then perturb individual parameters by a bounded fraction of their legal range. Parameters are α, γ, ε, decay, shaping and novelty. Candidates use empty tables at the start of each training maze. Fitness is mean route efficiency over two episodes per maze and two training mazes. Ties favor the earliest entry. The no-selection ablation takes the last entry.

The Strategist uses fixed multipliers. The Self-Improver evaluates five scalar expressions. Each is a clamped intercept plus a bounded coefficient times one minus recent mean training gain. The signal is zero when adaptation or history is disabled. Depth one drops the coefficient. Depth two permits it. The scale, probability, crossover and self-edit outputs range from 0.05 to 3. Focus ranges from 0 to 1 and favors novelty over other parameters. Probabilities above one always fire.

Each proposal edits one numeric leaf, with a possible second edit controlled by the current edit output. That same output scales the perturbation. The interpreter checks the exact five fields and finite coefficient bounds. It cannot loop, call external tools, add nodes or alter the scoring function. A winning rule immediately drives the next strategy population and future self-edits. The updated strategy affects subsequent online updates without clearing existing Q values. An edit-only or crossover-only change may be neutral in the one-round comparison. Neutral edits do not pass.
