;; Two components of Lyren: waits.lyr of tests/compiler/wasm/world waits for two calls of sleeps.lyr at
;; once. world_tests.lyr puts the two sources at the line with the dots.
(component
  (type $clock
    (instance
      (type (func (result u64)))
      (export "now" (func (type 0)))
      (type (func async (param "when" u64)))
      (export "wait-until" (func (type 1)))))
  (import "wasi:clocks/monotonic-clock@0.3.0" (instance $time (type $clock)))
  ...
  (instance $one
    (instantiate $sleeps (with "wasi:clocks/monotonic-clock@0.3.0" (instance $time))))
  (instance $waiting
    (instantiate $waits
      (with "wasi:clocks/monotonic-clock@0.3.0" (instance $time))
      (with "slow" (func $one "slow"))
      (with "other" (func $one "slow"))))
  (export "alone" (func $waiting "alone"))
  (export "both" (func $waiting "both"))
  (export "first" (func $waiting "first"))
  (export "limited" (func $waiting "limited")))
