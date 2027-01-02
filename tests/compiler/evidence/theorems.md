# False claims behind the theorems

[theorems.lyr](theorems.lyr), [power_theorems.lyr](power_theorems.lyr) and
[path_theorems.lyr](path_theorems.lyr) check the
[theorems](../../dependent/theorems/README.md), each in one unit with its
dependencies. Both lists and trees import the same
[sequence](../../dependent/theorems/sequence.lyr) module.

For ordinary checks above 65,535 bytes the suite first checks the shared modules.
It gives [request K](../../../lyren/compiler/dependent/modules.md#checked-once)
only the prefix already checked, through its last module header. Both the
last proof and the false claim remain outside that prefix.
`prefix_cases` checks both sides of the terminating LF, a count past
the input, malformed digits and a count that would wrap onto a real
boundary. The next file can neither extend the header path nor supply
a header under a longer name. A false opaque proof still fails at its body.

For the [locks](../../dependent/theorems/locks.lyr) the suite checks
`lock_rules` from scratch. Each check after that uses only the modules
that passed the previous one. The [false claim](../../dependent/theorems/reject/locks.lyr)
must reach `writer_excludes` and report E38 on the last line.

The `all locks` row checks every body again with request L and an empty
policy. This leaves room for the shared modules to grow beyond the fresh D
limit [reported in #8952](https://github.com/lyren-lang/lyren/issues/8952).
To test that limit independently, `prefix_cases` pads a two-module example
to 65,535 bytes. The last proof passes, a false proof of the same length
gets E38 at the final `refl`, and one extra space gives E39 at byte 65,535.

The [audit and export](../../../lyren/compiler/dependent/modules.md#audit-request)
requests check a fresh unit through an axiom near the end of a 1,048,575-byte
payload. The report and export require the exact grant. A checked prefix,
an extra byte and malformed counts fail. The [CLI tests](../../../lyren/build/tests/export.lyr)
export both `menger` and `dilworth` with their imports.

A claim from [reject](../../dependent/theorems/reject/) then goes behind the unit and
must fail in its last line:

| Source | Observation |
| --- | --- |
| `reject/logic` | E38 at a path between functions that agree at one input |
| `reject/group` | E38 at the law of an inverse with its factors in the same order |
| `reject/eckmann_hilton` | E38 at a path between two operations with units that need not interchange |
| `reject/fixed_points` | E38 at rounds that stop before round h, although a chain of h + 1 elements needs h of them |
| `reject/abstraction` | E38 at the transfer of a least fixed point without a monotone concretization |
| `reject/parity` | E38 at a counter that never reaches 4, although the analysis tells only that it reaches no odd number |
| `reject/rewriting` | E38 at confluence from joined single steps alone, although a term may then have two normal forms |
| `reject/hoare` | E38 at the rule for assignments forwards, although from x = 1 the assignment x := 0 ends where 0 = 1 would hold |
| `reject/small_steps` | E38 at `cycles s` for steps of the loop whose test always passes to skip, although its three steps come back to the loop and no steps reach skip (`never_stops`) |
| `reject/octets` | E38 at the type of the raw literal 256 given the derivation for the wrapped result 0 |
| `reject/type_safety` | E38 at types kept by a step back, although `if true then 0 else false` steps to 0, which is a number, and has no type (`not_expanded`) |
| `reject/simply_typed` | E38 at progress for a term with free variables, although the variable 0 has the type Bool where the context gives it Bool and is stuck (`free`) |
| `reject/lwe` | E38 at the ciphertext of 0 from the first and the last sample of the noisy key as one of 0, although their errors 9 and 9 add up to 18, which is above 10 (`noisy`) |
| `reject/combinators` | E38 at `refl` for a count of 0 of the variable 0 in [1] (0 1), although bracket abstraction removes only the variable it abstracts, so 0 occurs there once (`fresh`) |
| `reject/lambda` | E38 at `refl` for the free variable 0 put into λ. 1 as λ. 0, although a substitution under a binder shifts what it puts there, so it gives λ. 1 and captures no variable (`up`) |
| `reject/normalization` | E38 at `t_k` for K with the type a -> b -> b, although K x y steps to x, so K has the type a -> b -> a (`k_at`) |
| `reject/undecidable` | E38 at `lies d b a` when the claim asks for b but `lies` gives d t b a. A constant false function selects a, which need not convert to b |
| `reject/clocks` | E38 at `refl` for a count of 1 of the events of process 0 in the stamp of event 2, although no message goes from process 0 to process 1, so that stamp counts none (`sample_concurrent`) |
| `reject/peterson` | E38 at `refl` for the state that traps `polite` after a fifth step of Peterson's algorithm, although the turn is at process 0 there, so it enters (`still` holds only for `polite`) |
| `reject/crdt` | E38 at a replica above another one as if it were where the other one is, although a counter that got no state is below one that got a state |
| `reject/bisimulation` | E38 at `refl` for coffee from the way to tea_only, the move after the coin that no bisimulation of the two vending machines can match |
| `reject/hennessy_milner` | E38 at the formula of both drinks after the coin for the second machine, although it chooses the drink when it takes the coin (`eager_not`) |
| `reject/shatter` | E38 at a set that a family shatters as if it were one of its sets, although the intervals of three points shatter their two ends |
| `reject/sauer_shelah` | E38 at the bound for d as if it held for families that shatter sets of d + 1 points, although the intervals of three points are seven |
| `reject/primes` | E38 at a prime below each number |
| `reject/pigeonhole` | E38 at two numbers with one image under a function between sets that may have the same size |
| `reject/irrational` | E38 at √2 without the condition that the denominator is at least 1 |
| `reject/hall` | E38 at a matching if all rows together have enough neighbors, but not each set of them |
| `reject/regular` | E38 at the edge from each worker i to job i, although of two workers 0 accepts only job 1 and 1 only job 0 |
| `reject/konig` | E38 at a least cover with members on one side only |
| `reject/menger` | E38 at a least set between a and b without a member of a |
| `reject/dilworth` | E38 at one chain less than there are tasks without an order |
| `reject/vertex_cover` | E38 at a greedy cover no larger than any other, although the pass puts both ends of one edge in |
| `reject/gallai` | E38 at a perfect matching from each edge cover, although a path on three vertices needs both its edges in a cover and a matching has only one of them |
| `reject/intervals` | E38 at a greedy choice as large as any intervals that do not overlap, without the order of their finish |
| `reject/partitioning` | E38 at greedy rooms no more than run at the start of any interval, without the order of the starts, although the four intervals of a path in another order get a third room |
| `reject/paths` | E38 at fewer than n - 1 steps for each simple walk on n vertices, although the walk 0, 1 up to n - 1 has n - 1 steps |
| `reject/bellman_ford` | E38 at the ends of all walks from s after n - 2 rounds, although the walk 0, 1 up to n - 1 needs n - 1 |
| `reject/floyd_warshall` | E38 at what round n - 1 knows of each way on n vertices, although the way from 0 over 2 to 1 has a vertex between that is not below 2 |
| `reject/sets` | E38 when the decision that x equals itself is used to prove x equals any y |
| `reject/max_flow` | E38 at a flow that crosses each cut only once, so that nothing comes back over it |
| `reject/schedule` | E38 at a plan for one worker with no more rounds than a longest chain has tasks |
| `reject/colouring` | E38 at greedy colours below d where no vertex has more than d earlier neighbours, although the vertex 0 gets the colour 0 |
| `reject/warshall` | E38 at l rounds for each walk of l + 1 steps, although a walk may pass vertices whose numbers are l or more |
| `reject/two_sat` | E38 at no assignment for a literal that leads to its negation only one way, although x false satisfies the clause not x or not x |
| `reject/shannon` | E38 at the bound without a key, although a scheme without keys is correct and perfect for any number of messages |
| `reject/hamming` | E38 at the Singleton bound for symbols of any size, although the words 0 and 1 are 1 apart in 1 place and 1 ^ 1 is 1 |
| `reject/cycles` | E38 at a meeting of the tortoise and the hare before n steps, although they meet first after n where f adds 1 modulo n |
| `reject/winternitz` | E38 at a forgery that breaks the hash without the bound on the checksum, although with no digits of the checksum the raised signature of 0 signs 1 where h adds 1 |
| `reject/erdos_szekeres` | E38 at a rise of more than r or a fall of more than s among r * s numbers, although 2, 3, 0, 1 has no three that rise or fall |
| `reject/ackermann` | E38 at one row of ack above each primitive recursive function and the sum of its arguments, although row 2 of ack is primitive recursive and stays below no row up to 2 |
| `reject/sorting` | E38 at one result of insertion sort and merge sort for each total and transitive comparison, although with a comparison that ties all numbers merge sort gives 0, 2, 1 for 0, 1, 2 and insertion sort keeps it |
| `reject/tournament` | E38 at a ranking in order for any results, although without results the ranking of 2 players is 0 and 1, and 0 did not beat 1 |
| `reject/union_find` | E38 at n vertices that need n edges if edges join them, although the three edges from i to i + 1 join the four vertices below 4 |
| `reject/nfa` | E38 at sets of the subset construction that never have more members below n than the set at the start, although a move from 0 to each state takes {0} to {0, 1} |
| `reject/forests` | E38 at a forest whose edges join n vertices and that has n edges, although the three edges from i to i + 1 join the four vertices below 4 |
| `reject/rabin` | E38 at two roots of each square modulo any n, although 2 and 5 have the square 4 modulo 21 and are neither equal nor opposite |
| `reject/shortest` | E38 at A* with any expectation, also one that a step can lower by more than it costs |
| `reject/paxos` | E38 at one value for all if a proposal needs only half of the computers and a value the other half |
| `reject/paxos_progress` | E38 at a new round that ends although one promise is missing |
| `reject/byzantine` | E38 at an honest replica in two quorums of two out of three replicas with one faulty one |
| `reject/stable` | E38 at pairs that no receiver likes as much as a proposer who wants it more, also if it likes two the same |
| `reject/spanning` | E38 at the cut property for chosen edges of which one may cross the cut, so that e can take its place |
| `reject/kruskal` | E38 at `refl` for a kept tree of price 2 on the triangle whose edge of price 2 comes first, although the algorithm keeps that edge and the next one, which cost 3 |
| `reject/prim` | E38 at `refl` for a tree of price 2 on the triangle with the prices 3, 1 and 2, although the algorithm keeps the edges of price 1 and 2, which cost 3 |
| `reject/handshake` | E38 at the degrees of a graph as many as its edges, although each edge gives both of its ends a neighbour |
| `reject/cut_rank` | E38 at each rank kept by a divisible error, although 0 differs by 2 from the matrix with the entry 2 |
| `reject/mantel` | E38 at the bound for each simple graph, although the complete graph on 3 vertices has 3 edges and 4 * 3 is more than 3 * 3 |
| `reject/ramsey` | E38 at a triangle of one colour on five vertices, although the sides of a pentagon in red and its diagonals in blue have none |
| `reject/feistel` | E38 at the test of two rounds for three rounds, although with the identity, no bits and the identity the left halves of all bits and of none are the same |
| `reject/modes` | E38 at the repetition of ECB for CBC, although the identity as cipher turns two blocks of all bits into two different ones |
| `reject/garbled` | E38 at `refl` for half gates whose row of the garbler lacks the colour of the second input times the offset, as if they still gave the label of x and y, although with a second input of the colour on they give off for on and on (`broken`) |
| `reject/bipartite` | E38 at the colours by parity for each graph with walks from one vertex, although a triangle has none |
| `reject/eulerian` | E38 at an even degree at each vertex for each walk along each edge once, although the walk along the edge of two vertices has two ends of degree 1 |
| `reject/regex` | E38 at the derivative that keeps the words of its expression, although it drops their first character |
| `reject/arden` | E38 at `least` for the words of every language in a* b, where a is the empty word and b has no word, although least gives only a* b in every language and a* b has no word |
| `reject/automata` | E38 at a pumped word for each accepted one, although the empty word has no part with a character |
| `reject/brackets` | E38 at no automaton that accepts each word of n of each bracket, although one that accepts each word does |
| `reject/nerode` | E38 at a state for each of k different words, although the five words of up to four zeros are different and last_two accepts its words with four states |
| `reject/locks` | E38 at a reader that has the lock alone, although only a writer does |
| `reject/counts` | E38 at a value that lives for a worker without a handle |
| `reject/deadlock` | E38 at `left_first n` for philosophers in a row in a deadlock, although in a row of one the philosopher waits for fork 1, which nobody holds, and the fork on the left first is in order in each row (`row_ordered`) |
| `reject/two_phase` | E38 at `a` for lock points at the first times of the transactions that give a lock back early, although transaction 0 holds item 1 at time 3 only (`early_unserializable`) |
| `reject/chinese` | E38 at a number with two given remainders for divisors that may have a common factor |
| `reject/factors` | E38 at a permutation of any two lists with one product, whose numbers need not be prime |
| `reject/fermat` | E38 at a ^ p = a modulo p for a p that is at least 2 but need not be prime |
| `reject/rsa` | E38 at a key of RSA for any two primes, which may be the same one |
| `reject/blind` | E38 at the signature of the blinded message for that of the message itself |
| `reject/oblivious` | E38 at the message that the receiver opens for the x of the request, claimed for the reply for y |
| `reject/totient` | E38 at the power totient n of a, which is 1 modulo n only for an a without a common factor with n |
| `reject/faults` | E38 at a split of n from a signature with both halves wrong, although modulo 6 with e = d = 1 the wrong signature 1 of 2 differs from 2 by a multiple of neither 2 nor 3 |
| `reject/hastad` | E38 at the cube of a message below two moduli as if it were below their product, although the cube 74088 of 42 exceeds 55 * 391 = 21505 |
| `reject/lucas` | E38 at a prime n + 1 with one power n that is 1, without the condition about n / q |
| `reject/roots` | E38 at a primitive root for any number, which may be no prime |
| `reject/certificates` | E38 at a certificate used to prove primality of the next number |
| `reject/squares` | E38 at the criterion of Euler for any odd modulus, although 8 has the power 4 equal to 1 modulo 9 and is no square |
| `reject/miller_rabin` | E38 at the power d alone, although modulo 5 the power 1 of 2 is 2 and only its square is -1 |
| `reject/korselt` | E38 at the test of Fermat for each base of a Carmichael number, although 3 shares the factor 3 with 561 and its power 560 is not 1 modulo 561 |
| `reject/carmichael` | E38 at two primes p ≤ q that fail the criterion for p * q, although 1 divides 2 * 2 - 1 and only the square rules 2 * 2 out |
| `reject/goldwasser_micali` | E38 at a ciphertext of 1 for the product of two ciphertexts of 1, although -1 * -1 is 1 |
| `reject/blum` | E38 at one square root that is a square modulo a product of any two odd primes, although modulo 15 both 4 and 1 are squares with the square 1 |
| `reject/poker` | E38 at the card for each number and not only each below p, although with p = 5 and the key 1 and 1 the number 7 comes back as 2 |
| `reject/gauss` | E38 at a square for an odd count, although 2 leaves 2 modulo 3, which is above 1, and is no square modulo 3 |
| `reject/two_square` | E38 at a square 2 modulo a prime that leaves 3 modulo 8, although 2 leaves 2 modulo 3, where 1 * 1 and 2 * 2 leave 1 |
| `reject/eisenstein` | E38 at an even sum of the quotients alone, although for p = 3 and a = 5 it is 1 |
| `reject/reciprocity` | E38 at the law of p that leaves 1 over 4 for two primes that leave 3, although 7 is a square modulo 3 and 3 none modulo 7 |
| `reject/reed_solomon` | E38 at one message for a word with one error more than the code corrects |
| `reject/universal` | E38 at no key at all under which a forged message with one block passes, although `one_block` gives one |
| `reject/shamir` | E38 at one polynomial for fewer shares than it has coefficients |
| `reject/kzg` | E38 at `opens n t k c z` for the proof at z opened at z + 1, although the quotient by x - z fits z alone, and for x * x modulo 7 with t = 3 the proof 4 for 1 does not open at 2 |
| `reject/sumcheck` | E38 at `near_self 4 5` for lines of the cheat and of the true sums that meet at 2 modulo 5, although 1 + 2 * 2 is 5 and 3 * 2 is 6 |
| `reject/ntt` | E38 at `refl` for the round trip with 16 at 2 as a multiple of 17, as if it gave the spike at 0 back, although the square of 16 is 1 modulo 17, so 16 is no principal root of order 4 and the value there is 218959117, one more than `17 * 12879948` (`recovered`) |
| `reject/inner_product` | E38 at `refl` for the halved vectors as a commitment to the new P of the verifier itself, although with the challenge 2 and its inverse 9 modulo 17 they commit to `18 * P` and the cross terms, `17 * P = 9384` more (`folded`) |
| `reject/bls` | E38 at `forged n p k y (rogue n k y)` for the signature that y gives as a proof of possession for the rogue key, although it passes for the sum of both keys, and for the key 3 and y = 5 modulo 11 the proof `37 * 5` fails (`rogue_example`) |
| `reject/boneh_franklin` | E38 at `decrypts 10 tag 3 4 7 5` for the key of identity 5 on a ciphertext for identity 4, although modulo 11 the key 21 turns 7 and 131 into 6, not 5 |
| `reject/aggregation` | E38 at `recovered n m s x y h` for the masked inputs of those who stay after a dropout as a sum of their inputs, although they are off by the masks shared with the user who dropped out, and for the inputs 3 and 4 modulo 11 they give 3 in place of 7 (`three`) |
| `reject/schnorr` | E38 at the exponent of the other base for who opens a commitment to two messages |
| `reject/chaum_pedersen` | E38 at the checked share from one answer, although modulo 8 the wrong share 1 of g = 3 answers the challenge 1 after the first messages 3 and 1 |
| `reject/or_proofs` | E38 at the logarithm of y from two answers, although modulo 8 who has the logarithm of w = 1 answers two challenges with the same part for y = 3 |
| `reject/ring` | E38 at the signature of member j for a ring of j + u members, which stops one member short of the ring of j + 1 + u members that passes |
| `reject/feldman` | E38 at the value of the polynomial for a share that passes when g may be 1, although with g = 1 a wrong share passes |
| `reject/pedersen_vss` | E38 at the committed polynomial for each polynomial that fits pairs that pass, although modulo 7 the forged pair 1, 1 at 1 and the honest pair at 2 pass and fit the line 1 (`not_bound`) |
| `reject/threshold` | E38 at the weights of the holders at 1 and 2 for the holders at 1 and 3, although modulo 11 they turn the values at 1 and 3 into `12 * c 0 + 32 * c 1`, which is `c 0 + 10 * c 1` and not `c 0` |
| `reject/pohlig_hellman` | E38 at a logarithm of y from a logarithm in one part, although modulo 7 the logarithm 1 of `5 ^ 3` to the base `3 ^ 3` has `3 ^ 1` = 3, not 5 (`not_enough`) |
| `reject/baby_giant` | E38 at the logarithm `i * m + j` from a match, although modulo 7 the match i = 2, j = 1 of `3 ^ 6` and `5 * 3` gives `3 ^ 7`, which leaves 3, not 5 (`not_plus`) |
| `reject/p_minus_one` | E38 at a gcd below n from the prime k + 1 alone, although with a = 2 and m = 4 the gcd of `2 ^ 4 - 1` and 15 is 15 itself (`whole`) |
| `reject/fiat_shamir` | E38 at a square root of v from one answer, although modulo 77 the answer 45 to the commitment 25 and the challenge 1 passes with v = 4 and `45 * 45` leaves 23, not 4 (`not_alone`) |
| `reject/guillou_quisquater` | E38 at a root of v of the degree e from one answer, although modulo 55 the answer 6 to the commitment 27 and the challenge 1 passes with e = 3 and v = 8 and `6 ^ 3` leaves 51, not 8 (`not_alone`) |
| `reject/isomorphism` | E38 at a relabelling of g onto h from one answer for h, although the line relabelled by the turn has the answer turn (`guessed`) and no relabelling takes the triangle onto the line (`not_isomorphic`) |
| `reject/beaver` | E38 at the shares of `c + d * b + e * a` without `d * e` as shares of the product, although for three parties modulo 11 they share 0 in place of 3 (`short`) |
| `reject/compiler` | E38 at the code with the operands in the other order as code that pushes the value, although 3 - 1 comes out as 1 - 3, which is 0 (`swapped_difference`, `swapped_wrong`) |
| `reject/elgamal` | E38 at decryption for any g, although modulo 5 the power 1 of 2 is not 1 and the decryption of 1 is 2 |
| `reject/dsa` | E38 at a signature of one hash that verifies each other hash, although modulo 23 with q = 11 the signature (5, 6) of 9 does not verify 8 |
| `reject/paillier` | E38 at a product of two ciphertexts that encrypts the product of their messages, although with n = 3 the ciphertext of 1 is 4 and 4 * 4 leaves 7 modulo 9, the ciphertext of 2 |
| `reject/lame` | E38 at four steps of Euclid's algorithm for each decimal digit, although 144 and 89 take 10 steps and 89 has two digits |
| `reject/bezout` | E38 at an inverse modulo n for each positive number, although 4 has none modulo 6 |
| `reject/periods` | E38 at the period gcd p q of Fine and Wilf with one letter fewer, although aabaa has the periods 3 and 4 on 5 letters but not 1 |
| `reject/borders` | E38 at the step of Knuth, Morris and Pratt without the chain of borders, although b follows the border aa of aabaa and differs from its last a, and aa is a border of aabaaa |
| `reject/montgomery` | E38 at REDC below n without the last subtraction, although with r = 4, n = 3 and k = 1 it takes 11 to 5 |
| `reject/common_modulus` | E38 at coefficients with `e * x = f * y + 1` for any two exponents, although 3 and 9 have none |
| `reject/exponentiation` | E38 at a time of square and multiply that tells nothing of the digits, although for 5 it takes 5 products and for 7 it takes 6 |
| `reject/merkle` | E38 at one tree for each root, although the hash of an entry may be the hash of a pair |
| `reject/wilson` | E38 at the claim that each n + 1 divides n! + 1, also if it is no prime |
| `reject/propositions` | E38 at `refl` for any two paths with the same ends |
| `reject/yoneda` | E38 at an arrow from y to x for each transformation of the arrows into x to those into y |
| `reject/monads` | E38 at `refl` for a second program that starts with the state from before the first one |
| `reject/free_objects` | E38 at the same free object for two left adjoints, which give isomorphic ones |
| `reject/adjunctions` | E38 at `refl` for the monad of the outer adjunction in place of that of the composite |
| `reject/limits` | E38 at a left adjoint that keeps a terminal object, although the free monoid on one element is the numbers |
| `reject/lawvere` | E38 at a contradiction from an interpreter and a diagonal program that gives no more than the interpreter, although in the language whose programs all give 0 the program 0 is both |
| `reject/lists` | E38 at parts whose results are joined in the other order by an operation that may not commute |
| `reject/eilenberg_moore` | E38 at `refl` for the law for flatten of taking the first list, at a list whose first list is empty, although flatten gives the list of y alone and the first lists give the empty list (`first_not`) |
| `reject/cayley` | E38 at `reversing_is` for reverse with an accumulator that puts the accumulator in front of the reversed list, where it goes after it |
| `reject/algebras` | E38 at the fold for each arrow from an initial algebra, also one that does not keep the maps |
| `reject/folds` | E38 at fusion for any function after foldr, also one that does not turn the steps into each other |
| `reject/streams` | E38 at `map_iterate` for the stream of iterate from the same start, although map moves each value one step on |
| `reject/lawful_monads` | E38 at `put_put` for two writes in the other order, although the second write wins |
| `reject/lenses` | E38 at `put_put` for the lens that counts the writes that change the view, although this lens satisfies `get_put` |
| `reject/transformers` | E38 at `bind_pure` at each state for a StateT bind that runs the rest from the first state, which forgets each write |
| `reject/handlers` | E38 at `refl` for a write and a read after it against the write and its value in the free monad, which only a handler of the state identifies |
| `reject/distributive` | E38 at `refl` for a swap of option over lists that sends none to no results, which breaks the law for the pure of lists |
| `reject/applicatives` | E38 at `commuting` for every monoid, although functions under composition are collected in the order of the effects |
| `reject/traversals` | E38 at `counted` for a traversal that collects 2 for each element, which gives twice the length |
| `reject/excluded_middle` | E38 at a proof by contradiction for a type that is no proposition |
| `reject/bernstein` | E38 at a bijection between two sets that have any functions to each other |
| `reject/small` | E38 at the intersection of a set of sets in the universe of these sets |
| `reject/quotient` | E38 at `refl` for the classes of two related elements |
| `reject/trees` | E38 at `refl` for the claim that each map leaves a tree as it is |
| `reject/lift` | E37 at the proof that the identity respects every relation |
