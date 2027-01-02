;; Two components of Lyren around a border: asks.lyr of tests/compiler/wasm/world calls the functions
;; that gives.lyr has. world_tests.lyr puts both at the line with the dots.
(component
  (type $fields (record (field "x" f64) (field "y" f64)))
  (import "point" (type $point (eq $fields)))
  ...
  (instance $given (instantiate $gives (with "point" (type $point))))
  (instance $asked
    (instantiate $asks
      (with "point" (type $point))
      (with "next-of" (func $given "next-of"))
      (with "name-of" (func $given "name-of"))
      (with "move-all" (func $given "move-all"))
      (with "half-of" (func $given "half-of"))
      (with "kept" (func $given "kept"))))
  (export "twice" (func $asked "twice"))
  (export "framed" (func $asked "framed"))
  (export "moved" (func $asked "moved"))
  (export "halves" (func $asked "halves"))
  (export "same" (func $asked "same"))
  (export "often" (func $asked "often")))
