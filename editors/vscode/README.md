# .cmp syntax highlighting for VS Code

Install from this folder without publishing:

```
cd editors/vscode
npx @vscode/vsce package
code --install-extension cmp-language-0.1.0.vsix
```

Or copy the folder into `~/.vscode/extensions/cmp-language` and restart
VS Code. The grammar (`syntaxes/cmp.tmLanguage.json`) is a plain TextMate
grammar, so other editors that read TextMate grammars can use it too.
