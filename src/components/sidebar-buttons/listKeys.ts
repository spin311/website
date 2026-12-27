/** Where an arrow, Home or End key moves to in a list, or null for any other key. */
export function movedIndex(
  key: string,
  index: number,
  count: number,
): number | null {
  switch (key) {
    case "ArrowDown":
      return Math.min(index + 1, count - 1);
    case "ArrowUp":
      return Math.max(index - 1, 0);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

/** The next name after `index` that starts with the typed letter, or null. */
export function typedIndex(
  letter: string,
  index: number,
  names: readonly string[],
): number | null {
  if (letter.length !== 1 || letter === " ") {
    return null;
  }
  const typed = letter.toLowerCase();
  const order = names.map((_, step) => (index + 1 + step) % names.length);
  return (
    order.find((position) => names[position].toLowerCase().startsWith(typed)) ??
    null
  );
}
