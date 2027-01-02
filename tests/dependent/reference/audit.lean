import rules
import Lean.Util.CollectAxioms
import Lean.Elab.BuiltinEvalCommand

/- Inspect the three compiled modules from outside the model. Importing
   Lean's auditing machinery here keeps it out of the proof environment. -/

open Lean

run_cmd do
  let env ← getEnv
  let modules := [(`scope, #[]), (`equations, #[`scope]), (`rules, #[`equations])]
  for (part, expected) in modules do
    let some idx := env.getModuleIdx? part | throwError "missing module {part}"
    let data := env.header.moduleData[idx]!
    let imports := (data.imports.map (·.module)).filter (· != `Init)
    unless imports == expected do
      throwError "{part} imports {imports}, expected {expected}"
    if data.constants.isEmpty then
      throwError "empty module {part}"
    for decl in data.constants do
      let used ← collectAxioms decl.name
      unless used.isEmpty do
        throwError "{part}: {decl.name} depends on {used}"
    logInfo m!"{part}: {data.constants.size} declarations without axiom dependencies"
  logInfo "Reference dependencies checked."
