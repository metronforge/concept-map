import type { Token } from "./tokens.js";
import type { Expr, FileAst } from "../ast.js";
import { clauses } from "../print/expressions.js";

export interface Position {
  readonly offset: number;
  /** The author left an empty line directly above. */
  readonly blank?: boolean;
  readonly before: string[];
  readonly after: string[];
  readonly close?: Position;
  /** The later parts that can start a line of their own. */
  clauses?: Position[];
}

// Keep source layout out of the JSON tree and the loader's program schema.
// Items with a span use that as their key. Other items use the node itself.
const positions = new WeakMap<object, Position>();

export function position(key: object): Position | undefined {
  return positions.get(key);
}

export class CommentCollector {
  private readonly items: Position[] = [];
  private readonly operators = new WeakMap<Expr, Token>();

  private anchor(offset: number, close?: Position, blank?: boolean): Position {
    const item = { offset, blank, before: [], after: [], close };
    this.items.push(item);
    return item;
  }

  mark<T extends object>(key: T, first: Token, close?: Token): T {
    const end = close && this.anchor(close.startOffset);
    positions.set(key, this.anchor(first.startOffset, end, first.blank));
    return key;
  }

  parts(key: object, tokens: Token[]): void {
    positions.get(key)!.clauses = tokens.map((token) =>
      this.anchor(token.startOffset),
    );
  }

  operator(expr: Expr, token: Token): void {
    this.operators.set(expr, token);
  }

  /** Mark an item with a condition that the formatter may break. */
  condition<T extends object>(key: T, expr: Expr): T {
    this.parts(
      key,
      clauses(expr).flatMap(({ joins }) => {
        const token = joins && this.operators.get(joins);
        return token ? [token] : [];
      }),
    );
    return key;
  }

  attach(ast: FileAst, tokens: Token[], comments: Token[]): void {
    if (!comments.length) return;
    // The file's own anchor receives trailing comments, even in an empty file.
    positions.set(ast, this.anchor(Infinity));
    this.items.sort((a, b) => a.offset - b.offset);
    let token = 0;
    let item = 0;
    for (const comment of comments) {
      while (tokens[token] && tokens[token]!.startOffset < comment.startOffset)
        token++;
      while (this.items[item]!.offset < comment.startOffset) item++;
      const previous = this.items[item - 1];
      const next = this.items[item]!;
      const inline = tokens[token - 1]?.endLine === comment.startLine;
      // A comment inside a multi-line expression stays with that expression,
      // including when the formatter folds it onto one line.
      const inside = (tokens[token]?.startOffset ?? Infinity) < next.offset;
      if (previous && (inline || (inside && previous.after.length)))
        previous.after.push(comment.image);
      else if (previous && inside) previous.before.push(comment.image);
      else next.before.push(comment.image);
    }
  }
}
