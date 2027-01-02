;; A socket owns a block of lookup_room. Its two events start at 0 and 16.
;; Leave both lookup tags (12 and 28) clear for sync_lookup.wat.
;; The socket is at 32, its streams at 36 and 40, the flag for those
;; streams at 44 and the pending byte count at 48. Zero is a valid
;; resource handle. Scratch results at 32 are private to a single call.
(module
  (import "x" "m" (memory 1))
  (import "x" "a" (func $alloc (param i32 i32 i32 i32) (result i32)))
  (import "x" "f" (func $free (param i32)))
  (import "x" "w" (func $watch (param i32 i32) (result i32)))
  (import "x" "c" (func $cancel (param i32)))
  (import "x" "n" (func $network (result i32)))
  (import "x" "d" (func $drop (param i32)))
  (import "x" "r" (func $read (param i32 i32 i32) (result i32)))
  (import "x" "v" (func $write (param i32 i32 i32) (result i32)))
  (import "x" "b" (func $block (param i32)))
  (import "x" "p" (func $unwatch (param i32)))
  (import "x" "A" (func $create (param i32 i32)))
  (import "x" "B" (func $bind
    (param i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32)))
  (import "x" "C" (func $bound (param i32 i32)))
  (import "x" "D" (func $connect
    (param i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32 i32)))
  (import "x" "E" (func $connected (param i32 i32)))
  (import "x" "F" (func $listen (param i32 i32)))
  (import "x" "G" (func $listening (param i32 i32)))
  (import "x" "H" (func $accept (param i32 i32)))
  (import "x" "I" (func $local (param i32 i32)))
  (import "x" "J" (func $subscribe (param i32) (result i32)))
  (import "x" "K" (func $input (param i32) (result i32)))
  (import "x" "L" (func $output (param i32) (result i32)))
  (import "x" "M" (func $check (param i32 i32)))
  (import "x" "N" (func $flush (param i32 i32)))
  (import "x" "O" (func $close (param i32)))
  (import "x" "P" (func $end_input (param i32)))
  (import "x" "Q" (func $end_output (param i32)))
  (import "x" "R" (func $error (param i32)))

  (func $reason (param $where i32) (result i32)
    (local $n i32)
    (if (i32.eqz (i32.load8_u (i32.const 32))) (then (return (i32.const 0))))
    (local.set $n (i32.load8_u (local.get $where)))
    (if (i32.eq (local.get $n) (i32.const 1)) (then (return (i32.const -13))))
    (if (i32.eq (local.get $n) (i32.const 3)) (then (return (i32.const -22))))
    (if (i32.eq (local.get $n) (i32.const 8)) (then (return (i32.const -11))))
    (if (i32.eq (local.get $n) (i32.const 12)) (then (return (i32.const -98))))
    (if (i32.eq (local.get $n) (i32.const 14)) (then (return (i32.const -111))))
    (i32.const -5))

  (func $new (param $s i32) (result i32)
    (local $at i32)
    (local.set $at (call $alloc (i32.const 0) (i32.const 0) (i32.const 4) (i32.const 52)))
    (memory.fill (local.get $at) (i32.const 0) (i32.const 52))
    (i32.store offset=32 (local.get $at) (local.get $s))
    (local.get $at))

  (func $open (param $at i32) (param $from i32) (result i32)
    (memory.copy (i32.add (local.get $at) (i32.const 36)) (local.get $from) (i32.const 8))
    (i32.store offset=44 (local.get $at) (i32.const 1))
    (local.get $at))

  (func $end (export ":") (param $at i32)
    (call $cancel (local.get $at))
    (call $cancel (i32.add (local.get $at) (i32.const 16)))
    (if (i32.load offset=44 (local.get $at)) (then
      (call $end_input (i32.load offset=36 (local.get $at)))
      (call $end_output (i32.load offset=40 (local.get $at)))))
    (call $close (i32.load offset=32 (local.get $at)))
    (call $free (local.get $at)))

  ;; The language opens a listener synchronously. Only finish-bind
  ;; and finish-listen can ask it to try again here.
  (func $finish (param $s i32) (param $listening i32) (result i32)
    (local $why i32) (local $h i32)
    (loop
      (if (local.get $listening)
        (then (call $listening (local.get $s) (i32.const 32)))
        (else (call $bound (local.get $s) (i32.const 32))))
      (local.set $why (call $reason (i32.const 33)))
      (if (i32.eq (local.get $why) (i32.const -11)) (then
        (local.set $h (call $subscribe (local.get $s)))
        (call $block (local.get $h))
        (call $unwatch (local.get $h))
        (br 1))))
    (local.get $why))

  (func $start (param $kind i32) (param $family i32) (param $port i32)
    (param $a i32) (param $b i32) (param $c i32) (param $d i32) (param $e i32)
    (param $f i32) (param $g i32) (param $h i32) (param $i i32) (result i32)
    (local $s i32) (local $net i32) (local $why i32)
    (call $create (local.get $family) (i32.const 32))
    (if (local.tee $why (call $reason (i32.const 36))) (then (return (local.get $why))))
    (local.set $s (i32.load (i32.const 36)))
    (local.set $net (call $network))
    (if (local.get $kind)
      (then
        (call $connect (local.get $s) (local.get $net) (local.get $family) (local.get $port)
          (local.get $a) (local.get $b) (local.get $c) (local.get $d) (local.get $e)
          (local.get $f) (local.get $g) (local.get $h) (local.get $i)
          (i32.const 0) (i32.const 32)))
      (else
        (call $bind (local.get $s) (local.get $net) (local.get $family) (local.get $port)
          (local.get $a) (local.get $b) (local.get $c) (local.get $d) (local.get $e)
          (local.get $f) (local.get $g) (local.get $h) (local.get $i)
          (i32.const 0) (i32.const 32))))
    (call $drop (local.get $net))
    (local.set $why (call $reason (i32.const 33)))
    (if (i32.eqz (i32.or (local.get $kind) (local.get $why))) (then
      (local.set $why (call $finish (local.get $s) (i32.const 0)))
      (if (i32.eqz (local.get $why)) (then
        (call $listen (local.get $s) (i32.const 32))
        (local.set $why (call $reason (i32.const 33)))
        (if (i32.eqz (local.get $why)) (then
          (local.set $why (call $finish (local.get $s) (i32.const 1)))))))))
    (if (local.get $why) (then
      (call $close (local.get $s))
      (return (local.get $why))))
    (call $new (local.get $s)))

  (func $four (param $kind i32) (param $port i32) (param $host i32) (result i32)
    (call $start (local.get $kind) (i32.const 0) (local.get $port)
      (i32.and (local.get $host) (i32.const 255))
      (i32.and (i32.shr_u (local.get $host) (i32.const 8)) (i32.const 255))
      (i32.and (i32.shr_u (local.get $host) (i32.const 16)) (i32.const 255))
      (i32.shr_u (local.get $host) (i32.const 24))
      (i32.const 0) (i32.const 0) (i32.const 0) (i32.const 0) (i32.const 0)))

  (func (export "0") (param $port i32) (param $host i32) (result i32)
    (call $four (i32.const 0) (local.get $port) (local.get $host)))

  (func (export "1") (param $port i32) (param $host i32) (result i32)
    (call $four (i32.const 1) (local.get $port) (local.get $host)))

  (func (export ";") (param $kind i32) (param $port i32)
    (param $a i32) (param $b i32) (param $c i32) (param $d i32) (result i32)
    (call $start (local.get $kind) (i32.const 1) (local.get $port) (i32.const 0)
      (i32.and (local.get $a) (i32.const 65535)) (i32.shr_u (local.get $a) (i32.const 16))
      (i32.and (local.get $b) (i32.const 65535)) (i32.shr_u (local.get $b) (i32.const 16))
      (i32.and (local.get $c) (i32.const 65535)) (i32.shr_u (local.get $c) (i32.const 16))
      (i32.and (local.get $d) (i32.const 65535)) (i32.shr_u (local.get $d) (i32.const 16))))

  (func (export "2") (param $at i32) (result i32)
    (local $why i32)
    (call $connected (i32.load offset=32 (local.get $at)) (i32.const 32))
    (local.set $why (call $reason (i32.const 36)))
    (if (i32.eqz (local.get $why)) (then (return (call $open (local.get $at) (i32.const 36)))))
    (if (i32.ne (local.get $why) (i32.const -11)) (then (call $end (local.get $at))))
    (local.get $why))

  (func (export "3") (param $at i32) (result i32)
    (local $why i32)
    (call $accept (i32.load offset=32 (local.get $at)) (i32.const 32))
    (if (local.tee $why (call $reason (i32.const 36))) (then (return (local.get $why))))
    (call $open (call $new (i32.load (i32.const 36))) (i32.const 40)))

  (func (export "4") (param $at i32) (param $to i32) (param $n i32) (result i32)
    (call $read (i32.load offset=36 (local.get $at)) (local.get $to) (local.get $n)))

  (func $failed (param $p i32) (result i32)
    (if (i32.load8_u (local.get $p)) (then (return (i32.const -32))))
    (call $error (i32.load offset=4 (local.get $p)))
    (i32.const -5))

  ;; Check for room without sending. The result in scratch is still
  ;; available to the writer when the status is zero.
  (func $writable (param $out i32) (result i32)
    (call $check (local.get $out) (i32.const 32))
    (if (i32.load8_u (i32.const 32)) (then
      (return (call $failed (i32.const 40)))))
    (select (i32.const -11) (i32.const 0) (i64.eqz (i64.load (i32.const 40)))))

  (func $take (param $at i32) (result i32)
    (i32.load offset=48 (local.get $at))
    (i32.store offset=48 (local.get $at) (i32.const 0)))

  ;; Flush only requests delivery. Closing the stream can wait for the
  ;; peer to read, and that peer may be a sibling in the same command.
  ;; Yield until check-write reports room again. Return the saved count
  ;; on resumption without issuing the same write twice.
  (func (export "5") (param $at i32) (param $from i32) (param $n i32) (result i32)
    (local $out i32) (local $room i32)
    (if (i32.eqz (local.get $n)) (then (return (i32.const 0))))
    (local.set $out (i32.load offset=40 (local.get $at)))
    (loop $check-room (result i32)
      (if (local.tee $room (call $writable (local.get $out))) (then
        (if (i32.ne (local.get $room) (i32.const -11)) (then
          (drop (call $take (local.get $at)))))
        (return (local.get $room))))
      (if (local.tee $room (call $take (local.get $at))) (then (return (local.get $room))))
      (if (i32.eqz (i32.load (i32.const 44))) (then
        (local.set $room (i32.load (i32.const 40)))
        (if (i32.lt_u (local.get $room) (local.get $n))
          (then (local.set $n (local.get $room))))))
      (local.set $n (call $write (local.get $out) (local.get $from) (local.get $n)))
      (if (i32.lt_s (local.get $n) (i32.const 0)) (then (return (local.get $n))))
      (call $flush (local.get $out) (i32.const 32))
      (if (i32.load8_u (i32.const 32)) (then (return (call $failed (i32.const 36)))))
      (i32.store offset=48 (local.get $at) (local.get $n))
      (br $check-room)))

  (func (export "6") (param $at i32) (result i32)
    (local $why i32)
    (call $local (i32.load offset=32 (local.get $at)) (i32.const 32))
    (if (local.tee $why (call $reason (i32.const 36))) (then (return (local.get $why))))
    (i32.load16_u (i32.const 40)))

  ;; Share one event among tasks waiting for the same end. Once it has
  ;; come, the first answer is 0, as the operation can go on then.
  (func (export "7") (param $at i32) (param $which i32) (result i32)
    (local $event i32) (local $h i32)
    ;; Before yielding, a concurrent writer takes its own count (3).
    ;; On resumption it checks the flush without writing again (4).
    (if (i32.eq (local.get $which) (i32.const 3))
      (then (return (call $take (local.get $at)))))
    (if (i32.eq (local.get $which) (i32.const 4))
      (then (return (call $writable (i32.load offset=40 (local.get $at))))))
    (local.set $event (local.get $at))
    (if (i32.eq (local.get $which) (i32.const 1)) (then
      (local.set $event (i32.add (local.get $at) (i32.const 16)))))
    (local.set $h (i32.load offset=4 (local.get $event)))
    (if (i32.eq (local.get $h) (i32.const 1)) (then
      (i32.store offset=4 (local.get $event) (i32.const 0))
      (return (i32.const 0))))
    (if (local.get $h) (then (return (local.get $event))))
    (if (i32.load offset=44 (local.get $at))
      (then
        (if (local.get $which)
          (then (local.set $h (call $output (i32.load offset=40 (local.get $at)))))
          (else (local.set $h (call $input (i32.load offset=36 (local.get $at)))))))
      (else (local.set $h (call $subscribe (i32.load offset=32 (local.get $at))))))
    (call $watch (local.get $event) (local.get $h)))

  (func (export "8") (param $at i32) (param $which i32)
    (if (i32.eq (local.get $which) (i32.const 1))
      (then (drop (call $take (local.get $at)))))
    (if (i32.eq (local.get $which) (i32.const 2)) (then
      (call $end (local.get $at))
      (return)))
    (call $cancel (i32.add (local.get $at) (i32.shl (local.get $which) (i32.const 4))))))
