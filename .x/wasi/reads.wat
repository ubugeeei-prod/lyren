;; Streams between two components of Lyren: reads.lyr of tests/compiler/wasm/world calls flows.lyr, whose
;; calls overlap. world_tests.lyr puts the two sources at the line with the dots.
(component
  (type $clock
    (instance
      (type (func (result u64)))
      (export "now" (func (type 0)))
      (type (func async (param "when" u64)))
      (export "wait-until" (func (type 1)))))
  (import "wasi:clocks/monotonic-clock@0.3.0" (instance $time (type $clock)))
  (type $problem' (variant (case "nothing") (case "wrong" u32)))
  (import "problem" (type $problem (eq $problem')))
  ...
  (instance $one
    (instantiate $flows
      (with "wasi:clocks/monotonic-clock@0.3.0" (instance $time))
      (with "problem" (type $problem))))
  (instance $reading
    (instantiate $reads
      (with "problem" (type $problem))
      (with "numbers" (func $one "numbers"))
      (with "ticks" (func $one "ticks"))
      (with "others" (func $one "ticks"))
      (with "sum" (func $one "sum"))
      (with "first" (func $one "first"))
      (with "framed" (func $one "framed"))
      (with "same" (func $one "same"))))
  (export "ends" (func $reading "ends"))
  (export "through" (func $reading "through"))
  (export "one" (func $reading "one"))
  (export "written" (func $reading "written"))
  (export "texts" (func $reading "texts"))
  (export "lists" (func $reading "lists"))
  (export "apart" (func $reading "apart"))
  (export "polled" (func $reading "polled"))
  (export "sooner" (func $reading "sooner")))
