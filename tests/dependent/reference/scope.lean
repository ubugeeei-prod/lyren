/- An intrinsically scoped syntax for the predicative fragment of chapters
   11 and 41. All variables are de Bruijn indices, with the newest at zero.
   There are no imports from the production elaborator or kernel. -/

set_option autoImplicit false

-- The generated injEq lemmas use propext. The model does not use them.
set_option genInjectivity false

namespace Lyren

inductive Level (u : Nat) where
  | zero
  | var (index : Fin u)
  | succ (base : Level u)
  | max (left right : Level u)

namespace Level

variable {u v w : Nat}

def eval (env : Fin u → Nat) : Level u → Nat
  | .zero => 0
  | .var i => env i
  | .succ l => (eval env l).succ
  | .max l r => Nat.max (eval env l) (eval env r)

def subst (σ : Fin u → Level v) : Level u → Level v
  | .zero => .zero
  | .var i => σ i
  | .succ l => .succ (subst σ l)
  | .max l r => .max (subst σ l) (subst σ r)

theorem eval_subst (env : Fin v → Nat) (σ : Fin u → Level v) (l : Level u) :
    eval env (subst σ l) = eval (fun i => eval env (σ i)) l := by
  induction l with
  | zero | var => rfl
  | succ _ ih => exact congrArg Nat.succ ih
  | max _ _ ih jh => exact congr (congrArg Nat.max ih) jh

def Equal (l r : Level u) : Prop := ∀ env, eval env l = eval env r

theorem equal_subst {l r : Level u} (eq : Equal l r) (σ : Fin u → Level v) :
    Equal (subst σ l) (subst σ r) := by
  intro env
  rw [eval_subst, eval_subst]
  exact eq _

theorem subst_id (l : Level u) : subst var l = l := by
  induction l with
  | zero | var => rfl
  | succ _ ih => exact congrArg succ ih
  | max a b ih jh =>
    change max (subst var a) (subst var b) = max a b
    rw [ih, jh]

theorem subst_comp (σ : Fin u → Level v) (τ : Fin v → Level w) (l : Level u) :
    subst τ (subst σ l) = subst (fun i => subst τ (σ i)) l := by
  induction l with
  | zero | var => rfl
  | succ _ ih => exact congrArg succ ih
  | max _ _ ih jh => exact congr (congrArg max ih) jh

end Level

/- The three indices count schema variables, dimensions and term variables.
   The dimension context stays fixed throughout the path-free fragment.
   A motive binds its scrutinee. A successor branch binds the predecessor
   and then the induction hypothesis. -/
inductive Term (u d : Nat) : Nat → Type where
  | var {n} (index : Fin n) : Term u d n
  | universe_at {n} (level : Level u) : Term u d n
  | pi {n} (domain : Term u d n) (fiber : Term u d (n + 1)) : Term u d n
  | sigma {n} (domain : Term u d n) (fiber : Term u d (n + 1)) : Term u d n
  | lam {n} (body : Term u d (n + 1)) : Term u d n
  | app {n} (fn arg : Term u d n) : Term u d n
  | pair {n} (fst snd : Term u d n) : Term u d n
  | fst {n} (pair : Term u d n) : Term u d n
  | snd {n} (pair : Term u d n) : Term u d n
  | nat {n} : Term u d n
  | zero {n} : Term u d n
  | succ {n} (pred : Term u d n) : Term u d n
  | nat_rec {n} (motive : Term u d (n + 1)) (base : Term u d n)
      (step : Term u d (n + 2)) (arg : Term u d n) : Term u d n
  | bool {n} : Term u d n
  | bit {n} (value : Bool) : Term u d n
  | bool_rec {n} (motive : Term u d (n + 1)) (no yes arg : Term u d n) : Term u d n
  | empty {n} : Term u d n
  | abort {n} (target arg : Term u d n) : Term u d n

namespace Term

variable {u v w d n m k : Nat}

-- Construct zero directly. The modular numeral instance for Fin and
-- Fin.cases both depend on propositional extensionality in this toolchain.
def newest : Fin (n + 1) := ⟨0, Nat.zero_lt_succ n⟩

@[elab_as_elim] def split_index {motive : Fin (n + 1) → Sort _}
    (zero : motive newest) (succ : ∀ j : Fin n, motive j.succ) :
    ∀ i : Fin (n + 1), motive i
  | ⟨0, _⟩ => zero
  | ⟨j + 1, h⟩ => succ ⟨j, Nat.lt_of_succ_lt_succ h⟩

abbrev Ren (n m : Nat) := Fin n → Fin m

def lift_ren (ρ : Ren n m) : Ren (n + 1) (m + 1) :=
  split_index newest (fun i => (ρ i).succ)

def rename {n m : Nat} (ρ : Ren n m) : Term u d n → Term u d m
  | .var i => .var (ρ i)
  | .universe_at l => .universe_at l
  | .pi a b => .pi (rename ρ a) (rename (lift_ren ρ) b)
  | .sigma a b => .sigma (rename ρ a) (rename (lift_ren ρ) b)
  | .lam b => .lam (rename (lift_ren ρ) b)
  | .app f a => .app (rename ρ f) (rename ρ a)
  | .pair a b => .pair (rename ρ a) (rename ρ b)
  | .fst a => .fst (rename ρ a)
  | .snd a => .snd (rename ρ a)
  | .nat => .nat
  | .zero => .zero
  | .succ a => .succ (rename ρ a)
  | .nat_rec p z s a =>
    .nat_rec (rename (lift_ren ρ) p) (rename ρ z)
      (rename (lift_ren (lift_ren ρ)) s) (rename ρ a)
  | .bool => .bool
  | .bit b => .bit b
  | .bool_rec p f t a =>
    .bool_rec (rename (lift_ren ρ) p) (rename ρ f) (rename ρ t) (rename ρ a)
  | .empty => .empty
  | .abort a b => .abort (rename ρ a) (rename ρ b)

def weaken (t : Term u d n) : Term u d (n + 1) := rename Fin.succ t

abbrev Sub (u d n m : Nat) := Fin n → Term u d m

def lift_sub (σ : Sub u d n m) : Sub u d (n + 1) (m + 1) :=
  split_index (.var newest) (fun i => weaken (σ i))

def subst {n m : Nat} (δ : Fin u → Level v) (σ : Sub v d n m) : Term u d n → Term v d m
  | .var i => σ i
  | .universe_at l => .universe_at (Level.subst δ l)
  | .pi a b => .pi (subst δ σ a) (subst δ (lift_sub σ) b)
  | .sigma a b => .sigma (subst δ σ a) (subst δ (lift_sub σ) b)
  | .lam b => .lam (subst δ (lift_sub σ) b)
  | .app f a => .app (subst δ σ f) (subst δ σ a)
  | .pair a b => .pair (subst δ σ a) (subst δ σ b)
  | .fst a => .fst (subst δ σ a)
  | .snd a => .snd (subst δ σ a)
  | .nat => .nat
  | .zero => .zero
  | .succ a => .succ (subst δ σ a)
  | .nat_rec p z s a =>
    .nat_rec (subst δ (lift_sub σ) p) (subst δ σ z)
      (subst δ (lift_sub (lift_sub σ)) s) (subst δ σ a)
  | .bool => .bool
  | .bit b => .bit b
  | .bool_rec p f t a =>
    .bool_rec (subst δ (lift_sub σ) p) (subst δ σ f) (subst δ σ t) (subst δ σ a)
  | .empty => .empty
  | .abort a b => .abort (subst δ σ a) (subst δ σ b)

/- Pointwise premises keep all four composition laws independent of
   function extensionality. Lifting the premise once handles the motive,
   and lifting it twice handles the induction step. -/

private theorem lift_ren_comp {ρ : Ren n m} {τ : Ren m k} {θ : Ren n k}
    (h : ∀ i, τ (ρ i) = θ i) :
    ∀ i, lift_ren τ (lift_ren ρ i) = lift_ren θ i := by
  intro i
  cases i using split_index with
  | zero => rfl
  | succ j => exact congrArg Fin.succ (h j)

theorem rename_comp (t : Term u d n) {ρ : Ren n m} {τ : Ren m k} {θ : Ren n k}
    (h : ∀ i, τ (ρ i) = θ i) : rename τ (rename ρ t) = rename θ t := by
  induction t generalizing m k <;> dsimp only [rename] <;> try rfl
  case var => exact congrArg var (h _)
  all_goals
    congr 1 <;> apply_assumption <;> first
      | exact h
      | exact lift_ren_comp h
      | exact lift_ren_comp (lift_ren_comp h)

private theorem lift_sub_ren {ρ : Ren n m} {τ : Sub v d m k} {θ : Sub v d n k}
    (h : ∀ i, τ (ρ i) = θ i) :
    ∀ i, lift_sub τ (lift_ren ρ i) = lift_sub θ i := by
  intro i
  cases i using split_index with
  | zero => rfl
  | succ j => exact congrArg weaken (h j)

theorem subst_rename (δ : Fin u → Level v) (t : Term u d n)
    {ρ : Ren n m} {τ : Sub v d m k} {θ : Sub v d n k}
    (h : ∀ i, τ (ρ i) = θ i) : subst δ τ (rename ρ t) = subst δ θ t := by
  induction t generalizing m k <;> dsimp only [rename, subst] <;> try rfl
  case var => exact h _
  all_goals
    congr 1 <;> apply_assumption <;> first
      | exact h
      | exact lift_sub_ren h
      | exact lift_sub_ren (lift_sub_ren h)

theorem rename_weaken (ρ : Ren n m) (t : Term u d n) :
    rename (lift_ren ρ) (weaken t) = weaken (rename ρ t) := by
  apply Eq.trans (b := rename (fun i => (ρ i).succ) t)
  · exact rename_comp (ρ := Fin.succ) (τ := lift_ren ρ) t (fun _ => rfl)
  · exact (rename_comp (ρ := ρ) (τ := Fin.succ) t (fun _ => rfl)).symm

private theorem lift_ren_sub {σ : Sub v d n m} {τ : Ren m k} {θ : Sub v d n k}
    (h : ∀ i, rename τ (σ i) = θ i) :
    ∀ i, rename (lift_ren τ) (lift_sub σ i) = lift_sub θ i := by
  intro i
  cases i using split_index with
  | zero => rfl
  | succ j =>
    change rename (lift_ren τ) (weaken (σ j)) = weaken (θ j)
    rw [← h]
    exact rename_weaken τ (σ j)

theorem rename_subst (δ : Fin u → Level v) (t : Term u d n)
    {σ : Sub v d n m} {τ : Ren m k} {θ : Sub v d n k}
    (h : ∀ i, rename τ (σ i) = θ i) : rename τ (subst δ σ t) = subst δ θ t := by
  induction t generalizing m k <;> dsimp only [rename, subst] <;> try rfl
  case var => exact h _
  all_goals
    congr 1 <;> apply_assumption <;> first
      | exact h
      | exact lift_ren_sub h
      | exact lift_ren_sub (lift_ren_sub h)

theorem subst_weaken (δ : Fin u → Level v) (σ : Sub v d n m) (t : Term u d n) :
    subst δ (lift_sub σ) (weaken t) = weaken (subst δ σ t) := by
  apply Eq.trans (b := subst δ (fun i => weaken (σ i)) t)
  · exact subst_rename δ t (ρ := Fin.succ) (τ := lift_sub σ) (fun _ => rfl)
  · exact (rename_subst δ t (σ := σ) (τ := Fin.succ) (fun _ => rfl)).symm

private theorem lift_sub_comp (ε : Fin v → Level w)
    {σ : Sub v d n m} {τ : Sub w d m k} {θ : Sub w d n k}
    (h : ∀ i, subst ε τ (σ i) = θ i) :
    ∀ i, subst ε (lift_sub τ) (lift_sub σ i) = lift_sub θ i := by
  intro i
  cases i using split_index with
  | zero => rfl
  | succ j =>
    change subst ε (lift_sub τ) (weaken (σ j)) = weaken (θ j)
    rw [← h]
    exact subst_weaken ε τ (σ j)

theorem subst_comp (δ : Fin u → Level v) (ε : Fin v → Level w) (t : Term u d n)
    {σ : Sub v d n m} {τ : Sub w d m k} {θ : Sub w d n k}
    (h : ∀ i, subst ε τ (σ i) = θ i) :
    subst ε τ (subst δ σ t) = subst (fun i => Level.subst ε (δ i)) θ t := by
  induction t generalizing m k <;> dsimp only [subst] <;> try rfl
  case universe_at => exact congrArg universe_at (Level.subst_comp _ _ _)
  case var => exact h _
  all_goals
    congr 1 <;> apply_assumption <;> first
      | exact h
      | exact lift_sub_comp ε h
      | exact lift_sub_comp ε (lift_sub_comp ε h)

private theorem lift_ren_id {ρ : Ren n n} (h : ∀ i, ρ i = i) :
    ∀ i, lift_ren ρ i = i := by
  intro i
  cases i using split_index with
  | zero => rfl
  | succ j => exact congrArg Fin.succ (h j)

theorem rename_id (t : Term u d n) {ρ : Ren n n} (h : ∀ i, ρ i = i) :
    rename ρ t = t := by
  induction t <;> dsimp only [rename] <;> try rfl
  case var => exact congrArg var (h _)
  all_goals
    congr 1 <;> apply_assumption <;> first
      | exact h
      | exact lift_ren_id h
      | exact lift_ren_id (lift_ren_id h)

private theorem lift_sub_id {σ : Sub u d n n} (h : ∀ i, σ i = var i) :
    ∀ i, lift_sub σ i = var i := by
  intro i
  cases i using split_index with
  | zero => rfl
  | succ j => exact congrArg weaken (h j)

theorem subst_id (t : Term u d n) {σ : Sub u d n n} (h : ∀ i, σ i = var i) :
    subst Level.var σ t = t := by
  induction t <;> dsimp only [subst] <;> try rfl
  case universe_at => exact congrArg universe_at (Level.subst_id _)
  case var => exact h _
  all_goals
    congr 1 <;> apply_assumption <;> first
      | exact h
      | exact lift_sub_id h
      | exact lift_sub_id (lift_sub_id h)

def instantiate (body : Term u d (n + 1)) (arg : Term u d n) : Term u d n :=
  subst Level.var (split_index arg var) body

theorem instantiate_weaken (t arg : Term u d n) :
    instantiate (weaken t) arg = t := by
  unfold instantiate weaken
  exact (subst_rename Level.var t (θ := var) (ρ := Fin.succ)
    (τ := split_index arg var) (fun _ => rfl)).trans (subst_id t (fun _ => rfl))

-- Replacing the free variable must skip the inner lambda's own variable.
theorem instantiate_under_lam (t : Term u d n) :
    instantiate (.lam (.pair (.var newest) (.var (Fin.succ newest)))) t =
      .lam (.pair (.var newest) (weaken t)) := by rfl

-- The free variable in the successor branch crosses both local binders.
theorem instantiate_under_step (arg : Term u d n) :
    lift_sub (lift_sub (split_index arg var)) newest.succ.succ =
      weaken (weaken arg) := by rfl

-- The result type of an application substitutes its argument into the fiber.
theorem rename_instantiate (ρ : Ren n m) (body : Term u d (n + 1)) (a : Term u d n) :
    rename ρ (instantiate body a) =
      instantiate (rename (lift_ren ρ) body) (rename ρ a) := by
  unfold instantiate
  apply Eq.trans (b := subst Level.var
    (split_index (rename ρ a) (fun i => var (ρ i))) body)
  · apply rename_subst
    intro i
    cases i using split_index <;> rfl
  · symm
    apply subst_rename
    intro i
    cases i using split_index <;> rfl

-- Composing an arbitrary level map with the identity on the left only
-- gives pointwise equality. Insert an identity term substitution on the
-- right to obtain the same composite map without function extensionality.
theorem subst_before (δ : Fin u → Level v) (t : Term u d n)
    {k : Nat} {σ : Sub v d n k} {τ : Sub v d k m} {θ : Sub v d n m}
    (h : ∀ i, subst Level.var τ (σ i) = θ i) :
    subst Level.var τ (subst δ σ t) = subst δ θ t := by
  rw [subst_comp δ Level.var t h]
  have id_image (i) : subst Level.var var (θ i) = θ i :=
    subst_id _ (fun _ => rfl)
  rw [← subst_comp δ Level.var t id_image]
  exact subst_id _ (fun _ => rfl)

theorem subst_instantiate (δ : Fin u → Level v) (σ : Sub v d n m)
    (p : Term u d (n + 1)) (a : Term u d n) :
    subst δ σ (instantiate p a) =
      instantiate (subst δ (lift_sub σ) p) (subst δ σ a) := by
  unfold instantiate
  apply Eq.trans (b := subst δ (split_index (subst δ σ a) σ) p)
  · apply subst_comp Level.var δ
    intro i
    cases i using split_index <;> rfl
  · symm
    apply subst_before
    intro i
    cases i using split_index with
    | zero => rfl
    | succ j => exact instantiate_weaken (σ j) (subst δ σ a)

-- In Γ, k : Nat, ih : P k the result is P (succ k). First replace k
-- in the motive, then shift the result past the induction hypothesis.
def advance : Sub u d (n + 1) (n + 1) :=
  split_index (.succ (.var newest)) (fun i => .var i.succ)

def step_type (p : Term u d (n + 1)) : Term u d (n + 2) :=
  weaken (subst Level.var advance p)

theorem rename_step (ρ : Ren n m) (p : Term u d (n + 1)) :
    rename (lift_ren (lift_ren ρ)) (step_type p) =
      step_type (rename (lift_ren ρ) p) := by
  unfold step_type
  rw [rename_weaken]
  apply congrArg weaken
  apply Eq.trans (b := subst Level.var (fun i => advance (lift_ren ρ i)) p)
  · apply rename_subst
    intro i
    cases i using split_index <;> rfl
  · exact (subst_rename Level.var p (ρ := lift_ren ρ) (τ := advance)
      (fun _ => rfl)).symm

theorem subst_step (δ : Fin u → Level v) (σ : Sub v d n m)
    (p : Term u d (n + 1)) :
    subst δ (lift_sub (lift_sub σ)) (step_type p) =
      step_type (subst δ (lift_sub σ) p) := by
  unfold step_type
  rw [subst_weaken]
  apply congrArg weaken
  apply Eq.trans (b := subst δ (fun i => subst δ (lift_sub σ) (advance i)) p)
  · apply subst_comp Level.var δ
    intro i
    rfl
  · symm
    apply subst_before
    intro i
    cases i using split_index with
    | zero => rfl
    | succ j =>
      change subst Level.var advance (weaken (σ j)) = weaken (σ j)
      unfold weaken
      rw [subst_rename Level.var (σ j) (ρ := Fin.succ) (τ := advance)
        (θ := fun i => var i.succ) (fun _ => rfl)]
      exact (rename_subst Level.var (σ j) (σ := var) (τ := Fin.succ)
        (fun _ => rfl)).symm.trans (congrArg weaken (subst_id _ (fun _ => rfl)))

def levels (δ : Fin u → Level v) (t : Term u d n) : Term v d n :=
  subst δ var t

theorem levels_rename (δ : Fin u → Level v) (ρ : Ren n m) (t : Term u d n) :
    levels δ (rename ρ t) = rename ρ (levels δ t) := by
  unfold levels
  apply Eq.trans (b := subst δ (fun i => var (ρ i)) t)
  · exact subst_rename δ t (fun _ => rfl)
  · exact (rename_subst δ t (σ := var) (τ := ρ)
      (θ := fun i => var (ρ i)) (fun _ => rfl)).symm

end Term

/- A telescope stores each type in the scope *before* its variable.
   Looking through an extension shifts the selected type into the current
   context, even when the variable is the newest one. -/
inductive Context (u d : Nat) : Nat → Type where
  | empty : Context u d 0
  | extend {n} (prior : Context u d n) (ty : Term u d n) : Context u d (n + 1)

namespace Context

open Term

variable {u v d n m k : Nat}

def lookup {n : Nat} : Context u d n → Fin n → Term u d n
  | .empty, ⟨i, h⟩ => False.elim (Nat.not_lt_zero i h)
  | .extend Γ a, i =>
    split_index (motive := fun _ => Term u d _) a.weaken
      (fun j => (lookup Γ j).weaken) i

def Preserves (Γ : Context u d n) (Δ : Context u d m) (ρ : Ren n m) : Prop :=
  ∀ i, rename ρ (Γ.lookup i) = Δ.lookup (ρ i)

theorem identity (Γ : Context u d n) : Preserves Γ Γ id := by
  intro i
  exact rename_id _ (fun _ => rfl)

theorem weakening (Γ : Context u d n) (a : Term u d n) :
    Preserves Γ (Γ.extend a) Fin.succ := by
  intro i
  rfl

theorem compose {Γ : Context u d n} {Δ : Context u d m} {Ξ : Context u d k}
    {ρ : Ren n m} {τ : Ren m k} (f : Preserves Γ Δ ρ) (g : Preserves Δ Ξ τ) :
    Preserves Γ Ξ (fun i => τ (ρ i)) := by
  intro i
  rw [← rename_comp (ρ := ρ) (τ := τ) _ (fun _ => rfl), f, g]

theorem extend_renaming {Γ : Context u d n} {Δ : Context u d m}
    {ρ : Ren n m} (h : Preserves Γ Δ ρ) (a : Term u d n) :
    Preserves (Γ.extend a) (Δ.extend (rename ρ a)) (lift_ren ρ) := by
  intro i
  cases i using split_index with
  | zero => exact rename_weaken ρ a
  | succ j =>
    change rename (lift_ren ρ) (Γ.lookup j).weaken = (Δ.lookup (ρ j)).weaken
    rw [rename_weaken, h]

def levels (δ : Fin u → Level v) {n : Nat} : Context u d n → Context v d n
  | .empty => .empty
  | .extend Γ a => .extend (levels δ Γ) (Term.levels δ a)

theorem lookup_levels (δ : Fin u → Level v) (Γ : Context u d n) (i : Fin n) :
    (Γ.levels δ).lookup i = Term.levels δ (Γ.lookup i) := by
  induction Γ with
  | empty => exact False.elim (Nat.not_lt_zero i.val i.isLt)
  | extend Γ a ih =>
    cases i using split_index with
    | zero => exact (levels_rename δ Fin.succ a).symm
    | succ j =>
      change ((Γ.levels δ).lookup j).weaken = Term.levels δ (Γ.lookup j).weaken
      rw [ih]
      exact (levels_rename δ Fin.succ _).symm

theorem preserve_levels {Γ : Context u d n} {Δ : Context u d m}
    {ρ : Ren n m} (h : Preserves Γ Δ ρ) (δ : Fin u → Level v) :
    Preserves (Γ.levels δ) (Δ.levels δ) ρ := by
  intro i
  rw [lookup_levels, lookup_levels, ← levels_rename, h]

end Context

#print axioms Term.split_index
#print axioms Term.lift_ren
#print axioms Term.lift_sub
#print axioms Level.subst_id
#print axioms Level.eval_subst
#print axioms Level.subst_comp
#print axioms Level.equal_subst
#print axioms Term.rename
#print axioms Term.subst
#print axioms Term.rename_id
#print axioms Term.subst_id
#print axioms Term.instantiate_weaken
#print axioms Term.instantiate_under_lam
#print axioms Term.instantiate_under_step
#print axioms Term.rename_comp
#print axioms Term.subst_rename
#print axioms Term.rename_subst
#print axioms Term.subst_comp
#print axioms Term.rename_weaken
#print axioms Term.rename_instantiate
#print axioms Term.subst_weaken
#print axioms Term.subst_before
#print axioms Term.subst_instantiate
#print axioms Term.rename_step
#print axioms Term.subst_step
#print axioms Term.levels_rename
#print axioms Context.identity
#print axioms Context.weakening
#print axioms Context.compose
#print axioms Context.extend_renaming
#print axioms Context.lookup_levels
#print axioms Context.preserve_levels

end Lyren
