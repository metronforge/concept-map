import type { IToken } from "chevrotain";
import type { FileAst } from "../../../../src/dsl/ast.js";

interface Position {
  readonly offset: number;
  readonly before: string[];
  readonly after: string[];
  readonly close?: Position;
  attributes?: Position[];
}

// Keep source layout out of the JSON tree and the loader's program schema.
// Items with a span use that as their key. Other items use the node itself.
const positions = new WeakMap<object, Position>();

export function position(key: object): Position | undefined {
  return positions.get(key);
}

export class CommentCollector {
  private readonly items: Position[] = [];

  private anchor(offset: number, close?: Position): Position {
    const item = { offset, before: [], after: [], close };
    this.items.push(item);
    return item;
  }

  mark<T extends object>(key: T, first: IToken, close?: IToken): T {
    const end = close && this.anchor(close.startOffset);
    positions.set(key, this.anchor(first.startOffset, end));
    return key;
  }

  step(key: object, attributes: IToken[]): void {
    positions.get(key)!.attributes = attributes.map((token) =>
      this.anchor(token.startOffset),
    );
  }

  attach(ast: FileAst, tokens: IToken[], comments: IToken[]): void {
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
