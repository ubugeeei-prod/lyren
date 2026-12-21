// Splitting a projection and permuting members must not change its ABI.
partial interface Element {
  undefined remove ( );
  attribute boolean hidden;
};
interface Element {
  readonly attribute unsigned /* width */ long childElementCount;
  attribute DOMString ? textContent;
};
interface Document {
  Element ? getElementById ( DOMString id );
};
