import { createToken, Lexer, type TokenType } from "chevrotain";

export const Identifier = createToken({
  name: "Identifier",
  pattern: /[A-Za-z_][A-Za-z0-9_]*/,
});

function keyword(word: string): TokenType {
  return createToken({
    name: `Kw_${word.replace("-", "_")}`,
    pattern: new RegExp(`${word}(?![A-Za-z0-9_-])`),
    longer_alt: Identifier,
  });
}

export const Use = keyword("use");
export const Value = keyword("value");
export const Entity = keyword("entity");
export const Define = keyword("define");
export const Op = keyword("op");
export const By = keyword("by");
export const Details = keyword("details");
export const Requires = keyword("requires");
export const Effect = keyword("effect");
export const OutcomeKw = keyword("outcome");
export const When = keyword("when");
export const Scenario = keyword("scenario");
export const View = keyword("view");
export const Start = keyword("start");
export const StepKw = keyword("step");
export const Parallel = keyword("parallel");
export const LaneKw = keyword("lane");
export const Repeat = keyword("repeat");
export const End = keyword("end");
export const Actual = keyword("actual");
export const Note = keyword("note");
export const After = keyword("after");
export const Place = keyword("place");
export const And = keyword("and");
export const Or = keyword("or");
export const Not = keyword("not");
export const In = keyword("in");
export const NumberKw = keyword("number");
export const BooleanKw = keyword("boolean");
export const TextKw = keyword("text");
export const SetKw = keyword("set");
export const Of = keyword("of");
export const Unit = keyword("unit");
export const None = keyword("none");
export const True = keyword("true");
export const False = keyword("false");
export const RightOf = createToken({ name: "RightOf", pattern: /right-of/ });
export const LeftOf = createToken({ name: "LeftOf", pattern: /left-of/ });
export const Above = keyword("above");
export const Below = keyword("below");

export const NumberLit = createToken({
  name: "NumberLit",
  pattern: /\d+(?:\.\d+)?/,
});
export const StringLit = createToken({
  name: "StringLit",
  pattern: /"(?:[^"\\\n]|\\.)*"/,
});

export const AssignOp = createToken({ name: "AssignOp", pattern: /:=/ });
export const EqEq = createToken({ name: "EqEq", pattern: /==/ });
export const NotEq = createToken({ name: "NotEq", pattern: /!=/ });
export const LessEq = createToken({ name: "LessEq", pattern: /<=/ });
export const GreaterEq = createToken({ name: "GreaterEq", pattern: /\>=/ });
export const Less = createToken({ name: "Less", pattern: /</ });
export const Greater = createToken({ name: "Greater", pattern: />/ });
export const Equals = createToken({ name: "Equals", pattern: /=/ });
export const DotDot = createToken({ name: "DotDot", pattern: /\.\./ });
export const Dot = createToken({ name: "Dot", pattern: /\./ });
export const Colon = createToken({ name: "Colon", pattern: /:/ });
export const Comma = createToken({ name: "Comma", pattern: /,/ });
export const Pipe = createToken({ name: "Pipe", pattern: /\|/ });
export const Question = createToken({ name: "Question", pattern: /\?/ });
export const Plus = createToken({ name: "Plus", pattern: /\+/ });
export const Minus = createToken({ name: "Minus", pattern: /-/ });
export const Star = createToken({ name: "Star", pattern: /\*/ });
export const Slash = createToken({ name: "Slash", pattern: /\// });
export const LParen = createToken({ name: "LParen", pattern: /\(/ });
export const RParen = createToken({ name: "RParen", pattern: /\)/ });
export const LCurly = createToken({ name: "LCurly", pattern: /\{/ });
export const RCurly = createToken({ name: "RCurly", pattern: /\}/ });

const Comment = createToken({
  name: "Comment",
  pattern: /\/\/[^\r\n]*/,
  group: "comments",
});
const WhiteSpace = createToken({
  name: "WhiteSpace",
  pattern: /\s+/,
  group: Lexer.SKIPPED,
});

export const keywords = [
  Use,
  Value,
  Entity,
  Define,
  Op,
  By,
  Details,
  Requires,
  Effect,
  OutcomeKw,
  When,
  Scenario,
  View,
  Start,
  StepKw,
  Parallel,
  LaneKw,
  Repeat,
  End,
  Actual,
  Note,
  After,
  Place,
  And,
  Or,
  Not,
  In,
  NumberKw,
  BooleanKw,
  TextKw,
  SetKw,
  Of,
  Unit,
  None,
  True,
  False,
  Above,
  Below,
  ...["every", "some", "old", "implies", "if", "then", "else"].map(keyword),
];

export const allTokens: TokenType[] = [
  WhiteSpace,
  Comment,
  RightOf,
  LeftOf,
  ...keywords,
  Identifier,
  NumberLit,
  StringLit,
  AssignOp,
  EqEq,
  NotEq,
  LessEq,
  GreaterEq,
  Less,
  Greater,
  Equals,
  DotDot,
  Dot,
  Colon,
  Comma,
  Pipe,
  Question,
  Plus,
  Minus,
  Star,
  Slash,
  LParen,
  RParen,
  LCurly,
  RCurly,
];

export const lexer = new Lexer(allTokens, {
  ensureOptimizations: false,
  positionTracking: "full",
});

export function unquote(image: string): string {
  return image.slice(1, -1).replace(/\\(.)/g, "$1");
}
