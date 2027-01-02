# Theorems of mathematics

These proofs show how far the [dependent checker](../../../lyren/compiler/dependent/)
gets with theorems. Lean's Mathlib has most of them too. They are written for this
checker and are no translations. A comment gives the name in Lean where there is one.

| File | Follows | Theorems |
| --- | --- | --- |
| [logic.lyr](logic.lyr) | path.lyr | Functions with equal values are equal, and no map from a type reaches each of its sets (Cantor) |
| [group.lyr](group.lyr) | path.lyr | Laws of a group in any universe, up to `(a * b)⁻¹ = b⁻¹ * a⁻¹` |
| [eckmann_hilton.lyr](eckmann_hilton.lyr) | path.lyr | Two operations with units that interchange are one, and it is commutative and associative (Eckmann–Hilton). So a monoid in the category of monoids is commutative. Addition and multiplication have two units and do not interchange |
| [cases.lyr](cases.lyr) | numbers.lyr | What proofs by cases need, as `or`, and that two numbers are the same or not. All other files about numbers share this |
| [divisors.lyr](divisors.lyr) | cases.lyr | What divides a number and what a prime is. A prime that divides a product divides a factor (Euclid). All other files about divisors share this |
| [primes.lyr](primes.lyr) | divisors.lyr | Above every number stands a prime |
| [pigeonhole.lyr](pigeonhole.lyr) | divisors.lyr | A function from the numbers below n to those below m takes two of them to the same one if `m < n` (pigeonhole principle), so these sets are equal only if `m = n` |
| [sets.lyr](sets.lyr) | cases.lyr | Equality of numbers and sets as functions to `off` and `on`, with the counts of a union and of what two sets have in common, and walks from number to number. The next files share this |
| [hall.lyr](hall.lyr) | sets.lyr | Each of m workers can get one of n jobs of their own that they accept, if and only if each set of workers accepts together at least as many jobs as it has members (Hall's marriage theorem) |
| [regular.lyr](regular.lyr) | hall.lyr | If each of n workers accepts k of n jobs and each job is accepted by k workers, with k at least 1, then each worker gets a job of their own, and the edges split into k such assignments (Kőnig's line colouring theorem). So a timetable needs only k periods, a switch moves k cells from each input in k rounds, and there is a Latin square of each order n |
| [konig.lyr](konig.lyr) | sets.lyr | A greatest matching has as many pairs as a least cover has members, where a cover has the worker or the job of each edge (Kőnig's theorem). So a cover shows that no assignment is larger |
| [followers.lyr](followers.lyr) | konig.lyr | Where a matching of numbers with each other leads from each of them, and that this ends if no number comes twice. The next two files share this |
| [menger.lyr](menger.lyr) | followers.lyr | The greatest number of walks from a to b that share no vertex is the size of a least set of vertices that meets each walk from a to b (Menger's theorem). So such a set shows that a network has no more independent routes, and the walks show that no fewer failures cut it |
| [dilworth.lyr](dilworth.lyr) | followers.lyr | The greatest number of tasks that have no order among them is the least number of chains that hold all tasks (Dilworth's theorem). So it is the least number of workers, if each of them does a chain. For meetings this is the greatest number at one time and the least number of rooms, and for a program without branches the number of registers |
| [flow.lyr](flow.lyr) | sets.lyr | Flows through a network of pipes, wires or roads. One unit more between two numbers changes only what these two send, and no flow is greater than what a cut lets through, where a cut keeps the source from the sink. The next file shares this |
| [max_flow.lyr](max_flow.lyr) | flow.lyr | The greatest flow from s to t is as great as what the least cut between them lets through (max-flow min-cut theorem of Ford and Fulkerson). So a cut shows that no other plan gets more through |
| [schedule.lyr](schedule.lyr) | pigeonhole.lyr, sets.lyr | If no task needs itself in the end, then p workers can do n tasks in t rounds with `p * t ≤ n + (p - 1) * h`, where h is the length of a longest chain of tasks that need each other. This is less than twice the time of the best plan (Brent, Graham). With n workers h rounds are enough (Mirsky), and one worker gets a topological order |
| [search.lyr](search.lyr) | sets.lyr | The search for ways with the least costs by which Dijkstra's algorithm and A* (Hart, Nilsson and Raphael) work, as a program that can run. The next file proves that it is right |
| [shortest.lyr](shortest.lyr) | search.lyr | Dijkstra's algorithm finds a way with the least costs to each number, or there is none. A* is right about each number that it knows, after any number of rounds, if no step makes what it expects of the rest less by more than the step costs. After n rounds it knows its goal, if one can go there |
| [paxos_rules.lyr](paxos_rules.lyr) | sets.lyr | The messages and the rules of Paxos (Lamport), a protocol by which computers agree on a value. The next two files share this |
| [paxos.lyr](paxos.lyr) | paxos_rules.lyr | Two values are never both chosen, also if messages get lost, wait or come twice and computers stop. A proposal needs k promises and a value m votes of n computers, where any k and m with `n < k + m` will do, so a majority for both |
| [paxos_progress.lyr](paxos_progress.lyr) | paxos_rules.lyr | Whatever happened before, a new round can choose a value if enough computers answer |
| [byzantine.lyr](byzantine.lyr) | sets.lyr | Replicas that may lie need larger quorums than those of Paxos. If at most t of n replicas are faulty and a quorum misses at most m of them, then two quorums share an honest replica if n is above `2 * m + t`. The honest replicas alone must make a quorum, so m is at least t and n above `3 * t`. Then two values with `n - t` votes each in one view are one value, if each honest replica votes once (PBFT of Castro and Liskov). Three replicas do not stand one faulty one: the quorums 0, 1 and 1, 2 share only the faulty replica 1 |
| [proposals.lyr](proposals.lyr) | sets.lyr | The proposals of Gale and Shapley, by which n proposers and n receivers find pairs, and the rules that each step keeps. The next file shares this |
| [stable.lyr](stable.lyr) | proposals.lyr | The proposals end after n * n steps at most with pairs that are stable: each receiver that a proposer wants more than its own keeps one that it likes no less (Gale and Shapley). So no two of them leave their pairs for each other. Clients and servers or tasks and machines can be such pairs, one for each |
| [spanning.lyr](spanning.lyr) | sets.lyr | A lightest edge across a cut lies in a minimum spanning tree, also in one that holds the edges chosen so far if none of them crosses the cut (cut property). So the algorithms of Kruskal and Prim build a network of least cost, for cables, pipes or the links of a cluster |
| [handshake.lyr](handshake.lyr) | sets.lyr | The degrees of a graph add up to twice its edges, so an even number of vertices have an odd degree (handshake lemma). The lists of neighbours thus have twice as many entries as there are edges, and Christofides' tour can pair the vertices of odd degree in a spanning tree. No graph has 5 vertices with 3 neighbours each |
| [bipartite.lyr](bipartite.lyr) | handshake.lyr | Along a walk a colouring with two colours changes at each step, so a graph with a closed walk of odd length has none, and a triangle has none. Two walks of the same parity from one vertex to the ends of an edge rule out each colouring. So with a walk from one vertex to each other one, as breadth-first search finds them, the parities of the walks colour the graph if any colouring does |
| [cut_rank.lyr](cut_rank.lyr) | handshake.lyr | An integral matrix that agrees with the identity matrix modulo two sends only zero to zero, so its rank is its order. So an integral approximation of a tensor that differs from it by an error in 2 Z keeps the rank of each identity block across a cut (Theorem 2.1 of arithmetic tensor geometry without the norm error). A wire of d values and an index shared by the corners of a triangle keep rank d across each cut |
| [mantel.lyr](mantel.lyr) | handshake.lyr | A graph on n vertices without a triangle has at most n * n / 4 edges (Mantel, Turán's theorem for r = 2), since the ends of each edge have at most n neighbours together and the square of the sum of the degrees is at most n times the sum of their squares (Cauchy and Schwarz). A graph with more edges has a triangle, and the proof finds one, so a count of the edges shows that a network has one. Two vertices on each side give n * n / 4 edges, and the triangle has more |
| [ramsey.lyr](ramsey.lyr) | sets.lyr | If each edge between six vertices is red or blue, then three vertices have three edges of one colour (Ramsey, R(3, 3) ≤ 6). Three of the five edges of one vertex have one colour, and the edges between their other ends close a triangle in it or form one in the other colour. The sides of a pentagon in red and its diagonals in blue have no such triangle, so five vertices are not enough and R(3, 3) = 6. A search over all three vertices finds each triangle, and the checker runs it to show that the pentagon has none |
| [eulerian.lyr](eulerian.lyr) | bipartite.lyr | A walk along each edge of a graph once leaves an even degree at each vertex but its ends, and an odd one at each end if the ends differ. So the graph has no or two vertices of odd degree (Euler). A postman, a snow plough or a pen plotter that would go along each line once needs such a graph. The complete graph on four vertices has none, and the triangle has such a walk |
| [colouring.lyr](colouring.lyr) | pigeonhole.lyr, sets.lyr | The greedy colouring gives each vertex the least colour that none of its earlier neighbours has, so it needs at most d + 1 colours if no vertex has more than d earlier neighbours, and a graph whose vertices have at most d neighbours has a colouring with d + 1 colours. A register allocator such as Chaitin's colours the interference graph of a program so. k vertices that are all next to each other need k colours, so the complete graph on d + 1 vertices needs d + 1. The program colours a triangle with 0, 1 and 2 |
| [vertex_cover.lyr](vertex_cover.lyr) | sets.lyr | One pass over the edges keeps each edge that has no end in the cover yet and puts both its ends in. It ends with a vertex cover at most twice as large as any other (Gavril), since each cover has an end of each kept edge and no two of them share one. A least cover is hard to find (Karp), so network monitors and schedulers settle for such a bound. One edge needs the factor two: the pass takes both ends, but one end covers it. The rest of an independent set is a cover and the rest of a cover is independent, so a largest independent set and a least cover have n members together (Gallai) |
| [gallai.lyr](gallai.lyr) | sets.lyr | If no edge is a loop and each vertex has an edge, a largest matching and a least edge cover have n edges together (Gallai). A matching with k edges reaches 2 k vertices, so with an edge at each vertex it misses it gives an edge cover with at most n - k edges, and from a largest matching a least cover (Norman and Rabin). An edge of an edge cover joins a matching if no earlier edge of the cover reaches either of its ends, so a cover with c edges gives a matching with at least n - c edges. A cover need not give a perfect matching: a path on three vertices needs both its edges in a cover |
| [intervals.lyr](intervals.lyr) | sets.lyr | Of intervals in the order of their finish, the greedy choice takes each one that starts no earlier than the last one taken finishes. No intervals that do not overlap are more (activity selection, the largest independent sets of an interval graph), so one room or one machine serves as many requests as it can. Greedy from a later start takes no more, and from any start at most one more than from a start no later than each finish. Of six requests for a room the choice takes three, and no four fit together. Out of order, a long interval looked at first blocks two short ones |
| [partitioning.lyr](partitioning.lyr) | colouring.lyr | Lectures in the order of their start, each in the first room that is free, need no more rooms than the most lectures that run at the start of one, since each earlier lecture that overlaps one still runs when it starts. A colouring that keeps lectures that overlap apart needs a room for each lecture that runs at one time, so no colouring needs fewer rooms than the greedy one (interval partitioning: an interval graph needs as many colours as the most intervals that share a point). The linear scan of a register allocator and the booking of rooms or machines rest on this. Four lectures get three rooms and need them, and in another order the four intervals of a path get a third room, though no three run at once |
| [paths.lyr](paths.lyr) | pigeonhole.lyr, sets.lyr | A walk that comes back to a vertex can skip the steps between. So each walk has a simple walk with the same ends along its vertices, of no more steps and, with costs on the steps, for no more (`Walk.bypass`). A simple walk on n vertices has fewer than n steps by the pigeonhole principle. So the n - 1 rounds of Bellman and Ford, or a search that gives up after n - 1 steps, miss no way and no least cost. The walk 0, 1 up to n - 1 needs its n - 1 steps |
| [bellman_ford.lyr](bellman_ford.lyr) | paths.lyr, shortest.lyr | Each round of Bellman and Ford keeps the cheaper of what it knew of a vertex and of the way over each step into it. After k rounds it has reached the end of each walk from s of at most k steps, for no more than the walk costs, and what it knows of a vertex is what such a walk to it costs. So n - 1 rounds know the least cost of each walk on n vertices, the next round changes nothing, and Dijkstra's algorithm finds the same costs. n - 2 rounds miss the end of the walk 0, 1 up to n - 1 |
| [floyd_warshall.lyr](floyd_warshall.lyr) | paths.lyr, shortest.lyr | Round k + 1 of Floyd and Warshall keeps the cheaper of what round k knew of i and j and of the way over k. So round k knows the least cost of the walks whose vertices between are below k, and round n on a graph on n vertices the least cost of each way, which is what Dijkstra's algorithm finds. Round k knows each way over a vertex below k for no more than its two halves. Round 2 misses the way from 0 over 2 to 1 |
| [warshall.lyr](warshall.lyr) | sets.lyr | Round k of Warshall's algorithm has the pairs that a walk joins whose vertices between are below k, and round n on a graph on n vertices those that any walk joins. Each round is transitive through the vertices below its number and the least such relation with the edges. Compilers close the calls of a program so, and databases recursive queries. The program finds the way from 0 to 2 along the edges from i to i + 1 and none back |
| [implications.lyr](implications.lyr) | warshall.lyr | Formulas of clauses with two literals, and their implication graphs, where the negation of each literal of a clause leads to the other. An assignment that satisfies the clauses makes each literal true that a true one leads to, so there is none if a literal leads to its negation and back. The next file shares this |
| [two_sat.lyr](two_sat.lyr) | implications.lyr | Otherwise there is one (Aspvall, Plass and Tarjan). Unless a literal of variable v is true already, round v makes one true that does not lead to its negation, and with it each literal that it leads to. Warshall's closure decides this, so the rounds compute the assignment: for x or y, not x or y, and not y or not x, they make x false and y true. One way is not enough: the clause not x or not x leads from x to not x, and x false satisfies it. Tools that place labels on a map or plan timetables solve such formulas |
| [shannon.lyr](shannon.lyr) | pigeonhole.lyr, sets.lyr | An encryption whose ciphertexts have as many keys from one message as from another, so that they tell nothing about the message when the key is random, needs at least as many keys as messages (Shannon). The one-time pad modulo p has exactly one key from each message to each ciphertext. So the shift of one letter keeps it secret, but no scheme with 26 keys keeps two letters secret |
| [hamming.lyr](hamming.lyr) | pigeonhole.lyr, sets.lyr | The Hamming distance, the number of places where two words differ, is a metric. So a code whose words are at least d apart detects 1 to d - 1 errors in a word, and if 2 * t < d only the word sent is within t places of a word with t errors. A code of words of k + e symbols below q that are at least e + 1 apart has at most q ^ k words (Singleton), since the pigeonhole principle gives two with the same first k symbols. The code of repeated symbols meets the bound, and symbols of any size break it |
| [erdos_szekeres.lyr](erdos_szekeres.lyr) | pigeonhole.lyr | Of r * s + 1 numbers in a row, more than r rise or more than s fall (Erdős and Szekeres). The labels of a number, the lengths of the longest chains that rise or fall to it, come from those before it, as in the dynamic program for a longest increasing subsequence, and no chain is longer. For distinct numbers the rise is strict. 2, 3, 0, 1 has no three that rise or fall, so r * s numbers are not enough |
| [regex.lyr](regex.lyr) | sets.lyr, sequence.lyr | The matcher of Brzozowski takes the derivatives of a regular expression by the characters of a word in turn, and says yes exactly for the words of the expression. It reads each character once and does not go back, as a lexer does. It accepts abab for (ab)* and refuses aba by computing alone |
| [arden.lyr](arden.lyr) | regex.lyr | If the words of x are those of a before a word of x and those of b, then x has each word of a* b, and if a has no empty word these are all the words of x (Arden, `Language.self_eq_mul_add_iff`). So the equations of the states of an automaton can be solved one state after the other into a regular expression for its language (Brzozowski and McCluskey). The automaton that counts the letters 1 modulo 2 accepts exactly the words of (0 + 1 0* 1)*, and the matcher of regex.lyr accepts 101 and refuses 10 by computing alone. Without the condition the solution is not unique: with the empty word as a and no word in b, each language solves the equation, and a* b has no word |
| [sorting.lyr](sorting.lyr) | sets.lyr, sequence.lyr | Insertion sort and merge sort give a list in order with the same members, each as often, for any comparison that orders each pair one way or the other. Two such lists are the same if the comparison is also transitive and orders no two different numbers both ways. So any two correct sorts of numbers agree, and a test can check a fast one against a simple one. A comparison of keys that ties numbers leaves their order open: merge sort gives 0, 2, 1 for 0, 1, 2 where all keys are the same, and insertion sort keeps 0, 1, 2 |
| [tournament.lyr](tournament.lyr) | sorting.lyr | In a tournament each two players met once and one of them won. Insertion sort with the results as its comparison ranks the players so that each beat the next one (Rédei), since the sorts of sorting.lyr need only that each two members are in order one way or the other. So a sort with a comparison that is not transitive, as rock, paper and scissors is, still returns each member once, each before one that it may come before. A player with the most wins beat each other player or beat one who beat them, so it reaches each player in at most two steps (Landau's king) |
| [union_find.lyr](union_find.lyr) | sets.lyr | Union-find with a label for each vertex, where an edge from a to b gives each vertex with the label of a the label of b. Two vertices have one label after the edges if and only if the edges join them, so an edge between two such vertices changes nothing and Kruskal's algorithm may skip it. Each edge takes at most one label away, so edges that join n vertices number at least n - 1 (`SimpleGraph.Connected.card_vert_le_card_edgeSet_add_one`). The path from 0 to 3 shows that n - 1 are enough |
| [nfa.lyr](nfa.lyr) | sets.lyr, sequence.lyr | The subset construction: the deterministic automaton on sets of the states of a nondeterministic one accepts the same words, if the automaton has n states (`NFA.toDFA_correct`). Lexers and regular expression engines build their automata so. The checker runs an automaton of three states that asks whether the character before the last one is 1, and the sets show that no way reads 0, 1 to its accepting state. The sets can grow, so they may have more members than the set at the start |
| [forests.lyr](forests.lyr) | union_find.lyr | A forest, where the edges before each edge do not join its ends, as the edges that Kruskal's algorithm keeps. Each of its edges takes exactly one root away from the labels of union-find, so a forest of m edges on n vertices leaves n - m roots, and a forest whose edges join n vertices has n - 1 edges (`SimpleGraph.IsTree.card_edgeFinset`). The path from 0 to 3 is one, and a loop at 0 shows that the edges must form a forest |
| [kruskal.lyr](kruskal.lyr) | union_find.lyr, forests.lyr, spanning.lyr | Kruskal's algorithm takes the edges in their order and keeps each edge whose ends the kept edges do not join yet, which the labels of union-find tell (quick-find). Each edge that it skips joins two vertices that the kept edges join. If the edges join each vertex to 0, the kept edges form a spanning tree in any order of the edges (`SimpleGraph.Connected.exists_isTree_le`), and a minimum one if the edges come in the order of their prices: each kept edge is a lightest edge across the cut of the vertices with the label of its tail, and the cut property of spanning.lyr keeps it in a tree that costs no more than any other. On a triangle with the prices 1, 1 and 2 the algorithm keeps the two edges of price 1. If the edge of price 2 comes first, it keeps a tree of price 3, although the other two edges cost 2 |
| [crossings.lyr](crossings.lyr) | spanning.lyr | Whether an edge crosses a cut, as a flag that computes, and a search that goes through the edges and keeps the first of the lightest ones across the cut. If an edge crosses, the search finds a lightest edge across the cut (`lightest` of spanning.lyr), and otherwise it shows that none crosses |
| [prim.lyr](prim.lyr) | spanning.lyr, crossings.lyr | Prim's algorithm grows a tree from vertex 0 and adds in each step a lightest edge of those with one end in the tree, with its other end. Both ends of each edge of the tree are in it, so no edge of the tree crosses its cut, and the cut property of spanning.lyr keeps the edges in a tree that costs no more than any other. Each step adds a vertex and an edge, and while the tree misses a vertex of a connected graph an edge crosses it. So after n - 1 steps the edges form a minimum spanning tree, in any order of the edges. On a triangle with the prices 3, 1 and 2 the algorithm takes the edge of price 2 from 0 and then the edge of price 1 from the new vertex, a tree of price 3 |
| [rabin.lyr](rabin.lyr) | chinese.lyr | Modulo a prime two numbers with one square are equal or opposite (`eq_or_eq_neg_of_sq_eq_sq` in `ZMod p`). Modulo the product n of two odd primes p and q a square has two more roots: the Chinese remainder theorem gives each x prime to n a partner with the remainder of x modulo p and of -x modulo q. A root that is neither r nor -r differs from r by a multiple of exactly one of p and q, so an oracle of square roots modulo n, which sees only the square, splits n with x or with its partner (Rabin). So decrypting Rabin's cryptosystem is as hard as factoring n. 2 and 5 have the square 4 modulo 21 = 3 * 7 |
| [automata.lyr](automata.lyr) | pigeonhole.lyr, sequence.lyr | A finite automaton with n states that accepts a word of at least n characters passes one state twice within the first n of them. So the word splits into a, b and c, where b has a character and a and b have at most n of them together, and the automaton accepts a, any number of copies of b and then c (pumping lemma). The next file shares this |
| [brackets.lyr](brackets.lyr) | automata.lyr | No finite automaton accepts each word of n opening brackets followed by n closing ones and only words with as many of both, so none accepts exactly the words of n of each. So regular expressions cannot check how brackets, tags or blocks nest, and a parser for them needs a stack |
| [nerode.lyr](nerode.lyr) | pigeonhole.lyr, automata.lyr | An automaton leads two words to the same state only if each word after them takes both into its language or neither, so k words that are pairwise apart need k states. If each word is alike one of n words, the automaton on their classes accepts the language, and no automaton with fewer states does if the n words are pairwise apart (Myhill, Nerode, `Language.isRegular_iff_finite_range_leftQuotient`). Automata are minimized so. The words whose character before the last one is 1 need four states, one for each of 00, 01, 10 and 11, although the automaton of nfa.lyr for them guesses with three |
| [shares.lyr](shares.lyr) | sets.lyr | A word as the sum of what each of n threads has of it, and what a thread knows of a word. The locks and counts share this |
| [runs.lyr](runs.lyr) | cases.lyr | Runs of threads that take their steps in any order. What the start has and each step keeps holds in all states |
| [lock_rules.lyr](lock_rules.lyr) | shares.lyr | The steps of a [mutex or an `rw_lock`](../../../lyren/generate/counts.md#shared-mutexes) that native workers share, and what holds in every state. The next two files share this |
| [lock_steps.lyr](lock_steps.lyr) | lock_rules.lyr, runs.lyr | Each step keeps what holds in every state |
| [locks.lyr](locks.lyr) | lock_steps.lyr | For any number of workers, a writer has the lock alone, and what a holder read behind it stays as it is for as long as it has the lock. Two readers can have it at once |
| [counts.lyr](counts.lyr) | shares.lyr, runs.lyr | For any number of workers, the strong count of an [`arc`](../../../lyren/generate/counts.md#workers) is the number of its handles. The value ends exactly once, when the last handle goes, and never before that. A count of zero stays zero, so a later upgrade fails |
| [deadlock.lyr](deadlock.lyr) | cases.lyr | If each thread that waits holds only locks of a lower rank than the one it waits for (Havender), the rank of the awaited lock rises from a thread that waits to the one that holds that lock and waits too. So no threads wait for each other in a cycle, and of n threads that all wait at least one waits for a lock that none of them holds. Dining philosophers who take the lower of their two forks first (Dijkstra) are never all waiting for forks that the others hold at a table of two or more. If each takes the fork on the left first, all of them can wait at each table, so no ranks of the forks put that in order. In a row, where no fork follows the last one, the fork on the left first is in order |
| [two_phase.lyr](two_phase.lyr) | cases.lyr | If each transaction takes all of its locks before it gives one back (two-phase locking of Eswaran, Gray, Lorie and Traiger) and a writer holds the lock on an item alone, each conflict goes from the transaction with the lower lock point to the one with the higher. So the order of the lock points is a serial order with the same conflicts, and the graph of the conflicts has no cycle. Databases lock so for serializable transactions. When transaction 0 reads item 0 before transaction 1 writes it, and transaction 1 writes item 1 before transaction 0 reads it, no serial order explains the schedule, so transaction 0 has no lock point |
| [fixed_points.lyr](fixed_points.lyr) | cases.lyr, path.lyr | A monotone map of a complete lattice has a least and a greatest fixed point (Knaster and Tarski), and a map after another one takes the least fixed point of their composite to the other one (rolling rule). The rounds of a monotone map from the least element stay below each element that it takes no higher, so a round that changes nothing is its least fixed point (Kleene), and the rounds stop within the height of the order. The next files share this |
| [abstraction.lyr](abstraction.lyr) | fixed_points.lyr | The laws of Galois connections. If an abstract step describes the concrete one, then an abstract element that it takes no higher stands for one above the least fixed point and above each round of the concrete step, and the best abstract step is below each such one (abstract interpretation). So a static analysis that stops covers each state that a program reaches |
| [parity.lyr](parity.lyr) | abstraction.lyr, sets.lyr | The parity analysis of a counter that starts at 0 and adds 2 stops within two rounds, so the counter reaches only even numbers |
| [rewriting.lyr](rewriting.lyr) | cases.lyr, path.lyr | If two steps from a term can be joined with at most one step after the first, so can any two runs of steps (Church and Rosser), and then terms that are equal by the steps in either direction reach a common term. If no run goes on forever, joined single steps are enough (Newman), but not without that. With either, the normal form of a term does not depend on the order of the steps, as for an evaluator or the rules of an optimizer |
| [combinators.lyr](combinators.lyr) | rewriting.lyr, cases.lyr, path.lyr | Combinatory logic with S and K (`SKI` of Cslib): K x y steps to x and S x y z to x z (y z). Its terms have no binders, so running them needs no substitution. Yet bracket abstraction turns a term with a variable into one that, applied to a term, runs to the first with the variable replaced (combinatory completeness), which is how Turner compiled lazy functional languages to combinators. Turing's Theta gives each term f a fixed point, since Theta f runs to f (Theta f). Parallel steps have the diamond property (Tait and Martin-Lof), so the steps are confluent (Church and Rosser) and a term has at most one normal form. S and K are not convertible, so combinatory logic is consistent |
| [undecidable.lyr](undecidable.lyr) | combinators.lyr, rewriting.lyr, cases.lyr | No combinator decides a property of terms that conversion keeps, if some terms have it and some have not (Rice's theorem, `ComputablePred.rice` of Mathlib, and Scott's theorem for the lambda calculus, with a term in place of its code). A decider d fails on the fixed point t of [x] d x b a, which converts to b if d t is true and to a if d t is false. So no combinator tells whether its argument converts to K |
| [lambda.lyr](lambda.lyr) | rewriting.lyr, cases.lyr, path.lyr | The untyped lambda calculus with full beta reduction is confluent (Church and Rosser, `confluent_fullBeta` of Cslib): two runs of steps from a term meet again, whichever redexes they contract. Renamings and substitutions of all de Bruijn indices at once compose, so substitutions carry parallel steps (Tait and Martin-Lof). Each parallel step from a term ends in a term with a parallel step to the complete development of the first (the triangle of Takahashi), which gives the diamond property (`par_diamond`). So a term has at most one result without a redex, and the booleans of Church are not convertible: the lambda calculus is consistent. Omega steps to itself, and the development of (λ. 0 0) (λ. 0) keeps the redex that it creates |
| [normalization.lyr](normalization.lyr) | cases.lyr, path.lyr | Simply typed combinatory logic: K has the types a -> b -> a and S the types (a -> b -> c) -> (a -> b) -> a -> c of Curry, and a variable has the type that a context gives it. A step keeps each type of a term (subject reduction), and each term with a type runs to a normal form (weak normalization), by the reducibility of Tait that Cslib uses for `Stlc.strong_norm`. So typed programs of combinators end with a value of their type. I = S K K has the type a -> a, and a variable applied to itself has no type in any context |
| [hoare.lyr](hoare.lyr) | sets.lyr | The rules of Hoare derive only valid triples `{p} c {q}` of a language with assignments, sequences, conditionals and while loops: if p holds before c and c ends, q holds after it. With Dijkstra's weakest precondition, which is its own loop invariant, they derive each valid triple (Cook's relative completeness). So a verifier that checks the side conditions of the rules proves what the programs do. Swapping through a third variable swaps, adding m to a sum n times computes n * m, and the rule for assignments holds backwards but not forwards |
| [small_steps.lyr](small_steps.lyr) | hoare.lyr, sets.lyr, cases.lyr | The small steps of a machine that runs the language of hoare.lyr one assignment, test or unrolled loop at a time (Plotkin) take a command from s to skip at t exactly when its big steps run from s to t (`big_iff_small` of Nipkow and Klein). So the rules of Hoare are sound for the machine. Each run from a state ends at one state, so the machine stops at one state at most, and each command other than skip takes a step. The loop whose test always passes comes back to itself after three steps and never reaches skip |
| [octets.lyr](octets.lyr) | cases.lyr | [Chapter 41](../../../lyren/.x/spec/41-semantics.md#first-proof-target) for closed octets and Booleans. Inference after erasure returns the original sort. Successful inference reconstructs a tree with the given erasure and yields a run to a value of the inferred sort. A typed term is a value or steps. Each prefix preserves the inferred sort. A value cannot step. All runs to values agree with direct evaluation of the syntax. Each step has a unique result and reduces the number of additions and choices. Wrapping 255 + 1 gives 0. A literal 256 in the unselected arm prevents typing the whole choice |
| [type_safety.lyr](type_safety.lyr) | cases.lyr, path.lyr | A term of the typed arithmetic expressions of Pierce, with booleans, numbers, a test and the successor, predecessor and zero test of a number, that has a type is a value or takes a step (progress), and a step keeps its type (preservation). So no run of a term with a type gets stuck, while `succ true` is stuck and has no type. A term has at most one type, a step leads to one term, and a term runs to at most one value. A step back need not keep the type: `if true then 0 else false` steps to 0 but has no type |
| [simply_typed.lyr](simply_typed.lyr) | cases.lyr, path.lyr | A closed term of the simply typed lambda calculus with booleans that has a type is a value or takes a step with call by value (progress), and a step keeps its type (preservation), so no run of it gets stuck. Renamings and substitutions that respect the types of the variables keep the type of a term, which gives weakening and the substitution lemma. `true false` is stuck and has no type, and the variable 0 has a type in a context that gives it one but is stuck, so progress needs closed terms. `twice negate true` runs in six steps to `true` |
| [compiler.lyr](compiler.lyr) | cases.lyr, path.lyr, sequence.lyr | A compiler from arithmetic expressions with numbers, variables, sums, products and differences to the postfix code of a stack machine is correct: the code of e pushes the value of e and leaves the stack below it and the code after it as they were (McCarthy and Painter). The machine runs in any algebra of the operations, so on expressions in place of numbers the code of e leaves e alone on the stack, and no two expressions have the same code. The code of e in front of c is the code of e followed by c, so the code of a sum is the code of its operands and then `add`. Folding each operation on two numbers keeps the value of each expression, so the folded code is correct as well. The code of `(2 + 3) * x - 1` has seven instructions and the folded code five, and with x = 4 it leaves 19. A compiler that puts the operands in the other order gets sums and products right, but runs 3 - 1 as 1 - 3, which is 0 |
| [crdt.lyr](crdt.lyr) | cases.lyr, path.lyr, sequence.lyr | Replicas of a state-based CRDT merge the states they receive with a join. If the join is associative, commutative and idempotent, then two replicas that got the same states are in the same state, whatever the order in which the states came and however often each came (strong eventual consistency, Shapiro and others). A replica that got each state of another one is above it, and merging the state of another replica is merging each state that came to it. The G-Counter, with the larger count for each replica, is such a join. Addition counts a state that came twice twice, and a register that keeps the state that came last depends on the order |
| [clocks.lyr](clocks.lyr) | cases.lyr, path.lyr | Vector clocks of Fidge and Mattern: each process counts the events of each process that it knows of, an event counts one more of its own, and a receive first takes the larger of the counts of its process and of the stamp that the message carries. Then event e happened before event f (Lamport) if and only if e is not f and no count in the stamp of e is larger than in the stamp of f, and the count for the process of e alone decides it. So debuggers, the version vectors of replicated stores and race detectors read causality off the stamps. Two events are concurrent if and only if each stamp counts more events of its own process than the other, and no assignment of natural timestamps makes strict inequality equivalent to causality for every run. In the example, event 0 is concurrent with events 1 and 2, but 1 happened before 2 |
| [peterson.lyr](peterson.lyr) | cases.lyr, path.lyr | Peterson's mutual exclusion for two processes: each raises its flag, gives the turn to the other one and waits until the flag of the other one is down or the turn is its own. In each execution under each schedule the two processes are never in their critical sections at once, one of them can always move, a process at the wait enters with its next step while the other one is idle, and while process 0 waits, process 1 enters at most once (bounded bypass). So two threads can share a resource with atomic reads and writes alone. With the flags alone, two processes that take turns step by step both wait forever after four steps. If each gives the turn to itself, both are inside after six steps |
| [bisimulation.lyr](bisimulation.lyr) | cases.lyr, path.lyr, sequence.lyr | Two states of labelled transition systems are bisimilar if a relation links them that matches each move of either state by a move of the other into linked states again (Milner and Park; `Bisimilarity` of Cslib). Bisimilarity is an equivalence and the largest bisimulation, and bisimilar states have the same traces. The converse fails: of two vending machines, the second chooses the drink when it takes the coin, so they have the same traces but no bisimulation links them. If no state has two moves with the same action, the same traces are a bisimulation. So a test that watches only the actions cannot tell such processes apart, but one that may refuse a drink can |
| [hennessy_milner.lyr](hennessy_milner.lyr) | bisimulation.lyr, cases.lyr, path.lyr, sequence.lyr | The formulas of Hennessy and Milner say true, not, and, and "after some move by a" (`HML.Proposition` of Cslib). States linked by a bisimulation satisfy the same formulas (`bisimilarity_satisfies_iff`). With excluded middle, states that satisfy the same formulas are bisimilar if each state has finitely many moves by each action (`theoryEq_eq_bisimilarity`). The formula that tea and coffee can both follow the coin holds for the first vending machine of bisimulation.lyr and fails for the second, so it tells apart two machines with the same traces. Both machines have finitely many moves |
| [lwe.lyr](lwe.lyr) | cases.lyr, path.lyr | Regev's encryption from learning with errors, from which lattice schemes such as Kyber descend. A public key has samples modulo q = 2 * h whose second parts are the products of the first with the secret plus small errors. A bit is sent as the sum of some samples with the bit times h added, and the owner of the secret reads it from whether what is left after the product with the secret is below h. This is right when the errors of the chosen samples add up to less than h, so when m errors of at most c have m * c < h, and the sum of two ciphertexts decrypts to the xor of their bits. Modulo 20 with the secret (3, 7), the errors 9, 0 and 9 are each below 10, but the first and the last sample send 0 as 1 |
| [shatter.lyr](shatter.lyr) | sets.lyr, path.lyr | A family of sets shatters a set if each part of the set is what some set of the family has in common with it. Which sets a family of subsets of n points shatters has an answer, found point by point. The intervals of three points on a line shatter the two ends, which are no interval, but not all three points |
| [sauer_shelah.lyr](sauer_shelah.lyr) | shatter.lyr | A family shatters at least as many sets as it has (Pajor), so a family that shatters no set of more than d of n points has at most C(n, 0) + ... + C(n, d) sets (Sauer and Shelah). So a class of concepts of VC dimension d labels n points in a number of ways that grows as a polynomial of degree d, not as 2 ^ n, which lets a sample whose size grows with d suffice to learn it. The seven intervals of three points meet the bound, and the bound for d fails for families that shatter sets of d + 1 points |
| [ackermann.lyr](ackermann.lyr) | cases.lyr | Each primitive recursive function of k arguments, built from zero, successor, projections, composition and recursion, stays below a row of Ackermann's function at the sum of its arguments. So no primitive recursive function is ack, nor its diagonal. Each row of ack is primitive recursive, so loops whose rounds are known when they start compute each row but not ack, which recurses on two arguments at once. Row 2 stays below no row up to 2, so no single row bounds them all |
| [irrational.lyr](irrational.lyr) | divisors.lyr | The square of a fraction is no prime, so √2 is irrational |
| [chinese.lyr](chinese.lyr) | pigeonhole.lyr | A one-to-one function from a finite set to itself reaches each element, so there is one number below `m * n` for any two remainders of `m` and `n` without a common factor (Chinese remainder theorem) |
| [factors.lyr](factors.lyr) | primes.lyr | Each number above 0 is the product of a list of primes, and any two such lists are permutations of each other |
| [powers.lyr](powers.lyr) | divisors.lyr | Laws of powers and of numbers with the same remainder, which the next files share |
| [cycles.lyr](cycles.lyr) | pigeonhole.lyr, powers.lyr | A tortoise that walks by f through the numbers below n one step at a time and a hare that takes two steps meet within n steps (Floyd). Where they meet first after the tortoise starts again, the cycle starts. So the rho method of Pollard, with `y * y + c` modulo n, finds within p steps two values whose difference a factor p of n divides |
| [lame.lyr](lame.lyr) | divisors.lyr, powers.lyr | If Euclid's algorithm on `a > b` takes `n + 1` steps, then b is at least the Fibonacci number `fib (n + 2)` and a at least `fib (n + 3)` (Lame). So it takes at most five steps for each decimal digit of b and two for each bit, at most 128 for two words of 64 bits. Consecutive Fibonacci numbers take the most steps and have no common divisor but 1, and 144 and 89 need the five steps for each digit. The algorithm stops and finds the greatest common divisor |
| [bezout.lyr](bezout.lyr) | lame.lyr | Each step of Euclid's algorithm keeps two coefficients, so `a * x = b * y + gcd a b` for some x and y if a is positive (Bezout, the extended Euclidean algorithm). So a has an inverse modulo n exactly when `gcd a n = 1`, the gcd is the least positive `a * x - b * y`, and `a * x = b * y + c` has a solution exactly when the gcd divides c. Two numbers without a common divisor but 1 divide a number together when each does, and `gcd a b * lcm a b = a * b`, where the least common multiple divides each common multiple. 17 and 2753 are inverses modulo 3120, and 4 has no inverse modulo 6 |
| [periods.lyr](periods.lyr) | lame.lyr | A word with the periods p and q and at least `p + q - gcd p q` letters has the period `gcd p q` (Fine and Wilf, `List.HasPeriod.gcd`), and each letter is then the one at its place modulo the period. The proof follows Euclid's algorithm and drops the last q letters at each subtraction of q. So words x and y with xy = yx are powers of the first `gcd a b` letters of x (Lyndon and Schutzenberger), and occurrences of a pattern at s, s + d and s + e give it the period `gcd d e`, as string matching uses. aabaa has the periods 3 and 4 but not 1, so one letter fewer is not enough |
| [borders.lyr](borders.lyr) | periods.lyr | The failure function of Knuth, Morris and Pratt: a border of the first n letters is a word that they begin and end with, and the longest one b gives the least period `n - b`. The borders are the longest one and its borders, so the longest border of `n + 1` letters is `c + 1` for the first border c along this chain whose next letter is the letter at n. The table of the search holds the longest border for each length, and it gives 2 for aabaa. The step without the chain would leave aabaaa no border but the empty one, although aa is one |
| [montgomery.lyr](montgomery.lyr) | bezout.lyr | Montgomery's reduction: with `n * k + 1` a multiple of r, REDC adds to t the multiple of n that makes the sum a multiple of r, so it divides exactly by r, and `redc t * r` is t modulo n. For t below `r * n` the result is below `2 * n`, and one subtraction of n brings it below n. If `gcd r n = 1`, products and powers of numbers in the form `a * r` modulo n are the forms of the products and powers, a number goes in by a product with `r * r` and out by REDC alone, and k exists. RSA and elliptic curve code multiply so without dividing by n. REDC alone may give n or more: with r = 4, n = 3 and k = 1 it takes 11 to 5 |
| [common_modulus.lyr](common_modulus.lyr) | bezout.lyr | If one message m goes to two recipients with the same modulus n and exponents e and f without a common factor, then `e * x = f * y + 1` for some x and y, and the power x of the first ciphertext is m times the power y of the second one modulo n (Simmons). An inverse of the second ciphertext thus gives m back without a key and without the factors of n. A second ciphertext without an inverse shares a factor with n that splits n. So two recipients must not share a modulus. 42 with the modulus 55 and the exponents 3 and 7 comes back from 3 and 48 |
| [exponentiation.lyr](exponentiation.lyr) | sets.lyr, powers.lyr | Square and multiply and the ladder of Montgomery compute the remainder of `a ^ e` modulo n from the binary digits of e, the highest first, and reduce each product modulo n, so no number reaches `n * n` (`Nat.pow_mod`). Each e below `2 ^ k` has k such digits (`Nat.digits`). RSA, Diffie and Hellman, ElGamal and the test of Miller and Rabin take their powers so. For k digits square and multiply takes k products and one more for each digit 1, so two exponents that take the same time have as many digits 1: its time leaks this count of a secret key. The ladder takes `2 * k` products for any digits. For `3 ^ 5` modulo 7 both give 5, square and multiply after 5 products and the ladder after 6 |
| [fermat.lyr](fermat.lyr) | powers.lyr | A prime p divides `a ^ p - a`, and `a ^ (p - 1) - 1` if it does not divide a (Fermat), by the binomial theorem for `(a + 1) ^ n` |
| [wilson.lyr](wilson.lyr) | primes.lyr, pigeonhole.lyr, fermat.lyr | `n + 1` is a prime if and only if it divides `n! + 1`, for `n` from 1 on (Wilson) |
| [rsa.lyr](rsa.lyr) | chinese.lyr, fermat.lyr | For two different primes p and q, each e without a common factor with `(p - 1) * (q - 1)` has a d so that the powers e and d modulo `p * q` undo each other (RSA), and both sides of a key exchange get one key (Diffie and Hellman) |
| [blind.lyr](blind.lyr) | rsa.lyr | The owner of a message sends the signer the message times the power e of some r, and takes r out of the signature with an inverse of r. The result is the signature of the message (blind signature of Chaum), and what the signer saw fits each other message with an inverse as well. Without a hash, the signatures of two messages give one of their product |
| [oblivious.lyr](oblivious.lyr) | rsa.lyr | The receiver who wants the message for x sends x plus the power e of some k, and the sender adds the power d of the request minus x or y to each message (oblivious transfer of Even, Goldreich and Lempel). The receiver takes k off the reply for x and gets its message. For x and for y alike each request below n comes from exactly one k, so it does not tell the choice. Whoever also finds the other message gets the power d of the request minus y without d |
| [faults.lyr](faults.lyr) | rsa.lyr, rabin.lyr | A signer with n = p * q can sign m modulo p and modulo q and join both halves with the Chinese remainder theorem, which gives the signature of m modulo n. If a fault spoils the half modulo q, the signature s is still right modulo p, so the power e of s is m modulo p and not modulo q (Boneh, DeMillo and Lipton; Lenstra). So one faulty signature and its message split n as a square root does in rabin.lyr, and a signer that checks s with e first catches each such fault. With n = 15 = 3 * 5 and e = d = 3, the fault 14 for the signature 8 of 2 has the cube 14 modulo 15, and 14 - 2 has the factor 3 and not 5 |
| [hastad.lyr](hastad.lyr) | chinese.lyr | If the same message m goes with the exponent 3 and no padding to three recipients whose moduli have no common factor, and m is below each modulus, then the number below their product with the three ciphertexts as remainders is the cube of m itself, and its integer cube root is m (Hastad's broadcast attack). So the three ciphertexts give m to anyone, without a key |
| [products.lyr](products.lyr) | sets.lyr, powers.lyr | Products of numbers over a set below n. Two maps that take the members of two sets to each other give the same product, and numbers with the same remainders give products with the same remainder |
| [totient.lyr](totient.lyr) | rsa.lyr, products.lyr | If a has no common factor with n, then the power totient n of a is 1 modulo n (Euler), and so the power `k * totient n + 1` of a message without a common factor is the message again (RSA for any modulus). The totient counts the numbers below n with an inverse, which are those without a common factor with n. Conversely, a number whose power totient n is 1 has no common factor with n |
| [orders.lyr](orders.lyr) | powers.lyr | If two powers of a number are 1 modulo p, then so is one for a common divisor of both. lucas.lyr, roots.lyr and schnorr.lyr share this |
| [lucas.lyr](lucas.lyr) | primes.lyr, chinese.lyr, orders.lyr | `n + 1` is a prime if some power n of a is 1 modulo `n + 1`, but no power `n / q` for a prime q that divides n (Lucas). So k squarings decide for `2 ^ (k + 1) + 1` (Pépin), and 65537 is a prime |
| [roots.lyr](roots.lyr) | primes.lyr, fermat.lyr, orders.lyr | For each prime `n + 1` there is an a as lucas.lyr asks for (primitive root), since a polynomial has no more roots modulo a prime than its degree says |
| [certificates.lyr](certificates.lyr) | lucas.lyr, roots.lyr | For positive n, `n + 1` is prime if and only if it has a Lucas certificate |
| [squares.lyr](squares.lyr) | lucas.lyr, roots.lyr | A number without the factor p is a square modulo a prime `p = 2 * m + 1` if and only if its power m is 1 (Euler's criterion), and otherwise this power is -1 (Legendre symbol). So one power decides whether a number is a square, as the test of Solovay and Strassen and the decryption of Goldwasser and Micali need. For a prime `4 * k + 3` the power `k + 1` of a square is a root of it (Rabin), and -1 is a square if and only if m is even. Without a prime this fails: 8 has the power 4 equal to 1 modulo 9 and is no square |
| [miller_rabin.lyr](miller_rabin.lyr) | squares.lyr | For a prime `n + 1` with `n = 2 ^ s * d`, the power d of a number without the factor `n + 1` is 1, or one of its squarings before the power n is -1 (Miller and Rabin). So a number for which neither holds shows that `n + 1` is no prime. Fermat's test with the base 2 accepts 561, but 2 is such a witness for it. Key generation for RSA runs this test |
| [korselt.lyr](korselt.lyr) | roots.lyr, chinese.lyr | n divides `a ^ n - a` for each a if and only if no square of a prime divides n and `p - 1` divides `n - 1` for each prime p of n (Korselt's criterion). 561 = 3 * 11 * 17, 1105 = 5 * 13 * 17 and 1729 = 7 * 13 * 19 satisfy it and are no primes (Carmichael numbers). So each base without a common factor with 561 passes the test of Fermat, the test with all these bases proves no prime, and miller_rabin.lyr is needed. A base with a common factor fails it, as 3 does for 561 |
| [carmichael.lyr](carmichael.lyr) | korselt.lyr | A composite n that satisfies Korselt's criterion has three primes `p < q < r` such that `p * q * r` divides n, and n is odd (Carmichael). For primes `p < q`, `q - 1` divides `p * q - 1` only if it divides `p - 1`, which is smaller, and no square of a prime divides n. So no product of two primes, and no modulus of RSA, is a Carmichael number. Without `p < q` the claim fails for `2 * 2`, since 1 divides 3 |
| [goldwasser_micali.lyr](goldwasser_micali.lyr) | squares.lyr | Modulo a prime `p = 2 * m + 1`, the power m of a product is the product of the powers m, so the Legendre symbol is multiplicative: a product is a square if both or neither of two numbers without the factor p are squares. Goldwasser and Micali send 0 as `x * x` and 1 as `y * x * x` for a y that is no square. Euler's criterion reads the bit back, a number has one reading, and the product of two ciphertexts encrypts the exclusive or of their bits. With a square y the ciphertext of 1 reads as 0 |
| [blum.lyr](blum.lyr) | goldwasser_micali.lyr, rabin.lyr | For primes `p = 4 * a + 3` and `q = 4 * b + 3`, -1 is no square modulo either (`ZMod.exists_sq_eq_neg_one_iff`), so of x and -x exactly one is a square modulo each. So of the four roots of the square of x modulo `n = p * q` exactly one is a square, and squaring takes the squares modulo n one to one to each other (Blum). The owner of p and q finds that root of c with the powers `a + 1` of c modulo p and `b + 1` modulo q, and so decrypts each x that is a square, as the generator of Blum, Blum and Shub and the cipher of Blum and Goldwasser need. Modulo 21 = 3 * 7 the square 4 has the roots 2, 5, 16 and 19, and only 16 is a square. With the prime 5 the squares 4 and 1 have the same square modulo 15 |
| [poker.lyr](poker.lyr) | squares.lyr, rsa.lyr | Modulo a prime p, a power e with an inverse d modulo `p - 1` is a cipher that d undoes for each card below p, and two such ciphers commute. So the mental poker of Shamir, Rivest and Adleman deals cards without a trusted dealer, and Shamir's three-pass protocol sends a message without a shared key: both players remove their layers in either order. The cipher keeps the cards of a deck apart, and a card is a square exactly if its ciphertext is one. With Euler's criterion anybody reads this from the ciphertext (Lipton), so a deck of squares and non-squares leaks one bit of each card |
| [gauss.lyr](gauss.lyr) | squares.lyr, products.lyr | For a prime `p = 2 * m + 1` and a without the factor p, the power m of a is the power k of -1, where k counts the x from 1 to m for which `a * x` leaves more than m (Gauss's lemma). The remainders of the `a * x`, each above m replaced by p minus it, are the numbers from 1 to m again, since the inverse of a takes them back. With Euler's criterion a is a square if and only if k is even. So a count decides the rule for 2 in the Jacobi symbols of the test of Solovay and Strassen, and the lemma is a step to quadratic reciprocity. 2 leaves 2 modulo 3, which is above 1, so 2 is no square modulo 3 |
| [two_square.lyr](two_square.lyr) | gauss.lyr | 2 is a square modulo an odd prime p if and only if p leaves 1 or 7 modulo 8 (`ZMod.exists_sq_eq_two_iff`). For `p = 2 * m + 1` each `2 * x` with x from 1 to m is below p, so Gauss's lemma counts the x above `m / 2`, and there are `m - m / 2` of them. The count is even for m = 4 * j and 4 * j + 3 only. The test of Solovay and Strassen takes each factor 2 out of a Jacobi symbol with this rule. 2 leaves 2 modulo 3, so it is no square there |
| [eisenstein.lyr](eisenstein.lyr) | gauss.lyr | For an odd a without the factor of a prime `p = 2 * m + 1`, the count of Gauss's lemma and the sum of the quotients of the `a * x` by p, for x from 1 to m, have the same parity (Eisenstein). So a is a square modulo p if and only if that sum is even. For two primes the two sums count the points of a rectangle below and above its diagonal, which gives quadratic reciprocity and with it the Jacobi symbol of the test of Solovay and Strassen. For p = 3 and a = 5 the sum alone is 1 |
| [reciprocity.lyr](reciprocity.lyr) | eisenstein.lyr | For two odd primes p and q, q is a square modulo p exactly when p is one modulo q, unless both leave 3 over 4, and then exactly one of the two is (`legendreSym.quadratic_reciprocity`). For `p = 2 * m + 1` and `q = 2 * n + 1` the two sums of eisenstein.lyr count the points of the rectangle from 1 to m and 1 to n on either side of its diagonal, so they add up to `m * n` (Eisenstein). The test of Solovay and Strassen computes its Jacobi symbols with this law. 7 is a square modulo 3, but 3 is none modulo 7 |
| [residues.lyr](residues.lyr) | fermat.lyr | Numbers with the same remainder by their difference, and the inverse modulo a prime. The next files share this |
| [polynomials.lyr](polynomials.lyr) | residues.lyr | Polynomials modulo a prime: the quotient by a root, and one with given values (Lagrange interpolation). The next four files share this |
| [shamir.lyr](shamir.lyr) | polynomials.lyr | Modulo a prime there is exactly one polynomial with k coefficients for any k values at different points (Lagrange interpolation). So k shares restore a secret, but if the polynomial has one coefficient more, then they fit each secret equally well (Shamir's secret sharing) |
| [reed_solomon.lyr](reed_solomon.lyr) | polynomials.lyr | If the values of a polynomial with k coefficients are sent for m points, then up to e errors leave only one message if `k + 2 * e ≤ m`. If `k + 2 * e` is more than m, then some word comes from two messages with up to e errors each (code of Reed and Solomon) |
| [universal.lyr](universal.lyr) | reed_solomon.lyr | Two messages with k blocks modulo a prime p, taken as the coefficients of a polynomial, have the same value at fewer than k of m different keys (`Polynomial.card_roots'`), so the polynomial is a universal hash (Carter and Wegman). A tag adds a pad that is used once, as in Poly1305 and GHASH. Whoever has seen one message with its tag makes another pass under at most k of the keys, so with p equally likely keys a forgery succeeds with a chance of at most k / p. With one block exactly this one key exists |
| [kzg.lyr](kzg.lyr) | polynomials.lyr | A commitment to a polynomial is its value at a secret t, computed from the published powers of t, and the quotient by `x - z` opens it at z, since `f x - f z` is a multiple of `x - z` (commitments of Kate, Zaverucha and Goldberg, `Polynomial.X_sub_C_dvd_sub_C_eval`). In the exponents modulo a prime, two openings of one commitment at one point to different values give `g ^ (1 / (t - z))`, which the strong Diffie-Hellman assumption says nobody finds, and whoever knows t opens each commitment to each value. Openings at one point add, so PLONK checks many at once, and if the combinations with two different factors pass, then so does each opening alone. The line 2 + x modulo 7 with t = 3 opens at 1 to 3 and, with t, to 0 |
| [sumcheck.lyr](sumcheck.lyr) | universal.lyr | The sumcheck protocol of Lund, Fortnow, Karloff and Nisan modulo a prime: a prover shows the sum of g over the points whose k variables are 0 or 1, one variable in each round. The honest prover always passes. If the claim is wrong and the verifier accepts, then in some round the prover sent a polynomial whose values at 0 and 1 are wrong but that agrees at the challenge with the sum over the rest of the cube. If g and the polynomials have fewer than m coefficients in each variable, then fewer than m of any different challenges let that round pass, so each round lets a wrong claim through with a chance below m / p. Interactive proofs for counting and for PSPACE, the delegation of Goldwasser, Kalai and Rothblum and many succinct arguments run this protocol. For x y + x modulo 5, a prover that claims 4 in place of 3 passes under the challenge 1, where its line crosses the true one, and fails under 2 |
| [ntt.lyr](ntt.lyr) | residues.lyr | The number-theoretic transform (NTT) of m values a j with a root w takes k to the sum of `a j * w ^ (j * k)`. If w is a principal root of order m modulo n + 1, so that the powers of each `w ^ d` with `0 < d < m` add up to 0, the transform with the inverse of w, times the inverse of m, gives each value back (the inverse NTT). A root of order m is principal if each such `w ^ d - 1` has an inverse, as modulo a prime for the least such m. The transform of `2 * m` values is the one of the even values plus `w ^ k` times the one of the odd values, both with the root `w * w` (Cooley and Tukey), so the FFT that halves `2 ^ t` values t times computes it, and the transform repeats after m if `w ^ m` is 1, so one butterfly serves two outputs. Kyber and Dilithium multiply polynomials so. Modulo 17 the root 4 takes 1, 2, 3, 4 to 10, 7, 15, 6 and back, and 16, whose square is 1 already, does not give the spike at 0 back |
| [inner_product.lyr](inner_product.lyr) | residues.lyr | The prover of the inner-product argument knows vectors a and b of length `2 ^ t` with `P = <a, g> + <b, h> + <a, b> * u` and sends the cross terms L and R of their halves in each of t rounds. With a challenge x and its inverse y it halves a to `x * a_lo + y * a_hi` and b to `y * b_lo + x * b_hi`, and the verifier halves g and h the other way and adds `x * x * L + y * y * R` to P. The halved vectors commit to `x * y * P` and these terms, so the honest prover convinces the verifier after any number of rounds (Bootle, Cerulli, Chaidos, Groth and Petit; Bulletproofs). Modulo 17 two rounds for four entries pass, and fail with P + 1 or with the challenges in place of their inverses |
| [bls.lyr](bls.lyr) | residues.lyr | The BLS signature of m under the key `g ^ x` is `H(m) ^ x`, and the pairings check `s = h m * k` between the exponents modulo the prime n + 1 (Boneh, Lynn and Shacham). Two signatures that pass for one key and one message agree. Signatures of one message add up to one that passes for the sum of the keys, and those of j messages to one that passes for the sum of the `h (m i) * k i` (aggregates of Boneh, Gentry, Lynn and Shacham). The rogue key `g ^ y / k` makes the signature that y alone gives pass for both keys on each message, and with y = 0 the signature 0 passes. A proof of possession for the rogue key, a signature of that key under a second hash, gives the signature of the honest signer on it, which nobody finds by the assumption of Diffie and Hellman, and with one hash for both that signature gives the proof (Ristenpart and Yilek). An aggregate does not check its parts: d moved from one signature to the other keeps the sum, and a part that moved by no multiple of n + 1 fails (the splitting of zero of Quan). Modulo 11 with the hash m + 2 the rogue key 35 for the key 3 and y = 5 makes 30 pass for both on 4, and the signatures 18 and 28 of 4 and 5 under 3 and 4 give the parts 19 and 38, which fail, with a sum that passes |
| [boneh_franklin.lyr](boneh_franklin.lyr) | bls.lyr | Identity-based encryption: the identity i of a user hashes to `Q_i = g ^ q i`, the center with the master key s gives the user the key `Q_i ^ s`, which is the BLS signature of i, and anybody who knows i and `g ^ s` sends `g ^ r` and `m * e(Q_i, g ^ s) ^ r` (BasicIdent of Boneh and Franklin). The key decrypts, and so does each key that passes the check of a signature. A key that decrypts one ciphertext with r no multiple of the prime n + 1 passes that check, so identity-based encryption gives signatures (Naor). The product of two ciphertexts encrypts the product of the messages, anybody can multiply the message without the key, and one r for two messages gives their quotient away. Whoever knows c with `Q_i = Q_j ^ c` turns the key of j into the key of i, as each key does for a hash that is linear in the identity. Keys under shares of s combine with the weights that give s to the key under s. Modulo 11 with the hash i + 2 and s = 3 the key 18 of identity 4 decrypts 5 from 7 and 131, the key 21 of identity 5 gives 6, any key decrypts a ciphertext with r = 0, and the keys 48 and 78 under the shares 8 and 13 combine to 18 |
| [aggregation.lyr](aggregation.lyr) | residues.lyr | Secure aggregation for federated learning (Bonawitz, Ivanov, Kreuter, Marcedone, McMahan, Patel, Ramage, Segal and Seth): the users i and j agree on a mask s i j, which i adds and j takes away, so the masks cancel and the masked inputs add up to the sum of the inputs modulo n + 1. If a user drops out, the sum of the others is off by the masks it shares with them, and with these masks the server gets their sum. A server that only claims a dropout and then gets the masked input of that user reads the input, so each user also adds a self mask, which hides the input as a one-time pad. The masked inputs depend on the inputs only by their sum: those for x are those for each z with the same sum, under masks moved by fixed numbers. Modulo 11 the inputs 3, 4 and 5 give 12. Without the third the others give 3 in place of 7, and with its masks 7. The inputs 1, 4 and 7 give the same messages |
| [schnorr.lyr](schnorr.lyr) | orders.lyr, residues.lyr | Who answers two challenges to one first message knows the secret exponent, and the messages of a proof tell nothing about it (zero knowledge proof of Schnorr). Who opens a commitment to two messages knows such an exponent too, and the commitment fits each message equally well (Pedersen) |
| [chaum_pedersen.lyr](chaum_pedersen.lyr) | schnorr.lyr | Who answers two challenges to the first messages `g ^ r` and `h ^ r` knows one exponent x with `y = g ^ x` and `v = h ^ x`, and the messages tell nothing about it (Chaum and Pedersen). Without such an exponent a prover answers at most one challenge after each first messages. With `h = g ^ a` the proof shows `v = y ^ a`, a tuple of Diffie and Hellman. So the owner of an ElGamal key shows that the share d is the mask `y ^ k` of a ciphertext, which then decrypts it, and a wrong share answers one challenge only. Modulo 8 with g = 3 the wrong share 1 answers the challenge 1 and no other one modulo 2 |
| [or_proofs.lyr](or_proofs.lyr) | schnorr.lyr | Who knows the logarithm of y or the one of w answers each challenge c: they split it as `d + e = c`, answer their part and simulate the other one (Cramer, Damgard and Schoenmakers). Two answers to different challenges after the same first messages split them differently for one key, which gives its logarithm. Each accepted transcript comes from one choice of the random numbers of either prover, and its first messages are the simulated ones, so the verifier cannot tell which key the prover has. Modulo 8 with g = 3 who has the logarithm of w = 1 answers two challenges with the same part for y = 3, whose logarithm the answers then do not give |
| [ring.lyr](ring.lyr) | schnorr.lyr | The members of a ring have the keys `y i`. Each member turns the challenge c before them and their answer `s i` into the first message `g ^ s i / y i ^ c`, whose hash is the challenge after them, and the verifier accepts c and s if the challenge after the last member is c again (ring signatures of Abe, Ohkubo and Suzuki). Member j draws r, takes the hash of `g ^ r` around the ring to c and on to j with the answers of the others, and answers the challenge before them with the secret, so the signature passes. For each signature that passes, each member with the secret of their key has exactly one r below n + 1 that gives it, so the signature does not tell who signed. Each member gives a transcript that schnorr.lyr accepts, and two signatures that give a member one first message but two challenges give the secret of that member. With a hash that does not depend on the first message anybody signs with the challenge 0 |
| [feldman.lyr](feldman.lyr) | schnorr.lyr, shamir.lyr | The dealer of Shamir's scheme publishes `g ^ a i` modulo p for each coefficient, and the holder of the point x checks the share y against the product of the powers `x ^ j` of the commitments `c j`, which must be `g ^ y`. An honest share passes, and if g is not 1, a share that passes is the value of the committed polynomial. So k holders whose shares pass restore the committed secret, and two such groups restore the same one (verifiable secret sharing of Feldman). With g = 1 a wrong share passes. Modulo 7 with g = 2 the secret 2 with the coefficients 2 and 1 modulo 3 gives the holders at 1 and 2 the shares 0 and 1, which pass and restore it, and the share 1 at 1 does not pass |
| [pedersen_vss.lyr](pedersen_vss.lyr) | feldman.lyr | The dealer of feldman.lyr also deals a second polynomial b and publishes the commitments `g ^ a j * h ^ b j` of Pedersen modulo p, and the holder of the point x checks the pair y, t against the product of the powers `x ^ j` of the commitments, which must be `g ^ y * h ^ t`. An honest pair passes, and a pair that passes with another y opens a commitment to two messages, which shows a power of h that is g. So a polynomial fits the pairs of k holders at different points that pass, and each one that fits them is the committed polynomial, or g is a power of h (verifiable secret sharing of Pedersen). Where g is a power of h, each commitment fits each other message with exactly one random number, so the commitments tell nothing about the secret. Modulo 7 with g = 2, h = 4 and q = 3 the secret 2 with the coefficients 2 and 1, blinded with 1 and 2, gives the holders at 1 and 2 the pairs 0, 0 and 1, 2, which pass and restore it. As `4 ^ 2` leaves 2, the pair 1, 1 at 1 passes too, and with the pair at 2 it fits the line 1, which is not the committed polynomial |
| [beaver.lyr](beaver.lyr) | residues.lyr, shares.lyr | A secret s modulo n + 1 is shared among k parties as k numbers whose sum is s. Sums and multiples of shared secrets are shared by the sums and multiples of the shares. For a triple a, b and `c = a * b` that was shared beforehand the parties open `d = x - a` and `e = y - b`, and their shares of `c + d * b + e * a`, with `d * e` added by one party, share `x * y` (the multiplication triples of Beaver, the core of SPDZ and other protocols of secure computation). Any k - 1 shares fit each secret with exactly one last share, and d fits each x with exactly one mask a, so neither tells anything. A triple used twice gives x away to one who knows the other secret. With a shared key r each secret has shares of its tag `r * x`, those of the product come from the triple in the same way, and modulo a prime a changed opening passes the check of its tag under at most one key. Without `d * e` the shares of three parties modulo 11 share 0 in place of 3 |
| [pohlig_hellman.lyr](pohlig_hellman.lyr) | schnorr.lyr, chinese.lyr | Let the power `q * r` of g be 1 modulo p for two different primes q and r, where `g ^ r` and `g ^ q` are not 1. The power q of `g ^ r` is 1, so each logarithm of `y ^ r` to the base `g ^ r` is a logarithm x of y modulo q, and each one of `y ^ q` to the base `g ^ q` is x modulo r. Each z with these two remainders is a logarithm of y, and the Chinese remainder theorem gives one below `q * r` (the reduction of Pohlig and Hellman). So a logarithm to the base g costs a search among q numbers and one among r numbers, not one among `q * r`. Modulo 7 with g = 3, whose power 6 is 1, the logarithm 1 of `5 ^ 3` to the base `3 ^ 3` and the logarithm 2 of `5 ^ 2` to the base `3 ^ 2` give 5, and `3 ^ 5` leaves 5. Neither 1 nor 2 is a logarithm of 5 |
| [baby_giant.lyr](baby_giant.lyr) | schnorr.lyr | Let the power n + 1 of g be 1 modulo p. The search of Shanks computes the baby steps `y * g ^ j` and the giant steps `g ^ (i * m)` for i and j from 1 to m. A match `g ^ (i * m) = y * g ^ j` gives the logarithm `i * m + n * j` of y, since `g ^ (n * j)` undoes `g ^ j` without an inverse. A logarithm x below `m * m` is `i * m - j` for `i = x / m + 1` and `j = m - x % m`, and each logarithm of y has one below n + 1. So if n + 1 is at most `m * m`, the search finds a match for each y with a logarithm (baby-step giant-step), and it computes 2 * m powers, not n + 1. Modulo 7 with g = 3 and m = 3 the baby steps of y = 5 are 1, 3 and 2, the giant steps are 6, 1 and 6, and the match i = 2, j = 1 gives the logarithm 11. `i * m + j` = 7 is none |
| [p_minus_one.lyr](p_minus_one.lyr) | fermat.lyr, lame.lyr, feldman.lyr | Let k + 1 be a prime of n that does not divide a, and let k divide m. By Fermat `a ^ m` is 1 modulo k + 1, so k + 1 divides `a ^ m - 1` and `gcd (a ^ m - 1) n` (the p - 1 method of Pollard). If another factor q of n does not divide `a ^ m - 1`, the gcd is a proper factor of n, from 2 to below n. With `n = 33`, a = 2 and m = 4 the prime 3 divides `2 ^ 4 - 1 = 15` and 11 does not, so the gcd is a proper factor that 3 divides. With `n = 15` each prime of n is found, and the gcd is 15 itself |
| [fiat_shamir.lyr](fiat_shamir.lyr) | powers.lyr, schnorr.lyr | The prover knows a square root s of v modulo n, sends `x = r * r`, and answers the challenge bit e by `y = r * s ^ e`, which passes if `y * y = x * v ^ e` (the identification of Fiat and Shamir). The prover with s passes each challenge. Answers y and z to both challenges for one x give the square root `z * w` of v, for an inverse w of y. A prover who guesses e passes it without a root by the commitment `y * y * u ^ e`, for an inverse u of v, and for the answer `r * s ^ e` that commitment is `r * r`, so the answers show nothing. Modulo 77 with the secret 9 and v = 4 the answers 5 and 45 to the commitment 25 give `45 * 31`, which is 9 again, and the answer 45 alone gives no root |
| [guillou_quisquater.lyr](guillou_quisquater.lyr) | schnorr.lyr, bezout.lyr, feldman.lyr | The prover knows a root s of v of the prime degree e modulo n, sends `x = r ^ e`, and answers the challenge c below e by `y = r * s ^ c`, which passes if `y ^ e = x * v ^ c` (the identification of Guillou and Quisquater). The prover with s passes each challenge. Answers y and z to the challenges c and `c + d` for one x give `(z * w) ^ e = v ^ d`, for an inverse w of y. Since e is a prime above d, Bezout gives `d * a = e * b + 1`, and `(z * w) ^ a * k` is a root of v of the degree e, for an inverse k of `v ^ b`. A prover who guesses c passes it without a root, and for the answer `r * s ^ c` the simulated commitment is `r ^ e`. Modulo 55 with e = 3, the secret 2 and v = 8 the answers 3 and 12 to the challenges 0 and 2 give the root `(12 * 37) ^ 2 * 7`, which is 2 again |
| [isomorphism.lyr](isomorphism.lyr) | sets.lyr | The prover knows a relabelling p of the graph g onto h, with `h a b = g (p a) (p b)` for a permutation p of the vertices. It sends h relabelled by a random permutation s and answers the question about g by p after s and the one about h by s (the zero-knowledge proof of graph isomorphism of Goldreich, Micali and Wigderson). The prover with p passes both questions. Answers for both graphs and one commitment give a relabelling of g onto h, the one for g after the inverse of the one for h (`SimpleGraph.Iso.trans` with `SimpleGraph.Iso.symm`), so a prover without one passes at most one question. A simulator that knows the question relabels that graph by a permutation r, and r = p after s matches its commitments and answers with those of the prover one for one. On three vertices the swap of 0 and 1 relabels the line 0 - 1 - 2 onto the line 1 - 0 - 2, and no relabelling takes the triangle onto the line |
| [elgamal.lyr](elgamal.lyr) | orders.lyr, residues.lyr | A message m with the random number k becomes `(g ^ k, m * h ^ k)` for the public key `h = g ^ x`, where `h ^ k` is the key that Diffie and Hellman share for h and `g ^ k`. The owner of x decrypts it if the power `n + 1` of g is 1 modulo p (ElGamal). The product of two ciphertexts encrypts the product of their messages, so anybody can double a message or give it another random number, and one random number for a known message and another one gives the other one away |
| [threshold.lyr](threshold.lyr) | feldman.lyr, chaum_pedersen.lyr, elgamal.lyr | The weights of Lagrange for k different points modulo a prime n + 1 turn the values of each polynomial with k coefficients at these points into its value at 0 (`Lagrange.eq_interpolate` at 0). So if the dealer of shamir.lyr shares the key `h = g ^ a 0` of ElGamal, any k holders decrypt a ciphertext `(g ^ r, m * h ^ r)`: each sends `(g ^ r) ^ y` for its share y, and the powers of these shares to the weights multiply to `h ^ r` (threshold decryption of Desmedt and Frankel). Shares of the decryption with two answers as in chaum_pedersen.lyr for the keys that the commitments of feldman.lyr give decrypt as well, and dealers who add their polynomials share the product of their keys (Pedersen). Modulo 23 with g = 2 the key 8, shared by `3 + 5 * x` modulo 11, decrypts 9 from the holders at 1 and 2 with the weights 2 and 10 and from those at 1 and 3 with 7 and 5, and the wrong share 4 at 2 gives the mask 13 in place of 2 |
| [dsa.lyr](dsa.lyr) | orders.lyr, residues.lyr | A signature of the Digital Signature Algorithm with the nonce k is `r = (g ^ k mod p) mod q` and `s = (h + x * r) / k mod q` for the hash h and the secret key x, and the verifier accepts it, since `g ^ (h / s) * y ^ (r / s)` is `g ^ k` when the power q of g is 1. Two signatures with the same nonce of messages whose hashes differ modulo q give the nonce as `(h - e) / (s - t)` and then the key as `(s * k - h) / r`, so anybody can then sign each message, as the signing key of the PlayStation 3 was found. A signature of one message does not verify another one |
| [paillier.lyr](paillier.lyr) | powers.lyr | A message m below n with the random number r becomes `(1 + n) ^ m * r ^ n` modulo `n * n` (Paillier). `(1 + k * n) ^ m` is `1 + m * k * n` modulo `n * n`, so for a number l with `r ^ l = 1` modulo n, such as the totient of n, the power l of the ciphertext is `1 + m * l * n` there. Its difference from 1 divided by n, times the inverse of l modulo n, gives m back. The product of two ciphertexts encrypts the sum of their messages and the power k of one k times its message, so anybody can add encrypted votes or give a ciphertext another random number. The product does not encrypt the product of the messages |
| [merkle.lyr](merkle.lyr) | cases.lyr | One hash stands for a whole tree (Merkle). A short proof for an entry that is not there, or a second tree with the same hash, gives two inputs with one hash. An accepted proof also gives the hash of the tree after a change of its entry. The last hash of a history or a long message is as safe (Merkle and Damgård) |
| [winternitz.lyr](winternitz.lyr) | powers.lyr | Each digit of a message has a chain of hashes, and a signature shows the value after as many steps as the digit (Winternitz). With a checksum of the digits in digits of its own, a valid signature of another message gives two inputs with one hash, or a value that leads to a shown one. Without enough digits for the checksum, whoever hashes a signature once more signs higher digits. With hashes of 256 bits and digits below 16, as in XMSS and SPHINCS+, the checksum needs 3 digits |
| [feistel.lyr](feistel.lyr) | sets.lyr, sequence.lyr | Each round of a Feistel network moves the right half of a block to the left and mixes a function of it into the left half. Whatever the functions are, the rounds in the opposite order undo the network, as in DES and Blowfish, and with xor it is a permutation whose rounds the same circuit undoes. Two rounds are no block cipher, since the left halves of the ciphertexts of (l, r) and (k, r) differ as l and k do, but three rounds do not keep this |
| [modes.lyr](modes.lyr) | feistel.lyr | ECB, CBC and CTR, the modes of a block cipher, decrypt, and CTR needs no inverse of the cipher. ECB shows two equal blocks of a message and CBC need not. Bits flipped in a CBC block or its initial vector are flipped in the next block of the message, and two messages in CTR with one counter give their xor away |
| [garbled.lyr](garbled.lyr) | feistel.lyr | In the garbled circuits of Yao two parties compute a function of their inputs. The rows of a gate lock the label of its output with the labels of its inputs, and the colours of the labels of the evaluator pick the one row it opens (point and permute), which gives the label of the value, whatever the cipher is. With free XOR the label of 1 is that of 0 xor one offset, so xor and not gates need no rows, and half gates lock an and gate with two. The evaluator of a garbled circuit ends with the label of its value. The colour of this label and the colour of the label of 0 of the output give the value, and the circuit has two rows for each and gate. The millionaires of Yao compare two numbers of two bits |
| [propositions.lyr](propositions.lyr) | path.lyr | A proposition is a set, and two that follow from each other are equal |
| [categories.lyr](categories.lyr) | propositions.lyr | What a category and a set are, and that functions to a set form one. The next files share this |
| [yoneda.lyr](yoneda.lyr) | categories.lyr | The transformations of the arrows into x to a presheaf f are the elements of `f x` (Yoneda). So the arrows into an object determine it, and a value is the same as a program in continuation-passing style |
| [adjoints.lyr](adjoints.lyr) | categories.lyr | What functors, left adjoints and monads are. A functor with a left adjoint gives a monad. The monad and list proofs share this |
| [monads.lyr](monads.lyr) | adjoints.lyr | Each monad comes from a functor with a left adjoint, the one from its programs (Kleisli). So currying gives the monad of programs with a state, whose laws need no proof of their own |
| [free_objects.lyr](free_objects.lyr) | adjoints.lyr | Two left adjoints of one functor give isomorphic free objects, and the isomorphism takes one unit to the other. So a free construction is unique: two types of lists with the laws of the free monoid are isomorphic |
| [adjunctions.lyr](adjunctions.lyr) | adjoints.lyr | Functors compose, and so do their left adjoints: a free object of the composite is a free object built on another one. So two adjunctions after each other give a monad |
| [limits.lyr](limits.lyr) | monads.lyr | A functor with a left adjoint takes terminal objects, products of two objects and equalizers to such ones (right adjoints preserve limits), and two products of the same objects are isomorphic. With the currying of monads.lyr, the functions from a set keep products: a function to pairs is a pair of functions, and the proof computes that pair |
| [lawvere.lyr](lawvere.lyr) | limits.lyr | If an arrow e from the product of a with itself to y covers each arrow from a to y at some point of a, each arrow from y to y has a fixed point (the fixed point theorem of Lawvere), in each category with that product. So no function from a set is onto its functions to bool (Cantor, `Function.cantor_surjective`), and no function of two numbers lists all functions on the numbers. The same diagonal shows that no program decides whether programs halt (Turing), and that a language whose programs all halt does not interpret itself if it has a program that gives one more than the interpreter on the pair x x. If the programs may run forever, that program runs forever on its own code |
| [sequence.lyr](sequence.lyr) | none | The list shared by lists and trees at every universe level |
| [list_sets.lyr](list_sets.lyr) | categories.lyr, sequence.lyr | Lists of a set are a set. The next files share this |
| [lists.lyr](lists.lyr) | adjoints.lyr, list_sets.lyr | Lists are the free monoid, so a sum or another such function gives the same result for each way to cut the list into parts (map-reduce). Each function that a loop from the right and a loop from the left can compute works on parts too (third homomorphism theorem) |
| [eilenberg_moore.lyr](eilenberg_moore.lyr) | lists.lyr | The algebras of the monad of lists are the monoids (Eilenberg and Moore). So a reduction of lists that may reduce the parts first, as a parallel reduce does, is the fold of its operation on two elements, and a function commutes with two reductions exactly when it keeps their operations and units |
| [cayley.lyr](cayley.lyr) | lists.lyr | Each element a of a monoid acts on it by the map from x to `a * x`. The maps of a monoid to itself form a monoid under composition, and the action keeps the unit and products and tells different elements apart, so each monoid is a monoid of functions (Cayley). The actions are exactly the maps that commute with multiplication from the right. For lists the action of xs puts xs in front, and composing two of these appends in one step whatever the length (difference lists of Hughes). Each function on lists that commutes with appending on the right is the difference list of its value at the empty list, and reverse with an accumulator, which takes linear time, is the quadratic reverse run on difference lists. Reverse itself commutes with no such appending: it gives 1, 0 for 0, 1 |
| [algebras.lyr](algebras.lyr) | adjoints.lyr | The map of an initial algebra of a functor is an isomorphism (Lambek), and an arrow that keeps the maps of two algebras takes the fold of the initial one to the other fold (fusion). So an inductive type is the same as one step of it |
| [folds.lyr](folds.lyr) | algebras.lyr, list_sets.lyr | Lists are the initial algebra of one step, which is the end or an element and the rest. So foldr is the only function with its two equations (Hutton), a function that turns each step of one foldr into a step of another passes through it, and a map and then a fold are one loop (deforestation) |
| [streams.lyr](streams.lyr) | path.lyr | Streams are the final coalgebra of a value and what follows: a state machine that gives a value and its next state unfolds into exactly one stream that keeps both, and two streams that a bisimulation relates are equal (`Stream'.corec`, `Stream'.eq_of_bisim`). So equations of lazy streams hold if the two sides step alike, as `map f (iterate f x) = iterate f (f x)`. The Fibonacci numbers come from a machine that keeps two of them, and no bisimulation relates the numbers from 0 to those from 1 |
| [lawful_monads.lyr](lawful_monads.lyr) | path.lyr, sequence.lyr | The three laws of pure and bind give the laws of map, seq and Kleisli composition (`LawfulMonad.mk'`, `KleisliCat`), and join flattens two layers with the laws of a monoid. Identity, state, failure, counted steps, continuations and lists are lawful monads, and reads and writes of a state have the laws of Gibbons and Hinze. A traversal with one step for each element takes as many steps as the list has elements |
| [lenses.lyr](lenses.lyr) | path.lyr, lawful_monads.lyr | A lens with the three laws of Foster, Greenwald, Moore, Pierce and Schmitt is the same as a coalgebra of the store comonad (O'Connor), and the two translations undo each other by computation. Lenses compose to a category, the composite of two very well-behaved lenses is one, and zoom into the state monad keeps pure and bind. A lens that counts the writes that change the view satisfies two of the laws but not the third, so it is no coalgebra |
| [transformers.lyr](transformers.lyr) | path.lyr, lawful_monads.lyr | StateT, OptionT and ReaderT over a lawful monad are lawful monads (`StateT.instLawfulMonad`, `OptionT.instLawfulMonad`, `ReaderT.instLawfulMonad`), and their lifts keep pure and bind (`LawfulMonadLift`). Over the identity StateT is the state monad, and its reads and writes have the laws of Gibbons and Hinze over each lawful monad. A failure skips what follows. StateT over Option forgets the writes before a failure, while OptionT over the state keeps them |
| [handlers.lyr](handlers.lyr) | path.lyr, lawful_monads.lyr | The free monad of a signature of operations is a lawful monad, and a handler of the operations in a lawful monad runs its programs with the only monad morphism that sends each operation to its handler (`FreeM.liftM`, `FreeM.Interprets.eq` of Cslib; Plotkin and Pretnar). So handlers and monad morphisms correspond, a morphism after a handler is a handler, and handlers compose. The handler of a state gives a read after a write the value written, but the free monad keeps the two programs apart, since a handler that forgets each write does not |
| [distributive.lyr](distributive.lyr) | path.lyr, lawful_monads.lyr | A distributive law of one lawful monad over another, a natural swap that keeps the pure and the join of each (Beck), makes their composite a lawful monad, whose bind swaps the layers and joins each (Jones and Duponcheel). Failure distributes over each lawful monad, so OptionT is such a composite (`OptionT.instLawfulMonad`), and in lists of optional results a failure stays one result. A swap that sends a failure to no results at all breaks the law for the pure of lists |
| [applicatives.lyr](applicatives.lyr) | path.lyr, lawful_monads.lyr | Applicative functors with the laws of Lean (`LawfulApplicative`) compose: the outer effects run first and the inner ones combine with seq of the inner functor (`Functor.Comp`, `Comp.instLawfulApplicative`). Each lawful monad gives one, so optional lists of results are applicative, and a monoid gives one that only collects (`Functor.Const`). Collecting commutes in a commutative monoid, but functions under composition are collected in the order of the effects |
| [traversals.lyr](traversals.lyr) | path.lyr, lawful_monads.lyr, applicatives.lyr | A traversal of a list with the composite of two applicative functors is a traversal with the inner one inside a traversal with the outer one (`Traversable.comp_traverse`), so two passes fuse into one. A traversal that collects 1 for each element in the sum of numbers counts the list (`Traversable.foldMap`) |
| [excluded_middle.lyr](excluded_middle.lyr) | propositions.lyr | Proof by contradiction, with excluded middle as an input |
| [bernstein.lyr](bernstein.lyr) | excluded_middle.lyr | With that input, two sets with a one-to-one function to each other have one that also reaches each element (Schröder and Bernstein) |
| [small.lyr](small.lyr) | excluded_middle.lyr | With that input, each proposition of `type 1` has an equivalent one in `type 0` |
| [quotient.lyr](quotient.lyr) | propositions.lyr | A quotient that is a set, and maps out of it that compute |
| [trees.lyr](trees.lyr) | sequence.lyr | Two maps of a tree after each other are the map of both functions, where a node has a list of trees |

The proofs import their dependencies as [modules](../../../lyren/compiler/dependent/modules.md).
The table shows the main dependencies. Each file lists the names it uses.
Check any one directly from the repository root. For example, checking lists
also checks propositions, categories, adjunctions, the shared list and its sets.
The tree proof imports the same list for its nested induction and proves
composition at three independent levels. In `lifted`, leaves start as
natural numbers, then carry propositions and finally equations of types.

```sh
lyr check --dependent tests/dependent/theorems/lists.lyr
lyr check --dependent tests/dependent/theorems/trees.lyr
lyr check --dependent tests/dependent/theorems/quotient.lyr
lyr check --dependent tests/dependent/theorems/menger.lyr
lyr check --dependent tests/dependent/theorems/certificates.lyr
```

The proofs about numbers share [numbers.lyr](../../../lyren/std/proof/numbers.lyr)
and [cases.lyr](cases.lyr). Both [Menger](menger.lyr) and [Dilworth](dilworth.lyr)
use the same matching through [followers.lyr](followers.lyr).

The [native test](../../compiler/evidence/theorems.lyr) closes imported modules
with the same headers as the driver. It appends a false claim from
[reject](reject/) to the last file, where the claim can use its private names.
The checker must reject the claim on its last line. A unit holds only the modules
that its row closes, the standard ones included. So a proof that imports another one
fails there with `E32` at the import, although `lyr check` accepts it. After a row
fails, the log shows the first line of the reply of the checker below its name.

## What differs from Lean

- **Propositions.** There is no `Prop`. A proposition is a type with `is_prop`, and two
  proofs of it are equal by a path, not by conversion.
- **Irrational roots.** irrational.lyr has no real or rational numbers. It says of all `m`
  and `n` with `1 ≤ n` that `m * m` is not `p * (n * n)` for a prime `p`.
- **Remainders.** fermat.lyr has no integers modulo `p`. It says that `a ^ p` is
  `a + p * q` for some `q`, and that `a ^ (p - 1)` is `1 + p * q` for another one.
- **Euclid's algorithm.** lame.lyr has the algorithm as `run a b n g`, a run of n steps
  from a and b that stops at g. The remainder of numbers.lyr is opaque, so no conversion
  runs the algorithm, and the steps need a name to be counted. `halts` and `same_run`
  show that each a and b have exactly one run, and `gcd` is where it stops.
- **Signs.** bezout.lyr has no negative numbers. It writes `gcd a b = a * x - b * y` as
  `a * x = b * y + gcd a b`, which needs a positive a, and the steps of the algorithm
  alternate between this form and `b * x = a * y + gcd a b`.
- **Common moduli.** common_modulus.lyr defines `crypt` again as the remainder of a
  power, since the keys of rsa.lyr need chinese.lyr and fermat.lyr and the attack uses
  no key. Without negative numbers the message is `c ^ x * w ^ y` modulo n for an
  inverse w of the second ciphertext d, where Lean would write `c ^ x * d ^ (-y)`.
- **Words.** periods.lyr has a word as a function from the places to its letters and
  a number of letters, where Mathlib has lists. `period w n p` is the form of
  `List.hasPeriod_iff_getElem?`, and the word `join x a y` of x and y decides at each
  place with `compare`, so only `join_left` and `join_right` read its letters.
  The search of borders.lyr takes the test d of two letters as an argument, and its
  proofs hold for each d. `decide` is a test by recursion on both numbers, so the table
  of aabaa computes to its numbers with it and `refl` proves
  `failure decide aabaa 5 = 2`. With `same_or_not` of cases.lyr, which is opaque, the
  table stays a term that grows with each length. With `decide` in the proofs, their
  types unfold it, and the export of the file with its imports runs out of fuel. The
  proofs go through `built`, a table from any step g, so no conversion unfolds the table
  at a variable length.
- **Binary digits.** exponentiation.lyr has the digits of e as a function from the
  places to `off` and `on`, the highest at place 0, where `Nat.digits 2` is a list with
  the lowest first. `value k d` is `Nat.ofDigits 2` of the reversed list. Each state
  counts its products, so a cost is a number that the algorithm computes and not a
  time. The remainder of numbers.lyr is opaque, so `refl` proves the costs of the
  example, and `only_remainder` with `243 = 7 * 34 + 5` its results.
- **Certificates.** lucas.lyr and roots.lyr take a number d with `q * d = n` in place of
  `n / q`. The first shows that a certificate is right, and the second that each prime has
  one. [certificates.lyr](certificates.lyr) pairs the two proofs over the same
  witness type. The steps for 65537 stand in a sum, so no conversion computes
  `3 ^ 32768`.
- **Squares.** squares.lyr has no integers modulo p either. `square p a` says that a has the
  remainder of some `x * x`, as `IsSquare` in `ZMod p`. A prime is `n + 1` with `2 * m = n`, so m
  stands for `p / 2` and n for -1. The power `k + 1` that is a root modulo `4 * k + 3` was not
  found in Mathlib. The proof takes the primitive root of roots.lyr and `power_of` of
  lucas.lyr, by which each number from 1 to n is a power of it.
  gauss.lyr takes `p = 2 * m + 1` and replaces each remainder above m by p minus it.
  The inverse of a does the same and takes these numbers back, so `product_paired` of
  products.lyr rearranges the product, and no count of collisions is needed. `flips m a`
  counts the numbers from 1 to m whose `a * x` leaves more than m, as the filter of
  `Ico 1 (p / 2).succ` in `ZMod.gauss_lemma`. two_square.lyr counts these numbers for
  `a = 2`: with `m = 2 * k` or `2 * k + 1`, `2 * x` is above m exactly when x is above k,
  and `count_high` counts the numbers from `k + 1` to m. The four cases of m modulo 4
  give `two_one`, `two_three`, `two_five` and `two_seven`, and `two_square` states the
  rule with the remainder of p by 8, as Mathlib does with `p % 8`. eisenstein.lyr sums
  with `total`, which adds where `product` multiplies. `total_paired` rearranges a sum
  with `product_paired`: the product of the powers of 2 is the power of the sum, and a
  power of 2 has one exponent. A remainder r of `a * x` above m has `r + 2 * y = y + p`
  for its fold y. Summed over x, p times the count and the sum of the quotients makes
  an even number, so the two have the same parity. An export checks gauss.lyr, its
  imports and eisenstein.lyr in one arena, which holds every proof. `summed` therefore
  adds with `total_weighed` and names the sums by variables in `rewritten`:
  `same_number` on the sums themselves took four times the room and ended at E39.
  reciprocity.lyr has no Legendre symbol either. `reciprocity_one` takes
  `p = 4 * j + 1` and states both directions, and `reciprocity_three` takes
  `4 * j + 3` and `4 * k + 3` and states that exactly one of the two is a square.
  `line` counts the y from 1 to n with `p * y` below c, and `lattice` sums the rows
  and the columns with `total_swap`, as `Finset.sum_comm` does.
- **Strong tests.** miller_rabin.lyr says nothing about how many numbers are witnesses.
  Rabin showed that at least three quarters of the numbers below an odd composite number
  are, so that a few random tests find one with high probability. No counterpart in
  Mathlib was found. A Lean project of Hanwen Zhu proves the bound. The powers of 2
  modulo 561 stand in a type of their own, as in lucas.lyr, so that no conversion
  computes `2 ^ 560`.
- **Carmichael numbers.** korselt.lyr takes each base, as Korselt did. `Nat.IsCarmichael`
  of Mathlib takes the bases without a common factor with n, and a composite n above 2.
  `Nat.isCarmichael_iff_korselt` is the criterion there. With each base, a primitive
  root modulo p suffices for the other way, and none modulo `p * p` is needed. `fooled`
  gives the test of Fermat for the bases without a common factor. Mathlib states
  `Nat.isCarmichael_561` as one fact. The file cannot, since a type with `pow a 561` for
  a variable a goes past the depth of the checker
  ([#10589](https://github.com/lyren-lang/lyren/issues/10589)). So it has
  `carmichael_of` and the two parts for each example. The primes up to 19 come from
  trial division up to their square roots.
  carmichael.lyr takes the least prime of n, of `n / p` and of `n / (p * q)` with
  `least` of primes.lyr. Its result is `(p : nat, least_divisor n p)`, so the searches
  name their input p as well: labels are part of a type, and `(q : nat, ...)` would
  not take it.
- **Bits by residues.** goldwasser_micali.lyr reads a bit modulo the prime p, as
  the owner of the key does with one factor of the public modulus `p * q`. It proves no
  secrecy: that rests on the assumption that squares modulo `p * q` cannot be told
  apart without its factors. `legendreSym.mul` is the multiplication of the readings 1
  and -1, and the cipher has no counterpart in Mathlib. The bits have a type of their
  own, so the file does not need sets.lyr.
- **Blum integers.** blum.lyr writes the primes as `4 * a + 3` and `4 * b + 3`, so -1
  is `4 * a + 2` and the power `a + 1` stands for `(p + 1) / 4`. A square modulo
  `p * q` is `square (p * q) z` of squares.lyr. It is one exactly if it is one modulo
  p and modulo q, which the Chinese remainder theorem shows. The file proves that 3, 5
  and 7 are primes by trial division. No counterpart in Mathlib was found.
- **Mental poker.** poker.lyr takes the cipher `crypt` of rsa.lyr modulo a prime and
  a key as `exceeds (minus p 1) (e * d) 1`. `undone` gives the remainder of any number
  back and `decrypts` a card below p. The leak needs no discrete logarithm: a square
  stays a square under each power, and d brings a ciphertext back, so `kept` and
  `revealed` hold for each key. `leak` adds Euler's criterion, with the power h of the
  ciphertext in place of that of the card. `eleven` computes the ciphertexts of the
  squares modulo 11. The file assumes nothing about how hard the cipher is to break.
  No counterpart in Mathlib was found.
- **Polynomials.** roots.lyr has no type for them. It takes the degree k and a
  function for the coefficients below the leading one, which is 1, and a law without
  differences for the quotient by `x - r`. Its theorem about roots is for a prime above k
  and says that one of the numbers from 1 to `k + 1` is no root.
  In [polynomials.lyr](polynomials.lyr), `padded k c` multiplies each coefficient
  by one at the first k positions and zero elsewhere. `padding_laws` checks the
  empty prefix, the first coefficient and the shift to the remaining ones.
  `value_padded` proves that reading one more coefficient preserves the value.
- **Secrets.** shamir.lyr has no probabilities. It says that exactly one polynomial fits
  the shares for each secret. If the dealer draws the other coefficients at random, then
  all secrets are equally likely for who has only these shares. Two polynomials are the
  same if their coefficients are the same modulo the prime.
- **Codes.** reed_solomon.lyr says that a word determines its message, but not how to
  find it fast. The numbers are those modulo a prime, where QR codes and storage use a
  field with 256 elements. A value that is known to be lost counts as a whole error,
  although it costs only half as much as a wrong one.
- **Authentication.** universal.lyr counts keys and leaves the chances to the reader:
  with p equally likely keys, a count over p is the chance. Each key leaves one pad for
  the tag that the forger has seen, so that tag tells nothing about the key. A pad used
  for two messages gives the difference of their hashes away, which the file does not
  model. Poly1305 computes modulo `2 ^ 130 - 5` and adds the pad modulo `2 ^ 128`, and
  GHASH works in a field with `2 ^ 128` elements. Neither is a prime field of this kind.
- **Polynomial commitments.** kzg.lyr works with the exponents and has no group and no
  pairing: `accepts` is the equation of exponents that the pairings check. The
  committer, the verifier and the reduction of `binding` need only sums and multiples
  of published elements by known numbers, which a group allows, but a statement about
  exponents does not show that they use no more. That the powers of t hide it, that t
  is forgotten after the setup and that nobody finds `g ^ (1 / (t - z))` are
  assumptions and no part of the statements. The file has no probabilities either:
  `separated` needs two different factors, where PLONK draws one at random, and the
  degree bound of the setup is not modelled. polynomials.lyr makes `division` public
  for it. No counterpart of the commitments in Mathlib was found.
- **Sums over cubes.** sumcheck.lyr has points as functions from the number of a
  variable to its value and the prover as a function of the round and the challenges
  before it, so a polynomial that the prover sends does not depend on its challenge.
  `sound` needs no polynomials: a wrong claim stays wrong until a round whose value at
  the challenge is right. `low` asks that g follow a polynomial with m coefficients in
  each variable, as a multilinear extension does with m = 2, and `cube_shaped` gives the
  same to the sums over the rest of the cube. `sumcheck` then counts with `collisions`
  of universal.lyr. The file has no probabilities: the count over n + 1 is the chance of
  one round, and a wrong claim passes all k rounds with a chance below k m / (n + 1).
  reed_solomon.lyr makes `value_agree` public for it. No counterpart in Mathlib was
  found.
- **Transforms.** ntt.lyr has the values as a function on all numbers and no integers
  modulo n + 1: the inverses of w and of m are numbers v and c with `w * v` and `m * c`
  near 1. `principal` asks for the sums of the powers of each `w ^ d`, as Mathlib's
  `IsPrimitiveRoot.geom_sum_eq_zero` gives them for a primitive root in a domain, and
  `principal_by` derives them from inverses of the `w ^ d - 1`. `butterfly` and `fft`
  compute one output k at a time and hold over the natural numbers. `periodic` is why
  the halves of a butterfly serve k and k + m, but the file counts no products. Mathlib
  has no number-theoretic transform. Kyber computes modulo 3329, where 17 has the order
  256, with polynomials modulo `x ^ 256 + 1` in place of the cyclic sums here, and its
  transform stops one level early, at pairs of coefficients.
- **Inner products.** inner_product.lyr works with the exponents of group elements, as
  kzg.lyr does: `commit` is the exponent of `g ^ a * h ^ b * u ^ <a, b>` for the
  logarithms g, h and u of the generators, and `accepts` is the check of the verifier
  as an equation between exponents. The group interpretation takes n + 1 prime. The
  proof only needs an inverse for each challenge. It establishes completeness and
  leaves knowledge soundness and zero knowledge outside its scope. The honest prover
  and the verifier share one recursion. The verifier reads g, h, P, L, R and the
  last two scalars.
  The challenges are a function of the round, and each inverse y is a number with
  `x * y` near 1. No counterpart in Mathlib was found.
- **Aggregate signatures.** bls.lyr works with the exponents, as kzg.lyr does, and has
  no group, no pairing and no hash to a curve: `verifies` is the equation of exponents
  that the pairings check, and a hash is a function whose values nobody is assumed to
  know. The attackers of `forged`, `possessed` and `one_hash` need only published
  elements and y, which a group allows, but a statement about exponents does not show
  that they use no more. That nobody finds the signature of another key is an
  assumption and no part of the statements, and neither are the random oracle and the
  probabilities of the proofs of security. The second hash of a proof of possession is
  another function p. Keys and messages are both numbers, so the rogue key is a
  message too. The coefficients of Boneh, Drijvers and Neven and the augmentation of
  each message by its key are not modelled. No counterpart in Mathlib was found.
- **Identities.** boneh_franklin.lyr has the exponents of bls.lyr and the variant of
  BasicIdent that multiplies the message by the mask in the target group. Boneh and
  Franklin add the mask to bits of a hash of it, which is not modelled, and neither is
  the transform of Fujisaki and Okamoto in FullIdent, which `malleable` shows is needed
  against chosen ciphertexts. That nobody decrypts without the key is the bilinear
  assumption of Diffie and Hellman in the random oracle and no part of the statements.
  `related` and `linear` show why the hash must hide how the points of two identities
  relate. The center knows each key, and `shared` splits the master key among servers
  without a dealer for the shares. [Boneh and Franklin
  (2001)](https://doi.org/10.1007/3-540-44647-8_13) describe the scheme and the
  signatures of Naor. No counterpart in Mathlib was found.
- **Secure aggregation.** aggregation.lyr takes the masks as numbers s i j for all
  pairs, s i i among them. The protocol derives s i j for i < j from a key exchange of
  i and j and has no others, which is s j i = 0. The statements have no probabilities:
  `simulated` gives for the masks of x masks of z with the same messages, and moving
  each mask by a fixed number is a bijection modulo n + 1, which keeps uniform masks
  uniform. The key exchange, the shares of Shamir with which the others give the masks
  of a user, the signatures against an active server and the rule that nobody gives
  both the self mask and the masks of one user are not modelled. So `exposed` and
  `padded` show why the self mask is needed, not that the protocol keeps it secret. No
  counterpart in Mathlib was found.
- **Proofs of knowledge.** schnorr.lyr has no probabilities and no running time either. That
  somebody knows an exponent means that `extract` gives it from two of their answers, by
  sums, products and a power. An honest proof and one made up without the secret have the
  same messages, each for exactly one random number. This holds for a verifier whose
  challenge does not depend on the first message. That exponents are hard to find is an
  assumption and no part of the statements. A verifier must also check that the power
  `n + 1` of y is 1.
- **Equal logarithms.** chaum_pedersen.lyr has no probabilities either. Two answers
  after the same first messages give the exponent, as in schnorr.lyr, and
  `one_challenge` counts the rest: without one exponent for both bases, at most one
  challenge modulo `n + 1` has an answer. RFC 9381 takes the challenge from a hash of
  the first messages (Fiat and Shamir), and that this hash acts as a random challenge
  is an assumption and no part of the statements. The verifier must check that the
  power `n + 1` of y, v and the share is 1. `in_group` gives it for `g ^ k`. schnorr.lyr
  makes public the laws that this file uses.
- **Either of two keys.** or_proofs.lyr has no probabilities either. `either_sound`
  gives one of the two logarithms, and `not_left` shows that it need not be the one of
  y. `either_hides` counts the transcripts: for each accepted split of a challenge both
  provers have one choice of their random numbers, and the first messages follow from
  the rest. The two provers thus give the same transcripts equally often if the
  challenge does not depend on the first messages. Fiat and Shamir's hash in its place
  is an assumption and no part of the statements. The verifier must check that the
  power `n + 1` of y and w is 1. `turned` of schnorr.lyr shows that the simulated
  part is accepted.
- **Rings of keys.** ring.lyr has no probabilities and no running time either. For a
  fixed hash, a signer who draws r and the answers of the others uniformly below
  `n + 1` gives each signature that passes exactly once, whoever they are
  (`ambiguous`). That the hash acts as a random function, the forking lemma that gets
  two signatures with one first message from a forger, and that logarithms are hard to
  find are assumptions and no part of the statements. `forked` is only the last step
  of that reduction, and `constant_forges` shows that the hash must depend on the
  first message. The hash takes the remainder modulo p of the first message, since the
  number that the verifier computes equals the `g ^ r` of the signer only modulo p.
  The message and the ring are fixed and stand in h. The verifier must check that the
  power `n + 1` of each key is 1. Linkable ring signatures, which Monero uses, add a
  key image and are not modelled. No counterpart in Mathlib was found.
- **Checked shares.** feldman.lyr has no probabilities either. The commitments give
  `g ^ a 0` away, so the secret is only as hidden as logarithms are hard to find, an
  assumption and no part of the statements. Pedersen's commitments of schnorr.lyr hide
  it, which this file does not model. `caught` needs that g is not 1 modulo p, and
  `order_needed` shows that a wrong share passes without it. `commits` asks that each
  commitment be a power of g, which the holders must check apart from their shares.
  Threshold signatures and the shared generation of keys build on these checks. No
  counterpart in Mathlib was found.
- **Hidden shares.** pedersen_vss.lyr has no probabilities either. Unlike those of
  feldman.lyr, its commitments tell nothing about the secret, even to one who finds
  logarithms (`hides`). That nobody knows a power of h that is g is an assumption and
  no part of the statements, and `not_bound` shows that a dealer who knows one opens
  the commitments to another polynomial. `caught_both` and `pedersen_vss` state only
  that g is a power of h (`power_of`), not the exponent that `extract` of schnorr.lyr
  gives. With the exponent, one polynomial of the statement holds the value of a
  polynomial at x and an inverse, two inductions whose starts have different types.
  The soundness recheck compares those starts after their motives differ, the fault
  of [#10302](https://github.com/lyren-lang/lyren/issues/10302), and refuses the unit.
  `opened_twice` takes the messages as plain numbers and gives the exponent within.
  `hides` needs that h is not 1 modulo p, and the rest does not. No counterpart in
  Mathlib was found.
- **Smooth orders.** pohlig_hellman.lyr counts no steps: that a search among q numbers
  takes q steps is no part of the statements. They ask that y have a logarithm x, as it
  does when g reaches y, and that `g ^ r` and `g ^ q` not be 1, which holds when the
  order of g is exactly `q * r`. The whole reduction splits an order with more prime
  factors in the same way and finds a logarithm for a power of one prime digit by
  digit. The statements have two different primes. The prime 3 of the example comes
  from feldman.lyr. No counterpart in Mathlib was found.
- **Square roots of orders.** baby_giant.lyr counts no steps either. Finding a match
  in the two lists of m powers needs a sorted table or a hash table, which the
  statements do not model. The search takes about the square root of the order in
  time and memory, so after pohlig_hellman.lyr a large prime factor of the order is
  what keeps logarithms hard. No counterpart in Mathlib was found.
- **Smooth factors.** p_minus_one.lyr counts no steps and no bound either. The method
  takes for m the product of the prime powers up to a bound, which the statements
  leave open: they ask only that k divide m. `minus` does not reduce, so the prime
  is k + 1 and `one_less` gives `k + 1 - 1 = k`. The gcd of lame.lyr comes from the
  opaque `halts` and does not reduce either, so the example shows that the gcd is a
  proper factor that 3 divides, not that it is 3. A prime p whose p - 1 has only small
  prime factors thus gives n away, as a small order gives logarithms away in
  pohlig_hellman.lyr. No counterpart in Mathlib was found.
- **Square roots.** fiat_shamir.lyr has no probabilities either. A cheater who finds
  no root answers at most one challenge for each commitment, so it passes a round
  with the chance 1/2 and k rounds with `2 ^ -k`. The statements show only that a
  guessed challenge passes and that two answers give a root. That square roots
  modulo n are hard to find is an assumption: rabin.lyr shows that they factor
  `p * q`. An answer y without an inverse modulo n shares a factor with n. The
  verifier must refuse the commitment 0, which `zero_passes` answers with 0 for each
  challenge. No counterpart in Mathlib was found.
- **Roots of degree e.** guillou_quisquater.lyr has no probabilities either. A cheater
  who finds no root answers at most one challenge for each commitment, so one round
  leaves it `1 / e`, and a large e needs one round where fiat_shamir.lyr needs many.
  That roots of degree e are hard to find modulo n is the assumption of RSA, whose
  decryption computes them. The extraction needs only `gcd d e = 1` for the
  difference d of the challenges, which `below_prime` derives from a prime e above d.
  No counterpart in Mathlib was found.
- **Graph isomorphism.** isomorphism.lyr has no probabilities either. If g and h are
  not isomorphic, a prover can answer at most one question for each commitment. When
  the verifier chooses uniformly and independently after each commitment, the chance
  of passing is at most 1/2 for one round and at most `2 ^ -k` for all k rounds.
  For isomorphic graphs, `matched` pairs the prover's permutation s with the
  simulator's p after s and takes r back to q after r. With uniform permutations
  the two give the same distribution of commitments and answers for each question.
  The proof establishes the pairing. A permutation is a function on the vertices below n
  with an inverse there, and relabelled graphs agree on the pairs of vertices below n,
  so no equality of functions is needed. That graph isomorphism is hard to decide is no
  part of the statements. Goldreich, Micali and Wigderson give each statement in NP a
  proof of this kind through 3-colourings and commitments. SimpleGraph.Iso of Mathlib is
  a relabelling.
- **Encryption.** elgamal.lyr has no probabilities either. That x is hard to find from
  `g ^ x`, and `g ^ (a * b)` from `g ^ a` and `g ^ b`, is an assumption and no part of
  the statements. Decryption takes the power `x * n` of `g ^ k`, which undoes `h ^ k`
  when the power `n + 1` of g is 1, and `needs_order` shows that 2 modulo 5 fails
  without it. A random number used twice gives the other message away modulo a prime,
  where the known ciphertext has an inverse. rsa.lyr has the key exchange modulo n. No
  counterpart in Mathlib was found.
- **Shared decryption.** threshold.lyr has no probabilities either. That k - 1 holders
  learn nothing about `a 0` is the statement of shamir.lyr, and that the shares of a
  decryption tell nothing more than the message is an assumption and no part of the
  statements. `lagrange` takes the weights from `through_all` of polynomials.lyr for the
  values that are 1 at one point and 0 at the others, and any weights that recombine
  serve as well, such as those of the example, which `omega` checks. `verified` needs
  two answers for each share, as the extraction of chaum_pedersen.lyr does. Fiat and
  Shamir replace them by one answer to a hash, which is not modelled. `misled` shows
  that a wrong share gives another mask, so the shares must be checked. The sum of the
  polynomials of several dealers is the generation of a shared key of [Pedersen
  (1991)](https://doi.org/10.1007/3-540-46416-6_47), and [Gennaro, Jarecki, Krawczyk and
  Rabin (1999)](https://doi.org/10.1007/3-540-48910-x_21) show that a dealer who deals
  last can bias the joint key, which the file does not model. The threshold decryption
  is the one of [Desmedt and Frankel (1989)](https://doi.org/10.1007/0-387-34805-0_28),
  and the elections of [Cramer, Gennaro and Schoenmakers
  (1997)](https://doi.org/10.1007/3-540-69053-0_9) decrypt their tallies so. Mathlib has
  `Lagrange.interpolate` and `Lagrange.eq_interpolate`, but no threshold decryption was
  found.
- **Signatures.** dsa.lyr has no probabilities either, and the same numbers as
  schnorr.lyr, with q = n + 1 a prime and the power q of g modulo p equal to 1. s need not
  be reduced modulo q, and `1 / s` is the inverse of residues.lyr. The verifier needs
  that neither k nor s nor r is 0 modulo q, as the standard asks. A hash is any number,
  so that the hash is hard to invert or to collide is an assumption and no part of the
  statements, as is that x is hard to find from y. ECDSA has the same algebra on the
  points of a curve. No counterpart in Mathlib was found.
- **Homomorphic encryption.** paillier.lyr has no probabilities either, and n need not
  be the product of two primes. That n is hard to factor, and that the powers n modulo
  `n * n` look like any other numbers there, is an assumption and no part of the
  statements. The key l is any number whose power of r is 1 modulo n. totient.lyr gives
  the totient of n for each r without a factor in common with n, and bezout.lyr its
  inverse if l has no factor in common with n, as for two primes of the same length.
  The file needs only the powers, so the evidence test checks it without them. No
  counterpart in Mathlib was found.
- **Blind signatures.** blind.lyr has no probabilities either. The blinding factor r
  only needs an inverse modulo n. The proof takes its remainder first, so r may be above
  n. For each other message w with an inverse, `blind` builds a factor with d that gives
  the same blinded message. So the blinded message alone does not tell m from w. No
  counterpart in Mathlib was found.
- **Oblivious transfer.** oblivious.lyr has no probabilities either. `hides` says that
  the request is a one-to-one image of k for each choice, so a uniform k gives a
  uniform request for x and for y. That the power d of a number is hard to find without
  d is an assumption and no part of the statements. `learned` only says that the other
  message gives it. `not_both` refutes the claim of the reject file modulo 2 with the
  key 1 and 1, which `ones` gives for each n. No counterpart in Mathlib was found.
- **Euler's theorem.** totient.lyr counts the numbers below n with an inverse modulo n,
  as `(ZMod n)ˣ` does, and proves that these are the numbers that `Nat.totient` counts.
  The remainders of the numbers library are opaque, so a value like `totient 10 = 4`
  needs a proof and is not computed. The product of products.lyr multiplies v for a
  member and 1 otherwise, like `kept` in wilson.lyr with flags of sets.lyr.
- **Cycles.** cycles.lyr bounds the steps of Floyd's method by n and those of the rho
  method by the factor p. For a function that behaves like a random one, the rho method
  takes about `√p` steps, and the file says nothing about that. The difference of the
  two values may be a multiple of n too, and then the common divisor is n itself. The
  remainders of the numbers library are opaque, so the example of 91 proves its values.
  Mathlib has `Function.minimalPeriod`, but neither method.
- **Hash trees.** merkle.lyr has no probabilities either. It makes a collision, which is
  two inputs with one hash, out of each false proof. That collisions are hard to find is
  an assumption and no part of the statements. A hash of an entry that is also the hash
  of a pair counts as a collision, so in practice the two need a different first byte.
  `confused` has two trees with one hash where they do not. With this byte the length of
  a proof need not be known. Entries and hashes are numbers of any size. No counterpart
  in Mathlib was found.
- **One-time signatures.** winternitz.lyr has no probabilities either. A forgery gives
  a collision, or a value from which h reaches a value of the signature, and so a value
  that h takes to a shown one. That both are hard to find is an assumption. A key signs
  one message: a second signature shows lower values on some chains, and other messages
  can then be signed. XMSS and SPHINCS+ hash each step with a mask or a tweak of its
  own, and their proofs ask other properties of the hash. Digits and hashes are numbers
  of any size. No counterpart in Mathlib was found.
- **Feistel networks.** feistel.lyr has a half of a block of any type with a way to mix
  a value in and take it out again (`mixing`). A list of functions gives the rounds.
  `decrypted` needs only that taking out undoes mixing, so addition with `minus`
  decrypts too, although the blocks of numbers are no permutation. `encrypted` needs the
  law from the other side as well, which xor on words of bits has. A word is a bit for
  each number. The statements have no probabilities: that three rounds with random
  functions look like a random permutation (Luby and Rackoff) is no part of them. No
  counterpart in Mathlib was found.
- **Modes.** modes.lyr has a message as a list of words of feistel.lyr and a cipher
  with its key as `enc` with the `dec` that undoes it. The blocks of CTR are the cipher
  of a counter, so `ctr` takes the words of the stream as any function on the numbers.
  That the padding of a message and its length are checked is no part of the
  statements, and neither are probabilities: CBC with a random initial vector may
  still repeat a block by chance. `cbc_hides` shows only that it need not.
- **Garbled circuits.** garbled.lyr has labels as words of feistel.lyr, and the first
  bit of a label is its colour. The cipher of the rows, the hash of the half gates and
  the labels may be any, so the statements say that the evaluator gets the right
  labels, not that it learns nothing else. That needs random labels, a cipher and a
  hash that look random and a tweak of the hash for each gate, as the protocol has, and
  oblivious transfer for the labels of the inputs of the evaluator. The circuits are
  formulas, so a wire that feeds two gates is garbled twice. Identities of bits are
  checked by computing all choices of the bits (`tabulated`), 1024 of them for the half
  gates. No counterpart in Mathlib was found.
- **Finite sets.** `fin n` is a number with a proof that it is below `n`. Two such proofs
  convert, and an assumed `i` of `fin n` converts to `(i.0, l)` for any proof `l` of
  `i.0 < n`. Lemmas of pigeonhole.lyr still take the two apart explicitly.
- **Matchings.** sets.lyr describes who accepts what by a function to `off` and `on`, so
  each question has an answer and the proof needs no excluded middle. A set is such a
  function too, and `count n s` says how many numbers below `n` are in it.
- **Regular graphs.** regular.lyr takes hall.lyr as it is, so hall.lyr makes its
  statement public. `split r n k` gives for each `q < k` a function of the workers to
  the jobs, with no two of them at the same worker on the same job, and finds each edge
  in one of them. Mathlib has Hall's theorem, but no such split was found there. `latin`
  splits the complete graph into n rounds, a Latin square with the job of worker i in
  round q.
- **Colourings.** colouring.lyr colours with numbers, so `Colorable (d + 1)` is a colouring
  by numbers up to d, and a colouring is a function on all numbers. The graph files of
  Mathlib have the bound by a clique, but no bound by the degree and no greedy
  colouring. The bound needs only that no vertex has more than d earlier neighbours,
  so the order of the vertices matters. A tree in the order of a search from its root
  gets two colours, and the variables of a program without branches, in the order of
  their definitions, get no more registers than are live at once. First fit in
  another order can need more colours than the graph does. The file defines `simple`
  again, since handshake.lyr would take the unit of the native test above 65,535 bytes.
- **Covers.** vertex_cover.lyr takes a graph as a list of edges, from `u e` to `v e` for
  each e below m, so an edge may come twice or join a vertex to itself. Mathlib has the
  covers as `SimpleGraph.IsVertexCover` and the least size as `vertexCoverNum`. The kept
  edges are a maximal matching, but the file proves only the counts that the bound
  needs. `changed` decides with `same_or_not`, which is opaque, so `tight` counts the
  cover of one edge by the laws of sets.lyr and not by computation.
- **Matchings and edge covers.** gallai.lyr takes the graph as vertex_cover.lyr does
  and repeats `ends` and `flip`, since vertex_cover.lyr would take its unit above
  65,535 bytes. Edge sets are functions to flags as well. `reached` asks whether an edge
  below m has an end, and `which` finds the last such edge, so `edge_at` picks an edge
  at each vertex. Mathlib has matchings as `SimpleGraph.Subgraph.IsMatching`. The proof
  that a cover gives a matching goes over the edges of the cover by recursion on m.
- **Intervals.** intervals.lyr looks at the intervals from n - 1 down to 0, as each
  recursion on n meets the last one first, so the earliest finish has the last index.
  `apart` asks that the one looked at first finish no later than the other one starts,
  so two intervals may touch. `fits` says that a choice takes its intervals one after
  another. `fits_of_apart` turns `apart` into it, and `apart_of_fits` back, which needs
  each interval to start no later than it finishes. `picks` decides with `changed`,
  which is opaque, so `requests` counts the picks by `picks_count` and not by
  computation. The example has six requests with finishes up to 7. The checker also
  computes the eleven activities of Cormen, Leiserson, Rivest and Stein in a tenth of a
  second since [#10864](https://github.com/lyren-lang/lyren/issues/10864) was fixed,
  but the soundness recheck reaches its limit on them.
- **Rooms.** partitioning.lyr has interval i run at the times x with s i ≤ x < f i, so
  two intervals that touch do not overlap. Each interval that runs at some time
  overlaps itself, so `proper` of colouring.lyr, which asks all pairs, fits no
  colouring of them. `separated` asks the pairs u < v, as `coloured` does. The lower
  bound counts the intervals that run at time x with `count_apart`, a form of
  `count_into` of hall.lyr that keeps only the members apart. The soundness recheck
  reaches its limit on five lectures, so the example has four.
- **Simple walks.** paths.lyr has the walks of sets.lyr, whose rows need not be
  symmetric, so the theorems hold for directed graphs, where Mathlib has
  `SimpleGraph.Walk.bypass` only for simple graphs. `cut i d p` leaves out the d steps
  after i with `past i t`, which is 0 up to i and 1 after it, so a walk stays a function
  and needs no list. `decide_simple` finds the first vertex that comes again with
  `find_image` of pigeonhole.lyr, public for this with `hit` and `missed`. Each cut
  leaves fewer steps, and `bypass_below` counts down a bound on them. Costs are natural
  numbers, so no cycle makes a walk cheaper. With negative costs one can, and Bellman
  and Ford look for such a cycle in round n.
- **Bellman and Ford.** Round k + 1 of bellman_ford.lyr reads only what round k knew,
  as the rounds of warshall.lyr do, so the bounds on the steps hold exactly. The usual
  program relaxes in place and knows no less after each round. Each round looks at all
  pairs of vertices below n, and the statements say nothing about the running time.
  `nearer` of search.lyr keeps the cheaper of two costs, public for this with `near`,
  and `longer_walk` of shortest.lyr adds a step to a walk. Costs are natural numbers,
  so the last check for a negative cycle finds none (`settled`). No counterpart in
  Mathlib was found.
- **Floyd and Warshall.** The rounds of floyd_warshall.lyr keep a flag and a cost for
  each pair, as those of bellman_ford.lyr do for each vertex, and round 0 knows each
  vertex itself for nothing. `priced` is a walk whose vertices between are below k,
  built from its last step. `triangles` shows that round k knows each way over a vertex
  below k for no more than its two halves, by cases on how round k + 1 came to know
  each half (`split`). So `complete` follows by induction on the walk and `sound` by
  induction on k. Round k + 1 reads only round k. The usual program changes the table
  in place, which gives the same costs, since no way over k to k or from k costs less
  than round k knows. One entry of round k can take up to `3 ^ k` steps, as in
  warshall.lyr, and the statements say nothing about the running time. No counterpart
  in Mathlib was found.
- **Closures.** `closure` in warshall.lyr computes a round from the one before, so
  one entry of round k can take up to `3 ^ k` steps. The algorithm keeps a table and
  takes `n ^ 3`, and the statements say nothing about that. A walk may repeat vertices
  and has at least one step, so round n is the transitive closure and not the reflexive
  one. Mathlib has `Relation.TransGen` and `SimpleGraph.Reachable`, but no counterpart
  of the algorithm was found.
- **2-SAT.** Literal `2 * v` is variable v and `2 * v + 1` is its negation, and
  `flip` swaps them. An assignment gives each literal a value and makes exactly one of
  l and `flip l` true. A path of warshall.lyr passes only literals below `2 * n`. The
  rounds evaluate `closure` again and again, which takes far more steps than the
  linear time that Aspvall, Plass and Tarjan reach with strongly connected components,
  and the statements say nothing about the cost. `negative_solution` computes the
  rounds for one variable. A formula of two variables and three clauses computed the
  same way leaves no space for proof records in the request of suite 92. No
  counterpart in Mathlib was found.
- **Secrecy.** shannon.lyr counts keys instead of probabilities. With a key drawn
  at random below s, the chance of c for m is `keys s enc m c` divided by s. A scheme
  without keys is correct and perfect for any number of messages, so the bound needs
  one key. Messages and keys are numbers below t and s, and a ciphertext is any number.
  No counterpart in Mathlib was found.
- **Distances.** hamming.lyr has a word as a function on all numbers and looks at its
  first n symbols, and a code as a function from the numbers below m to words. Mathlib
  has the metric as `hammingDist`, `hammingDist_self`, `hammingDist_comm`,
  `hammingDist_triangle` and `hammingDist_eq_zero`. No counterpart of the Singleton
  bound in Mathlib was found. Reed-Solomon codes meet it too, but reed_solomon.lyr says
  how many errors leave one message instead of how far apart the words are.
- **Monotone chains.** erdos_szekeres.lyr has a sequence as a function on all numbers
  and looks at its first values. A chain is a list of places that increase, so a rising
  chain may repeat a value and a falling one falls strictly. The file computes a label
  from all labels before it again, so the label of place i can take about `2 ^ i`
  steps, where patience sorting finds a longest increasing subsequence in `n log n`.
  The statements say nothing about that. The flags are those of sets.lyr again, since
  sets.lyr would take the unit of the native test above 65,535 bytes. The archive of
  Mathlib has the theorem for an injective function to a linear order.
- **Primitive recursion.** ackermann.lyr has the terms of primitive recursive functions
  as an inductive family whose index is the number of arguments, and `eval` runs a term.
  A term reads its arguments from a function on all numbers and uses the first k, and a
  composition takes its m functions as a function from numbers to terms. The bound of a
  term is a row of ack that its structure gives, above its value and the sum of its
  arguments. Mathlib has `Nat.Primrec` for functions of one number, which pair their
  arguments into one, and the bound at that number.
- **Sorting.** sorting.lyr counts how often each number is in two lists instead of the
  inductive `List.Perm`, as `List.perm_iff_count` allows. A list is sorted if each
  member may come before the next one, as `List.Chain'` says, where `List.Sorted` of
  Mathlib relates each member to each later one. So both sorts need only a total
  comparison, and `sorted_unique` asks for transitivity to reach the later members.
  Merge sort splits a list into the members at even and at odd places, and it has as
  many rounds as the list has members. It stops at lists of at most one member, so
  each member takes part in about log n merges. The split does not keep tied members
  in their order, so this merge sort is not stable.
- **Tournaments.** tournament.lyr has the results of a tournament as a comparison of all
  numbers, and the players are the numbers below n. A tournament of n players extends
  to all numbers, for example with the smaller number winning each new match. The
  ranking has each player once, since it has the members of `players n`, which
  `players_once`, `players_present` and `players_above` describe. Mathlib proves its
  insertion sort in order (`List.pairwise_insertionSort`) for a total and transitive
  relation. The results of rock, paper and scissors in `cycle` are not transitive
  (`cycle_open`), and they are results of three players only, so the file computes
  their ranking. No counterpart of Rédei's or Landau's theorem in Mathlib was found.
- **Union-find.** union_find.lyr has the labels of quick-find, where each edge may
  change the label of every vertex, and not the forest of parents with ranks and
  compressed paths. The joined vertices are an inductive family with a constructor for
  an edge, one for the other direction and one for a chain, so it is the least
  equivalence relation with the edges. A root is a vertex that is its own label, and
  the bound on edges counts roots: at first each vertex is one, an edge takes at most
  one away, and vertices that the edges join to 0 share one.
- **Automata on sets.** nfa.lyr has a set of states as a flag for each number, and the
  automaton on sets looks for members below n. So a way that leaves from a state of n
  or more is not found, and the way back from sets to ways needs an automaton that
  starts and moves only below n. `way` takes the moves as a relation of types, whose
  field `m p c q` tells the checker the character c of a move. It does not read c from
  the index `cons (c, w)` of the expected type
  ([#10352](https://github.com/lyren-lang/lyren/issues/10352)).
- **Forests.** forests.lyr asks for a forest in the order of the edges: no edge may join
  two vertices that the edges before it join. This is the test of Kruskal's algorithm,
  and a forest of Mathlib in each order of its edges is one. The ends of the edges
  must be below n, so that the root that an edge takes away is counted. The
  statement has `m + 1 = n`, since `nat` has no differences.
- **Square roots.** rabin.lyr has `alike n a b` for one remainder of a and b modulo
  n, with a multiple of n on each side, so it needs no differences. residues.lyr has
  the same as `near` with the modulus n + 1. The oracle is any function of the
  remainder of the square, so it gives x and its partner the same answer. Rabin chooses
  x at random, and one of each such pair splits n. The file does not count the pairs,
  so it does not show the probability of one half.
- **Faults.** faults.lyr states with `splits` of rabin.lyr that p and not q divides
  the difference of the power e of s and m, since `nat` has no differences and the
  files have no greatest common divisor. The attack needs one right half. With both
  halves wrong the difference may have neither factor: modulo 6 the key e = d = 1
  signs each m with m, and the wrong signature 1 of 2 splits nothing (`one_right`).
  The check costs one more power e. No counterpart in Mathlib was found.
- **Broadcasts.** hastad.lyr writes the ciphertext of m as the remainder of `cube m` and
  needs no key of rsa.lyr, since the attack uses none. `root` takes the cube root from
  an opaque search, as numbers.lyr takes remainders from `divide`, so a type may name
  the root of a large number. With two recipients the cube can exceed the product, as
  `reject/hastad.lyr` shows. Moduli with a common factor split at their greatest common
  divisor instead. No counterpart in Mathlib was found.
- **Walks.** menger.lyr has directed graphs on the numbers below `n`, and `a` and `b` are
  sets of vertices that may overlap. Then a common vertex is a walk of no steps, and the
  least set may have members of both. No counterpart in Mathlib was found.
- **Schedules.** In schedule.lyr each task takes one round, and all tasks are known
  before the first one starts. The plan is not always the best. Two workers get three
  rounds for a chain of two tasks and two tasks that need nothing, where two rounds are
  enough. The statement has `p * t + l < n + p * (l + 1)` for a chain of `l` steps, so
  of `l + 1` tasks, since `nat` has no differences. No counterpart in Mathlib was found.
- **Orders.** dilworth.lyr has an order on the numbers below `n` as rows, so each
  question has an answer. The order must be transitive. If five tasks stand in a circle
  and each comes before the next one only, then two at most have no order, but three
  chains are needed. Where schedule.lyr asks for the time that enough workers need
  (Mirsky), this file asks for the workers. No counterpart in Mathlib was found.
- **Flows.** In flow.lyr there may be pipes in both directions between two numbers, into
  the source and out of the sink, and from a number to itself. The amount of a flow is
  what leaves the source less what comes back to it. A cut lets through what can go from
  the side of the source to the other side, and nothing is said about the way back. What
  crosses a cut can be more than the amount, since a unit can come back and cross again.
  All amounts are whole numbers. With them each step of the proof adds at least one
  unit, and so it ends. The proof does not look for a path, but for the set of all
  numbers that one more unit can reach. No counterpart in Mathlib was found. Isabelle
  has [one](https://www.isa-afp.org/entries/Flow_Networks.html).
- **Shortest ways.** search.lyr has a directed graph on the numbers below `n`, and no step
  costs less than 0. In each round it looks at all open numbers. The files say how many
  rounds are enough, and nothing about a heap or the running time. The search knows each
  number once and never comes back to it. For this it is not enough that `h` never
  exceeds the costs of the rest. Let the steps from 0 to 1 and from 1 to 2 cost 0, from
  0 to 2 cost 2 and from 2 to 3 cost 3. With 3, 3, 0 and 0 for `h` the search knows 2
  too early, and finds 5 in place of 3 for the way from 0 to 3. No counterpart in
  Mathlib was found. Isabelle has
  [one for Dijkstra's algorithm](https://www.isa-afp.org/entries/Dijkstra_Shortest_Path.html).
- **Agreement.** paxos_rules.lyr has one history of all messages in the order in which
  they were sent. A rule only asks whether a message is in it, so it may arrive at any
  later time or never. The computers may stop, but they do not lie and they remember
  what they said. That a new round can choose a value does not mean that one will. Two
  computers that start rounds can disturb each other forever, and without clocks no
  protocol can rule this out (Fischer, Lynch and Paterson). The files are about a single
  value. A log of many has such a history for each place. No counterpart in Mathlib was
  found.
- **Byzantine faults.** byzantine.lyr counts replicas and has no messages. The votes
  of a view are sets, and an honest replica is one that votes for one value at most,
  so a faulty one may vote for each. `honest_common` needs `n > 2 * m + t` and
  `too_few` shows that `n = 3` fails for `m = t = 1`. The file does not show that each
  protocol needs `n > 3 * t` (Lamport, Shostak and Pease), nor the change of views in
  PBFT. Signatures, which let a replica prove what another one said, are assumed. No
  counterpart in Mathlib was found.
- **Pairs.** In proposals.lyr each row has all receivers, and a receiver may like two
  proposers equally. Then the pairs are stable in the weak sense. A receiver may like a
  proposer who wants it more as much as its own, and with ties there need not be pairs
  in which each such receiver likes its own more. The files do not show that each
  proposer gets its best receiver among all stable pairs. No counterpart in Mathlib was
  found. Isabelle has [one](https://www.isa-afp.org/entries/Gale_Shapley.html).
- **Spanning trees.** In spanning.lyr an edge leads both ways, and two edges may join
  the same vertices. A spanning tree links each vertex to 0 and has one edge less than
  there are vertices. For a simple graph Mathlib shows that this makes a tree, in
  `SimpleGraph.isTree_iff_connected_and_card`. A walk may come to a vertex twice, and
  the proof looks for no path. It removes edges of the tree until the walk between the
  ends of e needs the one by which it crosses the cut. The theorems start from a
  minimum spanning tree and do not show that one exists. They prove the step of Kruskal
  and Prim, but not that the algorithms stop or how fast they are. Prices are whole
  numbers. No counterpart in Mathlib was found.
- **Kruskal.** kruskal.lyr does not sort the edges. `sorted` asks that they come in the
  order of their prices, and `dear_fails` shows that the tree need not be minimal
  otherwise. The labels are those of quick-find in union_find.lyr, where each edge that
  is kept relabels each vertex, so the file says nothing about union by rank, path
  compression or the time of the algorithm. `connected` asks for walks from 0 along all
  edges, and `kruskal_minimal` also needs a vertex. For such graphs a minimum spanning
  tree exists, which spanning.lyr assumes. kruskal.lyr uses `kept`, `united` and
  `single` of union_find.lyr and `steady`, `unite_steady`, `top`, `lost` and `counted`
  of forests.lyr, which are public for this. Mathlib has spanning trees
  (`SimpleGraph.Connected.exists_isTree_le`), but no minimum spanning tree or algorithm
  of Kruskal was found.
- **Prim.** prim.lyr keeps the vertices of the tree as a set of sets.lyr and searches
  all edges in each step, so it says nothing about the heaps that make the algorithm
  fast. `connected` asks for walks from 0 along all edges, as in kruskal.lyr, and
  `prim_minimal` also needs a vertex. `cheaper`, `promising`, `total_part` and
  `least_of` repeat those of kruskal.lyr, so that prim.lyr needs neither union_find.lyr
  nor forests.lyr. spanning.lyr makes `crossing` and `leaves` public for `found_edge`,
  which finds a crossing edge on the walk from 0 to a vertex outside the tree. No
  minimum spanning tree or algorithm of Prim was found in Mathlib.
- **Degrees.** handshake.lyr has the graphs of sets.lyr. `simple r` asks that each edge
  goes both ways and that none is a loop, as `SimpleGraph` does. `edges r n` counts each
  edge at its larger end, where Mathlib counts the elements of `edgeFinset`.
  `needs_symmetry` and `needs_no_loops` show that the sum fails without either rule.
- **Two colours.** bipartite.lyr does not join the two walks and the edge into an odd
  cycle. It shows that their colours would contradict each other. The walks of
  `reached` need not be shortest, so each search that records a walk for each vertex
  fits. Mathlib has the colours along a walk as
  `SimpleGraph.Coloring.even_length_iff_congr`.
- **Cut ranks.** cut_rank.lyr follows Theorem 2.1 of OpenAI's
  [Arithmetic tensor geometry](https://github.com/openai/math/blob/main/preprints/Arithmetic-tensor-geometry-December-11-2026/paper.pdf)
  (December 2026) with no norm error. Then `Z = Y - G` is integral whatever its
  denominators, and the bound of the theorem is the rank r of the cut. An integral
  matrix is the difference of two matrices of numbers, and a rank of at least r is a
  square block of order r that sends only zero to zero, over the integers and so over
  the rationals. The file shows the block of the rank only for a wire and for one index
  at three points, not for each product of shared indices. It has no norm error, no
  spectral functionals and no half perimeters, so it reaches neither Theorem 1.1 of the
  paper nor its lower bound per copy: these need real numbers and the asymptotic
  spectrum of tensors. The Lean statements of OpenAI do not cover the general tensor
  bounds either. No counterpart in Mathlib was found.
- **Triangles.** mantel.lyr counts as handshake.lyr does. `triangle_free r n` asks that
  no three vertices below n are neighbours of each other, as `SimpleGraph.CliqueFree 3`
  does. `mantel` gives `4 * edges r n ≤ n * n`, so `mantel_quotient` gives at most
  `n * n / 4` edges rounded down, as `CliqueFree.card_edgeFinset_le` with
  `turanNumber_two` does in Mathlib. Mathlib proves Turán's theorem for each r by the
  Turán graph. The file proves only r = 2, by the degrees. `triangle_found` returns
  three vertices of a triangle, and `found` applies it to the complete graph on 3
  vertices. `sides c` joins the two sides of a colouring c, as `turanGraph n 2` does,
  and has no triangle. `needs_no_triangle` shows that the bound fails without the rule.
- **Colourings of edges.** ramsey.lyr has the colours of the edges as a function on
  two numbers and reads it only at `u < v`, so it needs no rule of symmetry.
  `triangle c n` asks for three vertices `a < b < d` below n with three red edges, and
  `opposite c` swaps the colours. `ramsey` gives a triangle of one colour for six
  vertices, and `widened` for more. `three` finds three members of a set with three
  members below n, each the last one below the one before. `triangles` searches all
  three vertices, and `found` shows that it finds each triangle. So `pentagon_red` and
  `pentagon_blue` run the search on the pentagon. No counterpart in Mathlib was found.
  A search of the names in Mathlib for Ramsey found none.
- **Walks along each edge.** eulerian.lyr has the walks of sets.lyr, a vertex for each
  step. `uses p l x v` counts the steps between x and v in either direction, and
  `eulerian` asks that this is 1 for each edge and 0 for each other pair below n, as
  `SimpleGraph.Walk.IsEulerian` asks that each edge occurs once. The theorems need no
  `simple r`: `uses` does not depend on the order of x and v and counts a step from x
  to x twice, so `eulerian` makes the edges go both ways and rules out loops. The
  theorems follow `IsEulerian.even_degree_iff` and `IsEulerian.card_odd_degree` of
  Mathlib. The converse, that a connected graph with no or two vertices of odd degree
  has such a walk, is not here, and Mathlib lists it as a TODO.
- **Regular expressions.** regex.lyr has numbers as characters, where Mathlib allows
  each type with a decidable equality. A word of the star may have empty parts, as in
  `Language.kstar`, and `chunks` drops them. The file does not show that an expression
  has finitely many derivatives up to the laws of `plus`, so it builds no automaton.
- **Equations of languages.** arden.lyr has languages as types of words, as
  nerode.lyr does, and `same` for two languages with the same words, where Mathlib
  has an equality of sets. `concat`, `union` and `repeats` unfold to the product, the
  sum and the star of `matches`, so the expression `evens` needs no proof that its
  words are those of the solution. `arden` and `solution` together give
  `Language.self_eq_mul_add_iff`, and `least` is `kstar_mul_le` of a Kleene algebra
  for languages. `unique` goes by recursion on a bound of the length of the word.
  The automaton of the example is `parity`, with the state as a flag, and the file
  does not solve the equations of an automaton in general.
- **Automata.** automata.lyr has numbers as characters and as states. The step is
  defined for each number, and `valid` asks that it leads from the states below
  `states` to such states, where `DFA` in Mathlib has a finite type of states. `accept`
  is a property of a state, as the set `DFA.accept`. `pumping` has `1 ≤ length b` for
  `b ≠ []` and each number of copies for `{a} * {b}∗ * {c} ≤ M.accepts`. brackets.lyr
  defines no words with balanced brackets, but counts both kinds. No counterpart of it
  in Mathlib was found.
- **Minimal automata.** nerode.lyr has languages as types of words. Mathlib states the
  theorem with the finite range of `leftQuotient`. Here each class q comes with a word
  `r q`, and `c` gives each word its class, so that the automaton on the classes can
  take its step from `r q`. `sorted` makes such classes from an automaton whose states
  each have a word that leads to them. The bound needs words that are pairwise apart,
  and `needs_apart` refutes it for words that are only different.
- **Threads.** The files from shares.lyr to counts.lyr are about the steps of the native
  runtime, with one step for each access to a shared word. They take for granted that a
  step is indivisible, that all threads see the steps in one order and that a worker
  follows the rules. The [search](../../compiler/schedules/README.md) checks the last one
  in the generated programs, and the [litmus test](../../compiler/files/litmus.lyr) tries
  the order with real threads. Numbers have no largest one here, where the runtime stops at
  the largest `u32`. A run says what never happens, and not that a waiting worker gets the
  lock at some time. The runtime has no such guarantee either.
- **Lock order.** deadlock.lyr has one state and no steps. `waits i` says that thread i
  waits, `want i` is the lock it waits for and `holds i l` says that it holds lock l. A
  lock may have several holders, and the theorems need no more. What the threads do
  before they wait, and that a lock that nobody holds goes to a thread that waits for
  it, is not stated. locks.lyr has the steps of one lock. The philosophers at a table
  of n sit between the forks i and `next n i`, where fork 0 follows the last one.
  `lower_state` is what taking the lower fork first keeps whenever one of them waits.
  When each philosopher holds the fork on the left, two of them are two threads that
  take the locks A and B in opposite orders. No counterpart in Mathlib or Cslib was
  found.
- **Two-phase locking.** two_phase.lyr has a schedule as the times at which each
  transaction holds each lock and accesses each item. A transaction holds each lock
  over one interval, so it takes a lock at most once. Reads and writes differ only in
  `writes`, and two reads of one item do not conflict. The serial schedule in the order
  of the ranks is not built. It has the same conflicts by definition, and that it gives
  the same results is the usual argument from conflicts, which is not stated here. Nor
  is the converse, that a schedule whose conflicts have no cycle has such an order by a
  topological sort, as in schedule.lyr. deadlock.lyr has the waits that two-phase
  locking can cause. No counterpart in Mathlib or Cslib was found.
- **Fixed points.** A lattice in fixed_points.lyr has a greatest lower bound `inf p` for
  each property `p` of its elements, as `sInf` in Mathlib. The elements are in `type 0`
  and such a property is in `type 1`. The files build no such lattice, so
  abstraction.lyr also states the analysis for an order with a least element and the
  rounds of the concrete step. parity.lyr uses that form. A height is a measure up to h
  that is greater for each greater element. Mathlib takes the least upper bound of all
  rounds of a continuous map (`fixedPoints.ωSup_iterate_mem_fixedPoint`), and here a
  round that changes nothing stands in its place. No abstract interpretation was found
  in Mathlib. The transfer of fixed points follows Cousot and Cousot.
- **Rewriting.** rewriting.lyr has a run of steps with its last step at the end, as
  `ReflTransGen` in Mathlib, so the proof of `Relation.church_rosser` carries over. A
  run that starts with a step comes from `starts`. A system terminates if each term is
  accessible along its steps (`acc`), and a measure that each step lowers shows that.
  Newman's lemma is proved by recursion on `acc`. It was not found in Mathlib.
  `needs_termination` shows with four terms that the lemma needs termination.
- **Combinatory logic.** combinators.lyr has variables as numbers beside S and K, and I
  is S K K, where Cslib takes S, K and I as atoms and `SKI.Polynomial n` for terms with
  n variables. `lam` abstracts one variable by I, K and S, without the shortcuts of
  Turner, and `complete` is its correctness (`SKI.Polynomial.elimVar_correct`).
  `fixed_point` runs A 7 8 once and then puts Theta for 7 and f for 8 (`runs_subst`). A
  parallel step `par` reduces any set of redexes at once (`SKI.ParallelReduction`).
  `invert` tells what one gives from an application. The diamond property follows by
  induction on the term with the claim for each subterm (`meets`), since a step of K or
  S at the top meets steps inside its arguments. `atom` and `is_s` are types that hold
  for some constructors and are `void` for the others, so carrying one along a path of
  terms refutes an equation between different constructors. `church_rosser` comes from
  `diamond` of rewriting.lyr, and Cslib states it as `SKI.MRed.diamond`. An equality of
  bare numerals such as 1 = 3 is a path in `u32`, which `omega` does not read, and its
  E71 names such a fact since [#11044](https://github.com/lyren-lang/lyren/issues/11044)
  was fixed.
- **Undecidable properties.** undecidable.lyr takes true and false as K and K I, which
  pick the first and the second of two terms. Two terms are alike if they run to a
  common term, which is an equivalence by Church and Rosser (`joined`) and the same as
  conversion. The diagonal S (S d (K b)) (K a) does the work of [x] d x b a without
  bracket abstraction, and Theta of combinators.lyr gives its fixed point `liar`.
  Mathlib proves Rice's theorem for partial recursive functions with the fixed point
  theorem of Kleene, whose place Theta takes here. A term reads its argument only by
  applying it, so d gets the term itself and no code of it. The file is short, since the
  request with it, combinators.lyr and rewriting.lyr has more than 63,000 of the 65,535
  bytes that a request may have. The E38 of its reject prints the expected and the found
  type the same ([#11298](https://github.com/lyren-lang/lyren/issues/11298)).
- **Lambda terms.** lambda.lyr numbers the variables by de Bruijn, as simply_typed.lyr
  does, without types or booleans. Each law of renamings and substitutions takes a
  third map that agrees with the composite at each index, so no proof needs an
  equality of functions, and the law under a binder is the law for the maps lifted past
  it. `par_subst` needs `subst_subst` and `subst_var` where a contraction meets a
  substitution. `develop` contracts a redex at the head with `body` of the development
  of the function, which is λ. applied to the development of its body. `invert` tells
  what a parallel step from λ. t gives, so `triangle` needs no induction on the target
  of a step. Cslib proves the diamond for locally nameless terms by induction on both
  steps, and notes that the translation of Takahashi would be shorter. A term that is
  `plain` has no redex and takes no step; the converse is not proved. The request with
  rewriting.lyr and the reject has 56,062 bytes.
- **Typed combinators.** normalization.lyr repeats the terms and steps of
  combinators.lyr, since one request with both files and rewriting.lyr would be longer
  than 65,535 bytes. `typed g` is a family of types with the context g as a parameter
  and a constructor for each rule. `good` is defined by recursion on the type, as
  `Stlc.semanticMap` in Cslib. The terms have no binders, so the method of Tait needs no
  substitution lemma. Beside normal forms, it needs only that a term is good if it runs
  to a good one (`expand`). Cslib shows strong normalization of the lambda calculus,
  which also needs saturated sets. `neutral` holds for a variable applied to terms,
  whose steps keep the variable at the head, so such a term with a normal form is good
  at each type. `shape` reads the premises of a typing as in type_safety.lyr, and
  `split` passes those of an application on. `dom` and `cod` read the parts of a
  function type, so an equation between the type of S or K and the one of its use gives
  the types that subject reduction needs. `size` shows that no type is a function type
  on itself. No typed combinatory logic was found in Mathlib or Cslib.
- **Programs.** hoare.lyr has a state as a function from the variables, which are
  numbers, to their values, and an expression or a test as a function of the state. So
  an assertion is any property of states, and completeness is relative to what proves
  the side conditions of `by_weaken`. `runs` is the big-step semantics by recursion on
  the command, with the runs of a loop as the family `iterate`. A run that never ends
  has no proof, so the triples say nothing about termination. `proves` is in `type 1`
  because assertions are. `weaken`, `assignment`, `sequence`, `choose` and `repeat`
  name the inputs of the rules, since the checker does not read `x` and `e` of
  `assign (x, e)` from `assign a` for a pair `a`. `ran` runs `times 1 5` once around
  the loop, so the semantics has runs. Mathlib has no Hoare logic. The rules follow
  Winskel's book on the semantics of programming languages, whose language is IMP.
- **Small steps.** small_steps.lyr has `step` and `steps` as families on the commands
  and states of hoare.lyr, with an unrolled loop as a conditional. `small_of_big` goes
  by recursion on the command and on `iterate`, and `big_of_small` by recursion on the
  steps, with `back` for one step. A constructor with implicit inputs, such as `move` or
  `passes`, is checked only where an expected type fixes those inputs, so `go` names
  the commands and states of a step. `deterministic` compares two runs case by case,
  and `progress` needs `decide` for the test of a conditional. `cycles` and
  `never_stops` show a machine that always steps and never stops. Mathlib has neither
  semantics. The theorems follow `big_iff_small` and `big_step_determ` of the IMP
  theories of Nipkow and Klein. Suite 92 checks the pair in a request of 58,417 bytes.
- **Type safety.** type_safety.lyr has the steps and the typing rules as families of
  types with a constructor for each rule, as in the book, with `yes` and `no` for true
  and false. `needs` computes the premises of the rule for each shape of term, and
  `inversion` reads them from any derivation. This takes the place of the inversion
  tactics of Coq and Lean, and `following` does the same for the steps. `shape` numbers
  the constructors, and `moving` shows that only cond, succ, pred and iszero take
  steps, so the impossible cases of `determined` end in arithmetic on `shape`. The file
  follows chapter 8 of Types and Programming Languages. No counterpart in Mathlib was
  found.
- **Simply typed terms.** simply_typed.lyr numbers the variables by de Bruijn, so
  `lam (a, t)` binds the variable 0 of t and moves the others up by one. A renaming is a
  function on all indices and a substitution one from indices to terms, as in the
  Autosubst library of Coq. The substitution under a binder renames its terms with the
  successor, so the substitution lemma needs only the renaming lemma and no lemma about
  shifts. `has` computes by recursion on the context what type a variable has, so the
  cases for 0 and a successor need no inversion. `needs` and `inversion` read the
  premises of a typing as in type_safety.lyr. The file follows chapter 9 of Types and
  Programming Languages. No counterpart in Mathlib was found.
- **Compiled code.** compiler.lyr cuts differences off at 0, as `Nat.sub` does, with
  `pred` and `monus` written by `elim`, so that the examples compute. `emit e c` puts
  the code of e in front of the code c, so `emitted` follows by induction on e alone,
  where chapter 3 of Concrete Semantics by Nipkow and Klein needs that appended code
  runs its parts one after the other. `run_append` and `emitted_in_front` give that
  form, and `textbook` the code of a sum as the book has it. A stack with too few
  values stays as it is, so `step` needs no error; the code of an expression never
  meets one. `rebuilt` shows that each expression means itself in `syntax`, so
  `decoded` is `compiled` in that algebra, and `unique_code` reads the first value of
  both runs. No counterpart in Mathlib was found.
- **Shared computation.** beaver.lyr has no probabilities either. `hidden`, `masks`
  and their counterparts with `_once` say that each secret fits what k - 1 parties see,
  or the opened d, with exactly one value below n + 1 of what they do not see. That
  gives each secret the same chance if that value is equally likely to be any of them.
  The parties follow the protocol, and the triples come from a dealer whom they trust,
  as in the phase of SPDZ before the inputs. `opened` keeps the sum of what the parties
  publish without taking its remainder, which changes nothing modulo n + 1. The first
  party adds `d * e` through `changed` of sets.lyr, which does not compute on numbers,
  so the example reaches its shares of the product through `beaver` and not `refl`.
  SPDZ checks a tag by opening what each party holds of `t - r * x`, and `passes` takes
  their sum at once. `one_key` counts keys as universal.lyr does, and `needs_prime`
  shows that two keys pass modulo 12. No counterpart in Mathlib was found.
- **Replicas.** crdt.lyr keeps the states that came to a replica in a list, the newest
  first, and a state is below another one if their join is the other one. A network that
  reorders and repeats its messages changes the list but not its members, and `covers`
  says that each member of one list is one of another. `one_way` shows that both
  replicas need each state: getting only those of another replica leaves a replica above
  it. `max` is the maximum of two universe levels, so the larger of two numbers is
  `larger`.
- **Vector clocks.** clocks.lyr gives a run by the process and the action of each
  event, and a receive names the earlier event whose message it hears (`sent`). `clocks`
  computes the counts of each process and the stamps of the events so far, one event
  after another, and `pick` changes one entry. `known` asks for an event of a process,
  before a time, that is e or came after e. `knows_all` shows by induction on the time
  that a process that counts as many events of the process of e as the stamp of e knows
  e in this way, so `decides` reads one count. `bounded` shows that no process counts
  more events of q than q itself. The stamps of the sample are computed, so `refl` and
  `omega` check them. The proofs rewrite with `simp` by an equation between events or
  processes, except in a goal that is a dependent pair such as `known`, where `along`
  transports it. `simp` and `omega` need a known goal, so helpers such as `known_later`
  and `not_ahead` give the types of what an untyped lambda or a fact of `omega` would
  prove. The last theorem (`no_scalar`) concerns the usual strict order on natural
  timestamps. It leaves other ways of encoding and comparing vectors open.
- **Peterson's algorithm.** peterson.lyr gives a state by the lines of both processes,
  their flags and the turn, and an `algorithm` by when each process may end its wait
  and to whom each gives the turn, so `polite` and `selfish` change only those. A step
  of one process is atomic, as with sequentially consistent memory. A schedule names
  the process of each step, and `execution` asks for `start` at time 0 and a step at
  each time, so the theorems hold for each schedule. `always` carries a property of
  `start` that each step keeps to each time. `grind` proves the lemmas about one step
  on the fields of a state. `behind` says where process 1 can be after it entered while
  process 0 waits. `stays` is [opaque](../../../lyren/compiler/dependent/README.md#opaque-definitions):
  when it was transparent, each use of it cost more than its own check, and the file
  ran out of its budget (E39). The paper is
  [Peterson (1981)](https://doi.org/10.1016/0020-0190(81)90106-X). No counterpart in
  Mathlib or Cslib was found.
- **Bisimulation.** bisimulation.lyr keeps a relation between states as a family of
  types, so bisimilarity, which asks for some relation, lives in `type 1`. `simulation`
  and `bisimulation` take the universe of the relation, and
  `bisimilar_bisimulation` uses them at `type 1`. A trace is a list of actions with a
  run of them, where Cslib takes the lists of some `LTS.MTr`. The machines compute their
  moves from the state and the action, so a move that does not exist is `void`. When an
  index does not fix the state in the middle of a run, `stop` and `refl` in the payload
  of `go` have no type to be checked against, so the file names them
  ([#10834](https://github.com/lyren-lang/lyren/issues/10834)).
- **Modal formulas.** hennessy_milner.lyr computes satisfaction by `elim` on the
  formula, so the formulas of the machines are types that compute. Cslib also has atoms
  with a valuation, which the file leaves out. `hennessy_milner` takes `classical`, the
  excluded middle of `Classical.em`, as a hypothesis: it picks a formula that tells a
  state apart from each of the finitely many states after a move, and `agree_symm` needs
  it as well. `image_finite` lists the states after each move, where Cslib asks that
  each image be `Finite` (`LTS.ImageFinite`). Without it `hennessy_milner` fails, and
  the file does not show the usual counterexample. The labels of a pair type are part of
  the type, so the pairs of `sat` and `simulation` both name the next state `q1`.
- **Learning with errors.** lwe.lyr has errors from 0, where Regev takes them around 0:
  a known constant added to each b j turns one into the other. So what is left of a
  ciphertext of 0 is its noise, and of 1 the noise and h. `reduce` counts modulo q and
  `reached` compares by `elim`, so the examples compute by `refl`. `reached` takes
  `flip` of h - d, counted down by `pred`. A nested `elim` that applies the level below
  at each step costs a binomial number of steps in a checker that works out each step:
  the Lean rechecker of the `soundness-recheck` workflow ran out of fuel on it.
  `difference` reduces w before it multiplies it by q - 1. With the product of 19 and
  109 the third example ran out of proof records, since they are shared by the
  declarations of a file ([#11016](https://github.com/lyren-lang/lyren/issues/11016)).
  The noise of a sum of ciphertexts is the sum of their noises, so each addition takes
  room below h (`added`). The file has no probabilities and no hardness: that the
  samples hide s is no part of the statements. `omega` takes the linear steps. No
  counterpart in Mathlib was found.
- **VC dimension.** shatter.lyr keeps a family of subsets of n points as a tree of
  depth n with a flag at each leaf, its sets without the last point beside those with
  it, where Mathlib has a `Finset (Finset α)`. A subset is its points one by one, after
  `nothing`. So the sets of a family can be counted, and `shattered` splits a family
  on its last point as the proof of Pajor's bound does. `shattered_sound` and
  `shattered_complete` show that it holds the sets that the family shatters, as
  `Finset.shatterer`. `Finset.vcDim` has no counterpart: `sauer_shelah` states the
  bound for each d that no shattered set exceeds.
- **Universes.** A statement about all sets of a type lives one universe above them. Take
  a family with an index where that is enough, or excluded middle as in small.lyr.
- **Interchange.** eckmann_hilton.lyr keeps an operation, its unit and the two laws of
  the unit in a record, as `EckmannHilton.IsUnital` does in Mathlib. Association is no
  law there, since it follows from the law of interchange. Addition interchanges with
  itself by `refl`, because the checker compares sums of numbers in a normal form.
  `no_interchange` uses `one` to show that addition and multiplication do not
  interchange. `not_without_units` shows with the first of two numbers that the law of
  interchange without units gives no commutative operation.
- **Categories.** In categories.lyr the arrows between two objects are a set, which
  holds for each type of Lean. A functor to sets brings a proof of this too. The laws
  stand in a sum with one alternative. A record of laws unfolds at each use of the
  category, and then the proof does not fit the arena.
- **Monads.** adjoints.lyr describes a left adjoint by its unit and a monad by the
  `bind` of programs in place of a `join`. In monads.lyr the monad of the programs is
  the given one by a path, where Lean has an isomorphism of functors. The levels of a
  functor are explicit. If each use has to find them, the checker compares whole
  categories. A lemma about a left adjoint then takes 19,000 records for this alone, and
  2,000 with written levels.
- **Adjunctions.** Checking the proofs of free_objects.lyr and adjunctions.lyr
  together used to exhaust the checker at the last declaration
  ([#8637](https://github.com/lyren-lang/lyren/issues/8637)).
  [Suite 92](../../compiler/evidence/path_theorems.lyr) checks and exports them
  together through `free_at`, which computes the free object of the composite
  by applying the two left adjoints in turn.
- **Limits.** limits.lyr has no diagrams and cones. It takes the three kinds of limit
  from which each finite one can be built, each with the arrow that it gives and its
  laws. Mathlib has `IsLimit` for a cone over any diagram and proves
  `Adjunction.rightAdjoint_preservesLimits` for all of them at once. An equalizer gives
  an arrow for each proof that an arrow makes the two the same, and `through_along`
  shows that the proof does not matter. The laws of a kept product and equalizer are
  opaque, so that a use does not open their proofs.
  [Suite 92](../../compiler/evidence/path_theorems.lyr) checks the file and its
  imports in one request D, then repeats the check with twelve more uses of `product_kept`.
  Giving the first projection twice gives E37 at the second one
  ([#8785](https://github.com/lyren-lang/lyren/issues/8785)).
- **Diagonals.** lawvere.lyr states the theorem of Lawvere without exponentials:
  `covers` asks for a point for each arrow from a to y, as a weakly point-surjective
  arrow gives one, so the category needs only the product of a with itself. The points
  come from any object t, since the proof needs no law of t, and the sets take the
  terminal `one`. Among the sets only `one` is covered (`one_covered`). bool and the
  set with one element are sets by `set_by` of categories.lyr, which keeps the 9,000
  bytes of lyren/std/proof/set.lyr out of the request. `diagonal` needs only g after
  e on the diagonal to be e at some point. The languages of `no_interpreter`,
  `halting` and `loops_on_itself` are assumptions about numbered programs: the
  pairing and the programs that the language builds are given, and no model of
  computation is, as in undecidable.lyr. `zero_language` satisfies the hypotheses
  without the one more, and the reject drops it. Mathlib has
  `Function.cantor_surjective` and no theorem of Lawvere.
  [Suite 92](../../compiler/evidence/path_theorems.lyr) checks the pair after
  limits.lyr, in a request of 54,119 bytes.
- **Algebras.** In algebras.lyr an initial algebra has exactly one arrow that keeps the
  maps to each algebra, where Mathlib asks for an initial object in the category of
  algebras. The functor `endo` has its laws in a sum, as a category has. A type that
  names a functor of adjoints.lyr unfolds its laws each time, and with such functors
  the file took a third more steps. folds.lyr works in sets, where two functions are
  equal if a path joins their values at each input.
- **Streams.** streams.lyr has a stream as the function from each place to its value, as
  `Stream'` in Mathlib. So a path between two streams is a path at each place, and
  `eq_of_bisim` follows by induction on the place. `unfold` runs the machine n steps and
  takes the value there. `unique` relates a stream that keeps the machine to its unfold
  at the same state, which is a bisimulation. `apart` shows that no bisimulation relates
  the numbers from 0 to those from 1, whose heads differ.
- **Lawful monads.** lawful_monads.lyr takes a monad on `type 0` by its pure and bind,
  as `Monad` in Lean, and defines map and seq by them. So `bind_pure_comp` and
  `bind_map` hold by definition, and `id_map` follows from `bind_pure`, because the
  checker has eta for functions. `under` turns a path at each value into a path between
  two binds. The laws of the state, counting and continuation monads hold by `refl`,
  with eta for pairs. The list monad needs `append_nil` for `pure_bind` and induction for
  the other two laws. The applicative laws are those of Haskell; with `pure_seq` the
  last one is `seq_assoc` of Lean.
- **Lenses.** lenses.lyr takes a lens as its get and put, and a store with positions
  in a and values in s as a function and a position, so extract reads the function at
  the position. The laws of the comonad hold by `refl`. get_put is the counit law of a
  coalgebra. `to_coalgebra` proves coassoc from put_get and put_put with funext, and
  `to_lawful` reads both back out of coassoc with cong. The laws of the category and
  `zoom_compose` hold by computation, with eta for functions and pairs, and zoom needs
  the laws only for pure and bind. Mathlib has no lenses; the laws are those of Foster
  et al. (2007) and the coalgebras those of O'Connor (2011).
- **Monad transformers.** transformers.lyr takes each transformer as a function of a
  monad `m` and its laws. StateT and ReaderT prove each law at each state or
  environment with funext from the same law of m. OptionT goes on with `next`, which
  ends a missing result with `pure none`, so its laws need `under` and a case split on
  the option. The lifts of StateT and OptionT keep bind by `bind_assoc` and `pure_bind`
  of m, and that of ReaderT by computation. The laws of reads and writes follow from
  `pure_bind`. Instances compare by pure and bind alone, since their laws are paths
  that need not be `refl`.
- **Effect handlers.** handlers.lyr takes a signature as a type s of operations and a
  family p of their answers. A node holds an operation x and a function from p x, so
  `elim` gives a hypothesis for each answer, and the laws of bind follow with a path
  under that function. `unique` uses that a node is its operation bound to the rest,
  with eta for functions and pairs. The pair of a node has the label x, which is part
  of its type, so a method that writes this type must name it x too
  ([#10829](https://github.com/lyren-lang/lyren/issues/10829)). Cslib's FreeM is the
  freer monad, whose operations carry the type of their answer. It is the free monad
  here whose operations are the pairs of such a type and an operation, one universe
  higher.
- **Distributive laws.** distributive.lyr takes a distributive law of n over m as a
  record of the swap and five laws: naturality, one for each pure and one for each
  join. The composite bind is the bind of m with a step that maps f over a value of n,
  swaps the layers and joins those of n. `pure_bind` needs the law for the pure of n,
  `bind_pure` that for the pure of m, and `bind_assoc` both laws for the joins:
  `flattened` uses the one for n with `join_join`, and `swapped_bind` the one for m with
  `bind_join`. The swap of option sends none to the pure failure, so each law of it
  follows by a case split. The laws are those of Beck (1969), and the composite bind
  is that of Jones and Duponcheel (1993).
- **Applicative functors.** applicatives.lyr takes map, pure and seq with the laws of
  `LawfulFunctor` and `LawfulApplicative`. Lean derives its other operations from
  these. The composite needs equal functions under map, which a path under the
  function gives (`mapped`). `seq_assoc` of the composite takes both sides to a map
  of one function of three arguments and then uses `seq_assoc` of the inner functor.
  `both_results` runs the composite of the option and list monads by `refl`. Lawful
  monads need a distributive law to compose, which distributive.lyr takes.
- **Traversals.** traversals.lyr traverses only lists, by `elim`. `comp_traverse`
  holds with the two traversals of each step equal by definition once `map_seq` and
  `seq_map` have moved the maps to the first effect. Mathlib states it with
  `Comp.mk` for any lawful traversable functor.
- **Parallel loops.** The third homomorphism theorem in lists.lyr takes one more input:
  a function that gives some list for each result, so that the loop has this result for
  the list again. Classical logic with choice always has one. The operation that joins
  two results runs the loop on both of these lists, so it need not be fast, and the
  statement says nothing about the number of steps. No counterpart in Mathlib was found.
- **Algebras of lists.** eilenberg_moore.lyr takes an algebra of the monad `results` of
  lists.lyr as `Monad.Algebra` in Mathlib does: an action on lists with a law for
  `pure` and one for flatten. The monoid of an algebra and the algebra of a monoid
  agree with the start at each pair of elements and at each list, not as equal
  records. lists.lyr makes public the names that the file imports. Taking the first
  list keeps each list with one element but not flatten (`first_not`), so the law for
  flatten is needed. No counterpart in Mathlib was found.
- **Difference lists.** cayley.lyr states the time that reverse takes only in its
  comments: the statements compare results, not steps. The equality of two maps is a
  path of functions, which needs no axiom here. `ends` takes the maps of a set, since
  a monoid of lists.lyr is a set. The difference lists of `only_prefixes` and
  `fast_reverse` are over any type, and `hughes` gives the monoid of them for a set.
  lists.lyr makes `append_assoc` public for this file. Mathlib gives the action as
  `MulAction.toEndHom`, and Batteries has the difference lists as `DList`.
- **Axioms.** There are none. A classical theorem takes `excluded_middle u` as an input,
  one for each universe that it needs.
- **Quotients.** An alternative cannot end in a path between paths yet, see the
  [plan](../../../lyren/compiler/dependent/cubical.md#quotients). quotient.lyr reaches a
  set with maps of the circle. It is written for `type 0`, and it does not show that
  equal classes have related elements.
- **Nested types.** `elim (p, q)` has a motive for the list of trees beside the one for
  trees, as `motive_2` of Lean's `rec`. If a type depends on its element, the equation at a
  node with an unknown list is no conversion here.
- **Opaque proofs.** Keep the lemmas opaque. With all proofs of propositions.lyr and
  quotient.lyr open, the checker runs out of fuel.
