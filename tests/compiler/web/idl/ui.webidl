partial interface Document {
  Element? getElementById(DOMString id);
};
partial interface Element {
  attribute DOMString? textContent;
  readonly attribute unsigned long childElementCount;
  attribute boolean hidden;
  void remove();
};
