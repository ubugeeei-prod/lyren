partial interface HTMLInputElement {
  attribute DOMString value;
};

partial interface Node {
  attribute DOMString? textContent;
};

partial interface HTMLElement {
  attribute boolean hidden;
  undefined focus();
};
