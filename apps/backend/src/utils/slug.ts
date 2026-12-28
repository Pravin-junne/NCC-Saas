export function slugify(input: string, fallback = 'item'): string {
  const normalized = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return normalized || fallback;
}

export const DEFAULT_WEBSITE_NAV = [
  { key: 'home', label: 'Home', enabled: true, order: 1 },
  { key: 'about', label: 'About Us', enabled: true, order: 2 },
  { key: 'cadets', label: 'Cadets', enabled: true, order: 3 },
  { key: 'gallery', label: 'Gallery', enabled: true, order: 4 },
  { key: 'study-materials', label: 'Study Materials', enabled: true, order: 5 },
  { key: 'events', label: 'Events & Reports', enabled: true, order: 6 },
  { key: 'notices', label: 'Notices', enabled: true, order: 7 },
  { key: 'achievements', label: 'Achievements', enabled: true, order: 8 },
  { key: 'contact', label: 'Contact Us', enabled: true, order: 9 },
] as const;
