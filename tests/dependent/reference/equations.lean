import scope

/- Equations on scoped syntax for the computation fragment. A conversion
   judgment also checks both endpoints at a common type in rules.lean. -/
set_option autoImplicit false

namespace Lyren

open Term

-- First discharge the induction hypothesis in the predecessor context,
-- then the predecessor. The recursive result comes from the outer scope.
def Term.run_step {u d n : Nat} (s : Term u d (n + 2)) (k ih : Term u d n) :=
  instantiate (instantiate s (weaken ih)) k

theorem Term.run_step_order {u d n : Nat} (k ih : Term u d n) :
    run_step (.pair (.var newest.succ) (.var newest)) k ih = .pair k ih := by
  change pair k (instantiate (weaken ih) k) = pair k ih
  rw [instantiate_weaken]

inductive Equation {u d : Nat} :
    {n : Nat} → Term u d n → Term u d n → Prop where
  | refl {n} (a : Term u d n) : Equation a a
  | symm {n} {a b : Term u d n} : Equation a b → Equation b a
  | trans {n} {a b c : Term u d n} : Equation a b → Equation b c → Equation a c
  | levels {n} {l k : Level u} :
      Level.Equal l k → Equation (.universe_at (n := n) l) (.universe_at k)
  | beta {n} (t : Term u d (n + 1)) (a : Term u d n) :
      Equation (.app (.lam t) a) (instantiate t a)
  | proj_left {n} (a b : Term u d n) : Equation (.fst (.pair a b)) a
  | proj_right {n} (a b : Term u d n) : Equation (.snd (.pair a b)) b
  | nat_zero {n} (p : Term u d (n + 1)) (z : Term u d n) (s : Term u d (n + 2)) :
      Equation (.nat_rec p z s .zero) z
  | nat_succ {n} (p : Term u d (n + 1)) (z : Term u d n) (s : Term u d (n + 2))
      (k : Term u d n) :
      Equation (.nat_rec p z s (.succ k)) (run_step s k (.nat_rec p z s k))
  | bool_false {n} (p : Term u d (n + 1)) (f t : Term u d n) :
      Equation (.bool_rec p f t (.bit false)) f
  | bool_true {n} (p : Term u d (n + 1)) (f t : Term u d n) :
      Equation (.bool_rec p f t (.bit true)) t
  | pi {n} {a a' : Term u d n} {b b'} :
      Equation a a' → Equation (n := n + 1) b b' → Equation (.pi a b) (.pi a' b')
  | sigma {n} {a a' : Term u d n} {b b'} :
      Equation a a' → Equation (n := n + 1) b b' → Equation (.sigma a b) (.sigma a' b')
  | lam {n} {t t' : Term u d (n + 1)} : Equation t t' → Equation (.lam t) (.lam t')
  | app {n} {f f' a a' : Term u d n} :
      Equation f f' → Equation a a' → Equation (.app f a) (.app f' a')
  | pair {n} {x x' y y' : Term u d n} :
      Equation x x' → Equation y y' → Equation (.pair x y) (.pair x' y')
  | fst {n} {p p' : Term u d n} : Equation p p' → Equation (.fst p) (.fst p')
  | snd {n} {p p' : Term u d n} : Equation p p' → Equation (.snd p) (.snd p')
  | succ {n} {k k' : Term u d n} : Equation k k' → Equation (.succ k) (.succ k')
  | nat_rec {n} {p p' : Term u d (n + 1)} {z z' s s' k k'} :
      Equation p p' → Equation z z' → Equation s s' → Equation k k' →
      Equation (.nat_rec p z s k) (.nat_rec p' z' s' k')
  | bool_rec {n} {p p' : Term u d (n + 1)} {f f' t t' k k'} :
      Equation p p' → Equation f f' → Equation t t' → Equation k k' →
      Equation (.bool_rec p f t k) (.bool_rec p' f' t' k')
  | abort {n} {a a' x x' : Term u d n} :
      Equation a a' → Equation x x' → Equation (.abort a x) (.abort a' x')

namespace Equation

variable {u v d n m : Nat} {a b : Term u d n}

theorem rename_terms (eq : Equation a b) (ρ : Ren n m) :
    Equation (rename ρ a) (rename ρ b) := by
  induction eq generalizing m <;> try dsimp only [rename]
  case refl => exact .refl _
  case symm _ e => exact (e ρ).symm
  case trans _ _ e f => exact (e ρ).trans (f ρ)
  case levels h => exact .levels h
  case beta => rw [rename_instantiate]; exact .beta _ _
  case proj_left => exact .proj_left _ _
  case proj_right => exact .proj_right _ _
  case nat_zero => exact .nat_zero _ _ _
  case nat_succ =>
    unfold run_step
    rw [rename_instantiate, rename_instantiate, rename_weaken]
    exact .nat_succ _ _ _ _
  case bool_false => exact .bool_false _ _ _
  case bool_true => exact .bool_true _ _ _
  case pi _ _ f g => exact .pi (f ρ) (g (lift_ren ρ))
  case sigma _ _ f g => exact .sigma (f ρ) (g (lift_ren ρ))
  case lam _ f => exact .lam (f (lift_ren ρ))
  case app _ _ f x => exact .app (f ρ) (x ρ)
  case pair _ _ x y => exact .pair (x ρ) (y ρ)
  case fst _ p => exact .fst (p ρ)
  case snd _ p => exact .snd (p ρ)
  case succ _ k => exact .succ (k ρ)
  case nat_rec _ _ _ _ p z s k =>
    exact .nat_rec (p (lift_ren ρ)) (z ρ) (s (lift_ren (lift_ren ρ))) (k ρ)
  case bool_rec _ _ _ _ p f t k =>
    exact .bool_rec (p (lift_ren ρ)) (f ρ) (t ρ) (k ρ)
  case abort _ _ f x => exact .abort (f ρ) (x ρ)

theorem substitution (eq : Equation a b) (δ : Fin u → Level v) (σ : Sub v d n m) :
    Equation (subst δ σ a) (subst δ σ b) := by
  induction eq generalizing m <;> try dsimp only [subst]
  case refl => exact .refl _
  case symm _ e => exact (e σ).symm
  case trans _ _ e f => exact (e σ).trans (f σ)
  case levels h => exact .levels (Level.equal_subst h δ)
  case beta => rw [subst_instantiate]; exact .beta _ _
  case proj_left => exact .proj_left _ _
  case proj_right => exact .proj_right _ _
  case nat_zero => exact .nat_zero _ _ _
  case nat_succ =>
    unfold run_step
    rw [subst_instantiate, subst_instantiate, subst_weaken]
    exact .nat_succ _ _ _ _
  case bool_false => exact .bool_false _ _ _
  case bool_true => exact .bool_true _ _ _
  case pi _ _ f g => exact .pi (f σ) (g (lift_sub σ))
  case sigma _ _ f g => exact .sigma (f σ) (g (lift_sub σ))
  case lam _ f => exact .lam (f (lift_sub σ))
  case app _ _ f x => exact .app (f σ) (x σ)
  case pair _ _ x y => exact .pair (x σ) (y σ)
  case fst _ p => exact .fst (p σ)
  case snd _ p => exact .snd (p σ)
  case succ _ k => exact .succ (k σ)
  case nat_rec _ _ _ _ p z s k =>
    exact .nat_rec (p (lift_sub σ)) (z σ) (s (lift_sub (lift_sub σ))) (k σ)
  case bool_rec _ _ _ _ p f t k =>
    exact .bool_rec (p (lift_sub σ)) (f σ) (t σ) (k σ)
  case abort _ _ f x => exact .abort (f σ) (x σ)

end Equation

#print axioms Term.run_step_order
#print axioms Equation
#print axioms Equation.rename_terms
#print axioms Equation.substitution

end Lyren
