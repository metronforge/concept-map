function normalize(path: string): string {
  const absolute = path.startsWith("/");
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part !== "..") parts.push(part);
    else if (parts.length && parts.at(-1) !== "..") parts.pop();
    else if (!absolute) parts.push(part);
  }
  return (absolute ? "/" : "") + parts.join("/") || ".";
}

export const portablePaths = {
  main: normalize,
  imported(from: string, specifier: string): string {
    const parent = from.slice(0, from.lastIndexOf("/") + 1);
    return normalize(
      specifier.startsWith("/") ? specifier : parent + specifier,
    );
  },
  display: (path: string) => path,
};
