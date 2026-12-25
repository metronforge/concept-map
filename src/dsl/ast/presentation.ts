/** @beta @experimental */
export interface Span {
  readonly file: string;
  readonly line: number;
  readonly column: number;
}

/** @beta @experimental */
export interface LookDecl {
  readonly entity: string;
  readonly icon?: string;
  readonly shape?: string;
  readonly color?: string;
  readonly span: Span;
}

/** @beta @experimental */
export interface IconDecl {
  readonly id: string;
  readonly path: string;
  readonly span: Span;
}

/** @beta @experimental */
export interface ShowPath {
  readonly names: readonly string[];
  readonly span: Span;
}

/** @beta @experimental */
export interface ArrowDecl {
  readonly op: string;
  readonly outcome?: string;
  readonly label: string;
  readonly line?: string;
  readonly color?: string;
  readonly span: Span;
}
