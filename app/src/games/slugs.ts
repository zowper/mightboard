export const GAME_SLUG_ALIASES: Record<string, string> = {
  medium: 'word-bridges',
  'phantom-ink': 'invisible-ink',
  'wanna-bet': 'prove-it',
  'wits-and-wagers': 'wits-and-ventures',
};

export function canonicalizeGameSlug(slug: string): string {
  return GAME_SLUG_ALIASES[slug] ?? slug;
}

export function isLegacySlugAlias(slug: string): boolean {
  return Object.prototype.hasOwnProperty.call(GAME_SLUG_ALIASES, slug);
}
