// Ukrainian plural forms. Pure.

const rules = new Intl.PluralRules("uk-UA");

/**
 * Picks the form for `n`: [one, few, many], e.g.
 * plural(1, ["стіл", "столи", "столів"]) → "стіл"; 3 → "столи"; 5 → "столів".
 */
export function plural(n: number, [one, few, many]: [string, string, string]): string {
  switch (rules.select(n)) {
    case "one":
      return one;
    case "few":
      return few;
    case "many":
      return many;
    default:
      return few; // fractions
  }
}

/** "5 столів": the number and its form. */
export function count(n: number, forms: [string, string, string]): string {
  return `${n} ${plural(n, forms)}`;
}
