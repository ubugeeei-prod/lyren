import scope

/- Exact typing for the predicative fragment. A derivation records the
   universe chosen by each formation rule. There is no subtyping rule. -/
set_option autoImplicit false

namespace Lyren

open Term

inductive Derives {u d : Nat} :
    {n : Nat} → Context u d n → Term u d n → Term u d n → Prop where
  | var {n} {Γ : Context u d n} (i : Fin n) :
      Derives Γ (.var i) (Γ.lookup i)
  | universe_rule {n} {Γ : Context u d n} (l : Level u) :
      Derives Γ (.universe_at l) (.universe_at (.succ l))
  | pi {n} {Γ : Context u d n} {a b l k} :
      Derives Γ a (.universe_at l) →
      Derives (Γ.extend a) b (.universe_at k) →
      Derives Γ (.pi a b) (.universe_at (.max l k))
  | sigma {n} {Γ : Context u d n} {a b l k} :
      Derives Γ a (.universe_at l) →
      Derives (Γ.extend a) b (.universe_at k) →
      Derives Γ (.sigma a b) (.universe_at (.max l k))
  | lam {n} {Γ : Context u d n} {a b t l k} :
      Derives Γ a (.universe_at l) →
      Derives (Γ.extend a) b (.universe_at k) →
      Derives (Γ.extend a) t b →
      Derives Γ (.lam t) (.pi a b)
  | app {n} {Γ : Context u d n} {a b f x} :
      Derives Γ f (.pi a b) → Derives Γ x a →
      Derives Γ (.app f x) (instantiate b x)
  | pair {n} {Γ : Context u d n} {a b x y l k} :
      Derives Γ a (.universe_at l) →
      Derives (Γ.extend a) b (.universe_at k) →
      Derives Γ x a → Derives Γ y (instantiate b x) →
      Derives Γ (.pair x y) (.sigma a b)
  | fst {n} {Γ : Context u d n} {p a b} :
      Derives Γ p (.sigma a b) → Derives Γ (.fst p) a
  | snd {n} {Γ : Context u d n} {p a b} :
      Derives Γ p (.sigma a b) → Derives Γ (.snd p) (instantiate b (.fst p))
  | nat {n} {Γ : Context u d n} : Derives Γ .nat (.universe_at .zero)
  | zero {n} {Γ : Context u d n} : Derives Γ .zero .nat
  | succ {n} {Γ : Context u d n} {x} : Derives Γ x .nat → Derives Γ (.succ x) .nat
  | nat_rec {n} {Γ : Context u d n} {p z s x l} :
      Derives (Γ.extend .nat) p (.universe_at l) →
      Derives Γ z (instantiate p .zero) →
      Derives ((Γ.extend .nat).extend p) s (step_type p) →
      Derives Γ x .nat → Derives Γ (.nat_rec p z s x) (instantiate p x)
  | bool {n} {Γ : Context u d n} : Derives Γ .bool (.universe_at .zero)
  | bit {n} {Γ : Context u d n} (v : Bool) : Derives Γ (.bit v) .bool
  | bool_rec {n} {Γ : Context u d n} {p f t x l} :
      Derives (Γ.extend .bool) p (.universe_at l) →
      Derives Γ f (instantiate p (.bit false)) →
      Derives Γ t (instantiate p (.bit true)) →
      Derives Γ x .bool → Derives Γ (.bool_rec p f t x) (instantiate p x)
  | empty {n} {Γ : Context u d n} : Derives Γ .empty (.universe_at .zero)
  | abort {n} {Γ : Context u d n} {a x l} :
      Derives Γ a (.universe_at l) → Derives Γ x .empty → Derives Γ (.abort a x) a

inductive WellFormed {u d : Nat} : {n : Nat} → Context u d n → Prop where
  | empty : WellFormed (.empty : Context u d 0)
  | extend {n} {Γ : Context u d n} {a l} :
      WellFormed Γ → Derives Γ a (.universe_at l) → WellFormed (Γ.extend a)

namespace Derives

variable {u d n m : Nat} {Γ : Context u d n} {Δ : Context u d m}
variable {a t : Term u d n}

theorem rename_terms (typing : Derives Γ t a) {ρ : Ren n m} (h : Γ.Preserves Δ ρ) :
    Derives Δ (rename ρ t) (rename ρ a) := by
  induction typing generalizing m <;> dsimp only [rename]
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

theorem weakening (typing : Derives Γ t a) (b : Term u d n) :
    Derives (Γ.extend b) t.weaken a.weaken :=
  typing.rename_terms (Γ.weakening b)

end Derives

variable {u v d n m : Nat} {Γ : Context u d n} {Δ : Context v d m}

theorem WellFormed.lookup (wf : WellFormed Γ) (i : Fin n) :
    ∃ l, Derives Γ (Γ.lookup i) (.universe_at l) := by
  induction wf with
  | empty => exact False.elim (Nat.not_lt_zero i.val i.isLt)
  | extend prior formed ih =>
    cases i using split_index with
    | zero => exact ⟨_, formed.weakening _⟩
    | succ j =>
      obtain ⟨l, t⟩ := ih j
      exact ⟨l, t.weakening _⟩

def TypedSub (Γ : Context u d n) (Δ : Context v d m)
    (δ : Fin u → Level v) (σ : Sub v d n m) : Prop :=
  ∀ i, Derives Δ (σ i) (subst δ σ (Γ.lookup i))

variable {δ : Fin u → Level v} {σ : Sub v d n m}

theorem TypedSub.extend (h : TypedSub Γ Δ δ σ) (a : Term u d n) :
    TypedSub (Γ.extend a) (Δ.extend (subst δ σ a)) δ (lift_sub σ) := by
  intro i
  cases i using split_index with
  | zero =>
    change Derives _ (.var newest) (subst δ (lift_sub σ) (weaken a))
    rw [subst_weaken]
    exact .var _
  | succ j =>
    change Derives _ (weaken (σ j)) (subst δ (lift_sub σ) (weaken (Γ.lookup j)))
    rw [subst_weaken]
    exact (h j).weakening _

theorem Derives.substitution {t a : Term u d n}
    (typing : Derives Γ t a) (h : TypedSub Γ Δ δ σ) :
    Derives Δ (subst δ σ t) (subst δ σ a) := by
  induction typing generalizing m <;> dsimp only [subst]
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

-- Discharge the newest hypothesis. The type of every outer variable
-- was weakened at lookup, so instantiation restores its original type.
theorem Derives.instantiate_body {a x : Term u d n} {t b : Term u d (n + 1)}
    (body : Derives (Γ.extend a) t b) (arg : Derives Γ x a) :
    Derives Γ (instantiate t x) (instantiate b x) := by
  apply body.substitution
  intro i
  cases i using split_index with
  | zero =>
    change Derives Γ x (instantiate (weaken a) x)
    rw [instantiate_weaken]
    exact arg
  | succ j =>
    change Derives Γ (.var j) (instantiate (weaken (Γ.lookup j)) x)
    rw [instantiate_weaken]
    exact .var _

theorem Derives.levels {t a : Term u d n} (typing : Derives Γ t a)
    (ε : Fin u → Level v) :
    Derives (Γ.levels ε) (t.levels ε) (a.levels ε) := by
  apply typing.substitution
  intro i
  change Derives _ (.var i) (Term.levels ε (Γ.lookup i))
  rw [← Context.lookup_levels]
  exact .var _

theorem WellFormed.levels (wf : WellFormed Γ) (ε : Fin u → Level v) :
    WellFormed (Γ.levels ε) := by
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
theorem Derives.identity (Γ : Context u d n) (l : Level u) :
    Derives (Γ.extend (.universe_at l)) (.lam (.var newest))
      (.pi (.var newest) (.var newest.succ)) :=
  .lam (.var newest) (.var newest.succ) (.var newest)

theorem Derives.no_cumulativity (Γ : Context u d n) (l : Level u) :
    ¬ Derives Γ .nat (.universe_at (.succ l)) := by
  intro h
  cases h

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
