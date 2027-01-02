import equations

/- Typing for the predicative fragment. A derivation records the
   universe chosen by each formation rule. There is no subtyping rule. -/
set_option autoImplicit false

namespace Lyren

open Term

inductive Rules where
  | exact_types
  | conversion

inductive Derives (mode : Rules) {u d : Nat} :
    {n : Nat} → Context u d n → Term u d n → Term u d n → Prop where
  | var {n} {Γ : Context u d n} (i : Fin n) :
      Derives mode Γ (.var i) (Γ.lookup i)
  | universe_rule {n} {Γ : Context u d n} (l : Level u) :
      Derives mode Γ (.universe_at l) (.universe_at (.succ l))
  | pi {n} {Γ : Context u d n} {a b l k} :
      Derives mode Γ a (.universe_at l) →
      Derives mode (Γ.extend a) b (.universe_at k) →
      Derives mode Γ (.pi a b) (.universe_at (.max l k))
  | sigma {n} {Γ : Context u d n} {a b l k} :
      Derives mode Γ a (.universe_at l) →
      Derives mode (Γ.extend a) b (.universe_at k) →
      Derives mode Γ (.sigma a b) (.universe_at (.max l k))
  | lam {n} {Γ : Context u d n} {a b t l k} :
      Derives mode Γ a (.universe_at l) →
      Derives mode (Γ.extend a) b (.universe_at k) →
      Derives mode (Γ.extend a) t b →
      Derives mode Γ (.lam t) (.pi a b)
  | app {n} {Γ : Context u d n} {a b f x} :
      Derives mode Γ f (.pi a b) → Derives mode Γ x a →
      Derives mode Γ (.app f x) (instantiate b x)
  | pair {n} {Γ : Context u d n} {a b x y l k} :
      Derives mode Γ a (.universe_at l) →
      Derives mode (Γ.extend a) b (.universe_at k) →
      Derives mode Γ x a → Derives mode Γ y (instantiate b x) →
      Derives mode Γ (.pair x y) (.sigma a b)
  | fst {n} {Γ : Context u d n} {p a b} :
      Derives mode Γ p (.sigma a b) → Derives mode Γ (.fst p) a
  | snd {n} {Γ : Context u d n} {p a b} :
      Derives mode Γ p (.sigma a b) → Derives mode Γ (.snd p) (instantiate b (.fst p))
  | nat {n} {Γ : Context u d n} : Derives mode Γ .nat (.universe_at .zero)
  | zero {n} {Γ : Context u d n} : Derives mode Γ .zero .nat
  | succ {n} {Γ : Context u d n} {x} :
      Derives mode Γ x .nat → Derives mode Γ (.succ x) .nat
  | nat_rec {n} {Γ : Context u d n} {p z s x l} :
      Derives mode (Γ.extend .nat) p (.universe_at l) →
      Derives mode Γ z (instantiate p .zero) →
      Derives mode ((Γ.extend .nat).extend p) s (step_type p) →
      Derives mode Γ x .nat → Derives mode Γ (.nat_rec p z s x) (instantiate p x)
  | bool {n} {Γ : Context u d n} : Derives mode Γ .bool (.universe_at .zero)
  | bit {n} {Γ : Context u d n} (v : Bool) : Derives mode Γ (.bit v) .bool
  | bool_rec {n} {Γ : Context u d n} {p f t x l} :
      Derives mode (Γ.extend .bool) p (.universe_at l) →
      Derives mode Γ f (instantiate p (.bit false)) →
      Derives mode Γ t (instantiate p (.bit true)) →
      Derives mode Γ x .bool → Derives mode Γ (.bool_rec p f t x) (instantiate p x)
  | empty {n} {Γ : Context u d n} : Derives mode Γ .empty (.universe_at .zero)
  | abort {n} {Γ : Context u d n} {a x l} :
      Derives mode Γ a (.universe_at l) → Derives mode Γ x .empty →
      Derives mode Γ (.abort a x) a
  | convert {n} {Γ : Context u d n} {a b t l} :
      mode = .conversion →
      Derives mode Γ t a →
      Derives mode Γ a (.universe_at l) → Derives mode Γ b (.universe_at l) →
      Equation a b → Derives mode Γ t b

inductive WellFormed (mode : Rules) {u d : Nat} : {n : Nat} → Context u d n → Prop where
  | empty : WellFormed mode (.empty : Context u d 0)
  | extend {n} {Γ : Context u d n} {a l} :
      WellFormed mode Γ → Derives mode Γ a (.universe_at l) →
      WellFormed mode (Γ.extend a)

variable {mode : Rules}

namespace Derives

variable {u d n m : Nat} {Γ : Context u d n} {Δ : Context u d m}
variable {a t : Term u d n}

theorem rename_terms (typing : Derives mode Γ t a) {ρ : Ren n m} (h : Γ.Preserves Δ ρ) :
    Derives mode Δ (rename ρ t) (rename ρ a) := by
  induction typing generalizing m <;> try dsimp only [rename]
  case var i => rw [h]; exact .var _
  case universe_rule => exact .universe_rule _
  case pi _ _ f g => exact .pi (f h) (g (Context.extend_renaming h _))
  case sigma _ _ f g => exact .sigma (f h) (g (Context.extend_renaming h _))
  case lam _ _ _ f g b =>
    exact .lam (f h) (g (Context.extend_renaming h _)) (b (Context.extend_renaming h _))
  case app _ _ f x => rw [rename_instantiate]; exact .app (f h) (x h)
  case pair _ _ _ _ f g x y =>
    have hy := y h
    rw [rename_instantiate] at hy
    exact .pair (f h) (g (Context.extend_renaming h _)) (x h) hy
  case fst _ f => exact .fst (f h)
  case snd _ f => rw [rename_instantiate]; exact .snd (f h)
  case nat => exact .nat
  case zero => exact .zero
  case succ _ f => exact .succ (f h)
  case nat_rec _ _ _ _ p z s x =>
    have hp := Context.extend_renaming h .nat
    have hz := z h
    have hs := s (Context.extend_renaming hp _)
    rw [rename_step] at hs
    rw [rename_instantiate] at hz ⊢
    exact .nat_rec (p hp) hz hs (x h)
  case bool => exact .bool
  case bit => exact .bit _
  case bool_rec _ _ _ _ p f t x =>
    have hf := f h
    have ht := t h
    rw [rename_instantiate] at hf ht ⊢
    exact .bool_rec (p (Context.extend_renaming h _)) hf ht (x h)
  case empty => exact .empty
  case abort _ _ f x => exact .abort (f h) (x h)
  case convert enabled _ _ _ eq f g j =>
    exact .convert enabled (f h) (g h) (j h) (eq.rename_terms _)

theorem weakening (typing : Derives mode Γ t a) (b : Term u d n) :
    Derives mode (Γ.extend b) t.weaken a.weaken :=
  typing.rename_terms (Γ.weakening b)

end Derives

variable {u v d n m : Nat} {Γ : Context u d n} {Δ : Context v d m}

theorem WellFormed.lookup (wf : WellFormed mode Γ) (i : Fin n) :
    ∃ l, Derives mode Γ (Γ.lookup i) (.universe_at l) := by
  induction wf with
  | empty => exact False.elim (Nat.not_lt_zero i.val i.isLt)
  | extend prior formed ih =>
    cases i using split_index with
    | zero => exact ⟨_, formed.weakening _⟩
    | succ j =>
      obtain ⟨l, t⟩ := ih j
      exact ⟨l, t.weakening _⟩

def TypedSub (mode : Rules) (Γ : Context u d n) (Δ : Context v d m)
    (δ : Fin u → Level v) (σ : Sub v d n m) : Prop :=
  ∀ i, Derives mode Δ (σ i) (subst δ σ (Γ.lookup i))

variable {δ : Fin u → Level v} {σ : Sub v d n m}

theorem TypedSub.extend (h : TypedSub mode Γ Δ δ σ) (a : Term u d n) :
    TypedSub mode (Γ.extend a) (Δ.extend (subst δ σ a)) δ (lift_sub σ) := by
  intro i
  cases i using split_index with
  | zero =>
    change Derives mode _ (.var newest) (subst δ (lift_sub σ) (weaken a))
    rw [subst_weaken]
    exact .var _
  | succ j =>
    change Derives mode _ (weaken (σ j)) (subst δ (lift_sub σ) (weaken (Γ.lookup j)))
    rw [subst_weaken]
    exact (h j).weakening _

theorem Derives.substitution {t a : Term u d n}
    (typing : Derives mode Γ t a) (h : TypedSub mode Γ Δ δ σ) :
    Derives mode Δ (subst δ σ t) (subst δ σ a) := by
  induction typing generalizing m <;> try dsimp only [subst]
  case var i => exact h i
  case universe_rule => exact .universe_rule _
  case pi _ _ f g => exact .pi (f h) (g (h.extend _))
  case sigma _ _ f g => exact .sigma (f h) (g (h.extend _))
  case lam _ _ _ f g b => exact .lam (f h) (g (h.extend _)) (b (h.extend _))
  case app _ _ f x => rw [subst_instantiate]; exact .app (f h) (x h)
  case pair _ _ _ _ f g x y =>
    have hy := y h
    rw [subst_instantiate] at hy
    exact .pair (f h) (g (h.extend _)) (x h) hy
  case fst _ f => exact .fst (f h)
  case snd _ f => rw [subst_instantiate]; exact .snd (f h)
  case nat => exact .nat
  case zero => exact .zero
  case succ _ f => exact .succ (f h)
  case nat_rec _ _ _ _ p z s x =>
    have hp := h.extend .nat
    have hz := z h
    have hs := s (hp.extend _)
    rw [subst_step] at hs
    rw [subst_instantiate] at hz ⊢
    exact .nat_rec (p hp) hz hs (x h)
  case bool => exact .bool
  case bit => exact .bit _
  case bool_rec _ _ _ _ p f t x =>
    have hf := f h
    have ht := t h
    rw [subst_instantiate] at hf ht ⊢
    exact .bool_rec (p (h.extend _)) hf ht (x h)
  case empty => exact .empty
  case abort _ _ f x => exact .abort (f h) (x h)
  case convert enabled _ _ _ eq f g j =>
    exact .convert enabled (f h) (g h) (j h) (eq.substitution _ _)

-- Discharge the newest hypothesis. The type of every outer variable
-- was weakened at lookup, so instantiation restores its original type.
theorem Derives.instantiate_body {a x : Term u d n} {t b : Term u d (n + 1)}
    (body : Derives mode (Γ.extend a) t b) (arg : Derives mode Γ x a) :
    Derives mode Γ (instantiate t x) (instantiate b x) := by
  apply body.substitution
  intro i
  cases i using split_index with
  | zero =>
    change Derives mode Γ x (instantiate (weaken a) x)
    rw [instantiate_weaken]
    exact arg
  | succ j =>
    change Derives mode Γ (.var j) (instantiate (weaken (Γ.lookup j)) x)
    rw [instantiate_weaken]
    exact .var _

theorem Derives.levels {t a : Term u d n} (typing : Derives mode Γ t a)
    (ε : Fin u → Level v) :
    Derives mode (Γ.levels ε) (t.levels ε) (a.levels ε) := by
  apply typing.substitution
  intro i
  change Derives mode _ (.var i) (Term.levels ε (Γ.lookup i))
  rw [← Context.lookup_levels]
  exact .var _

theorem WellFormed.levels (wf : WellFormed mode Γ) (ε : Fin u → Level v) :
    WellFormed mode (Γ.levels ε) := by
  induction wf with
  | empty => exact .empty
  | extend _ formed ih => exact .extend ih (formed.levels ε)

-- The family, predecessor and induction hypothesis occupy distinct slots.
-- A constant motive would fail to distinguish these shifts.
theorem Term.step_family :
    step_type (.app (.var newest.succ) (.var newest) : Term u d (n + 2)) =
      .app (.var newest.succ.succ) (.succ (.var newest.succ)) := by
  rfl

-- In Γ, A : U l the identity on A has codomain A under x : A.
theorem Derives.identity (mode : Rules) (Γ : Context u d n) (l : Level u) :
    Derives mode (Γ.extend (.universe_at l)) (.lam (.var newest))
      (.pi (.var newest) (.var newest.succ)) :=
  .lam (.var newest) (.var newest.succ) (.var newest)

theorem Derives.no_cumulativity (Γ : Context u d n) (l : Level u) :
    ¬ Derives .exact_types Γ .nat (.universe_at (.succ l)) := by
  intro h
  cases h with
  | convert enabled => cases enabled

-- A raw equation only supports conversion at a checked common type.
structure Converts (Γ : Context u d n) (a b t : Term u d n) : Prop where
  left : Derives .conversion Γ a t
  right : Derives .conversion Γ b t
  equation : Equation a b

theorem Converts.substitution {a b t : Term u d n} (eq : Converts Γ a b t)
    (h : TypedSub .conversion Γ Δ δ σ) :
    Converts Δ (subst δ σ a) (subst δ σ b) (subst δ σ t) :=
  ⟨eq.left.substitution h, eq.right.substitution h, eq.equation.substitution δ σ⟩

theorem Converts.rename_terms {a b t : Term u d n} {Ω : Context u d m}
    (eq : Converts Γ a b t) {ρ : Ren n m} (h : Γ.Preserves Ω ρ) :
    Converts Ω (rename ρ a) (rename ρ b) (rename ρ t) :=
  ⟨eq.left.rename_terms h, eq.right.rename_terms h, eq.equation.rename_terms ρ⟩

theorem Converts.weakening {a b t : Term u d n}
    (eq : Converts Γ a b t) (x : Term u d n) :
    Converts (Γ.extend x) a.weaken b.weaken t.weaken :=
  eq.rename_terms (Γ.weakening x)

theorem Converts.levels {a b t : Term u d n} (eq : Converts Γ a b t)
    (ε : Fin u → Level v) :
    Converts (Γ.levels ε) (a.levels ε) (b.levels ε) (t.levels ε) :=
  ⟨eq.left.levels ε, eq.right.levels ε, eq.equation.substitution ε var⟩

-- Instantiation supplies the typing premise for the reduct of a beta step.
theorem Converts.beta {a x : Term u d n} {t b : Term u d (n + 1)} {l k : Level u}
    (dom : Derives .conversion Γ a (.universe_at l))
    (fiber : Derives .conversion (Γ.extend a) b (.universe_at k))
    (body : Derives .conversion (Γ.extend a) t b)
    (arg : Derives .conversion Γ x a) :
    Converts Γ (.app (.lam t) x) (instantiate t x) (instantiate b x) :=
  ⟨.app (.lam dom fiber body) arg, body.instantiate_body arg, .beta _ _⟩

-- A change of context preserves the type of each source variable, up to
-- checked conversion in the target. No term variables are reindexed.
inductive Change {u d : Nat} :
    {n : Nat} → Context u d n → Context u d n → Prop where
  | empty : Change (.empty : Context u d 0) .empty
  | extend {n : Nat} {Γ Δ : Context u d n} {a b l} :
      Change Γ Δ → Derives .conversion Γ a (.universe_at l) →
      Converts Δ a b (.universe_at l) → Change (Γ.extend a) (Δ.extend b)

variable {Ξ : Context u d n}

theorem Change.formed (c : Change Γ Ξ) :
    WellFormed .conversion Γ ∧ WellFormed .conversion Ξ := by
  induction c with
  | empty => exact ⟨.empty, .empty⟩
  | extend _ a eq ih => exact ⟨.extend ih.left a, .extend ih.right eq.right⟩

theorem Change.lookup (c : Change Γ Ξ) (i : Fin n) :
    Derives .conversion Ξ (.var i) (Γ.lookup i) := by
  induction c with
  | empty => exact False.elim (Nat.not_lt_zero i.val i.isLt)
  | extend _ _ eq ih =>
    cases i using split_index with
    | zero =>
      exact .convert rfl (.var newest) (eq.right.weakening _) (eq.left.weakening _)
        (eq.equation.symm.rename_terms Fin.succ)
    | succ j => exact (ih j).weakening _

theorem Change.identity_sub (c : Change Γ Ξ) :
    TypedSub .conversion Γ Ξ Level.var var := by
  intro i
  rw [subst_id _ (fun _ => rfl)]
  exact c.lookup i

theorem Derives.change_context {t a : Term u d n}
    (typing : Derives .conversion Γ t a) (c : Change Γ Ξ) :
    Derives .conversion Ξ t a := by
  have result := typing.substitution c.identity_sub
  rw [subst_id t (fun _ => rfl), subst_id a (fun _ => rfl)] at result
  exact result

theorem Converts.change_context {a b t : Term u d n} (eq : Converts Γ a b t)
    (c : Change Γ Ξ) : Converts Ξ a b t :=
  ⟨eq.left.change_context c, eq.right.change_context c, eq.equation⟩

theorem Change.identity (wf : WellFormed .conversion Γ) : Change Γ Γ := by
  induction wf with
  | empty => exact .empty
  | extend _ a ih => exact .extend ih a ⟨a, a, .refl _⟩

theorem Change.symm (c : Change Γ Ξ) : Change Ξ Γ := by
  induction c with
  | empty => exact .empty
  | extend _ a eq ih =>
    exact .extend ih eq.right ⟨eq.right.change_context ih, a, eq.equation.symm⟩

theorem Change.levels (c : Change Γ Ξ) (ε : Fin u → Level v) :
    Change (Γ.levels ε) (Ξ.levels ε) := by
  induction c with
  | empty => exact .empty
  | extend _ a eq ih =>
    exact .extend ih (a.levels ε) (eq.levels ε)

-- The types differ syntactically. The selected branch computes to Nat.
theorem Change.selected_type (wf : WellFormed .conversion Γ) :
    Change (Γ.extend .nat)
      (Γ.extend (.bool_rec (.universe_at .zero) .nat .bool (.bit false))) := by
  apply Change.extend (Change.identity wf) .nat
  exact ⟨.nat, .bool_rec (.universe_rule .zero) .nat .bool (.bit false),
    (Equation.bool_false _ _ _).symm⟩

#print axioms Change.identity
#print axioms Change.symm
#print axioms Change.levels
#print axioms Change.selected_type
#print axioms Converts
#print axioms Converts.rename_terms
#print axioms Converts.weakening
#print axioms Converts.levels
#print axioms Converts.beta
#print axioms Converts.substitution
#print axioms Change
#print axioms Change.formed
#print axioms Change.lookup
#print axioms Change.identity_sub
#print axioms Derives.change_context
#print axioms Converts.change_context

#print axioms Term.step_family
#print axioms Derives.identity
#print axioms Derives.no_cumulativity
#print axioms Derives
#print axioms WellFormed
#print axioms TypedSub
#print axioms Derives.instantiate_body
#print axioms WellFormed.lookup
#print axioms TypedSub.extend
#print axioms Derives.substitution
#print axioms Derives.levels
#print axioms WellFormed.levels
#print axioms Derives.rename_terms
#print axioms Derives.weakening

end Lyren
