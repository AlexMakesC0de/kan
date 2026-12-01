export interface SearchableCard {
  title: string;
  cardNumber: number | null;
  labels: { name: string }[];
}

export function matchesCardSearch(
  card: SearchableCard,
  query: string,
  cardPrefix: string | null,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (card.title.toLowerCase().includes(needle)) return true;
  if (
    cardPrefix &&
    card.cardNumber !== null &&
    `${cardPrefix}-${card.cardNumber}`.toLowerCase().includes(needle)
  )
    return true;
  return card.labels.some((label) => label.name.toLowerCase().includes(needle));
}
