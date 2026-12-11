export function getMoveTargetMatchScore(title: string, path: string, needle: string) {
  const normalizedTitle = title.toLocaleLowerCase();
  const normalizedPath = path.toLocaleLowerCase();

  if (normalizedTitle === needle) return 0;
  if (normalizedTitle.startsWith(needle)) return 1;
  if (normalizedTitle.includes(needle)) return 2;
  if (normalizedPath.includes(needle)) return 3;
  return null;
}
