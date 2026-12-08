# Original and derived domains

## Transport and pullback

A request declares H in its original identified space X. The exact placement
scope is S = F ∩ B ∩ C ∩ H. A change of coordinates y=T(x) transports the
domain by T(H). For a coordinate isomorphism, evaluate original predicates at
T⁻¹(y) and preserve membership in both directions. With known transport,
x ∈ H exactly when T(x) ∈ T(H). If a map is many-to-one, image membership
alone cannot prove membership of a particular preimage.

A full grid may be described as a + G Z^d, where a is a rational origin and
G is a nonsingular rational basis matrix. An original zero-origin grid at
step h has a=0 and G=h I. For an invertible affine change y=b+Mx, the image
grid is b+Ma+MG Z^d. Reusing the numeric step and origin generally changes
the model. Reusing the original domain is valid only if the intended change
actually preserves it. A grid-preserving translation in the original
coordinates is a special case.

For a kernel parameterization L(t)=p+Nt into X, define
H_L = {t ∈ Q^k : L(t) ∈ H}. Check the residual formula, branch and
selection scopes after substitution on H_L, then evaluate objectives and
lift witnesses in original coordinates. With H=a+G Z^d this imposes
G⁻¹(p−a)+G⁻¹Nt ∈ Z^d. These conditions may be coupled and may exclude all
parameters. The usual rectangular map N has d rows and k independent
columns. No inverse on the whole of X is assumed.

If t = q + Ku, the composed map is
L(q+Ku) = (p+Nq)+(NK)u. Pullback along that map equals first pulling back
along L and then along u ↦ q+Ku. This follows by evaluation at each u.
Proof transport still needs the declared image inclusion or coverage at each
step. For k=0 the only parameter is () and the check is p ∈ H.

## Shape of the equality-grid pullback

If H is a full rational grid and N is rational and injective, H_L is either
empty or t₀+Λ for any admitted t₀, where
Λ = {v ∈ Q^k : G⁻¹Nv ∈ Z^d}. Subtracting or adding t₀ proves both
directions. Clearing denominators gives some positive integer m with
m Z^k ⊆ Λ. A rational left inverse of G⁻¹N exists, and clearing its
denominators gives a positive integer n with Λ ⊆ (1/n) Z^k.
Thus Λ is discrete of rank k, including the zero-dimensional case. Its
image is a subgroup of G Z^d with rank k in the k-dimensional direction
space, possibly of lower rank than the ambient grid. The original admitted
points are a translate of that subgroup. Residual inequalities and OR
predicates can cut this coset to a set with a different shape.

A checked alternative lattice view must cover all admitted parameters or
original points, with a lift for membership. Zero-origin integer parameters,
independent tick choices and any saturation claim require justification of
their own. A noninjective map can have a rational kernel, so its full
pullback may contain an entire rational line and need not be discrete.

## Domain-aware proof scope

Membership, emptiness, implied equality, classification and optimality
bind the original domain and any transported domain proof. An excluded
lattice coset cannot justify rational exclusion. An equality derived using
the grid can narrow a grid view only in the scope in which it holds.
Known inclusion between domains supports the corresponding scoped
[self-contained inclusion rule](evidence.md#local-rule-catalogue).
A projection that forgets coordinates needs an independently established
image and reconstruction obligations before it can serve as an exact view
for original-coordinate claims.
