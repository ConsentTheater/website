import roster from './places.json';
import research from './notes.json';

interface Note {
  topic: string;
  title: string;
  summary: string;
  reviewed: string;
  sources: { label: string; url: string }[];
}
const notes: Record<string, Note | undefined> = research;
export const directory = '/law/countries/';
const aliases: Record<string, string> = { GB: 'UK Britain United Kingdom PECR', US: 'USA America federal COPPA', BR: 'LGPD Lei Geral de Proteção de Dados', IN: 'DPDP DPDPA', MX: 'LFPDPPP', CI: 'Ivory Coast', TR: 'Turkey', CZ: 'Czech Republic', VA: 'Vatican City', MM: 'Burma', MO: 'Macau', IO: 'Chagos', CV: 'Cape Verde', PS: 'State of Palestine', BQ: 'Bonaire Sint Eustatius Saba', 'US-CA': 'CCPA CPRA', 'US-DC': 'Washington DC' };
export const places = roster.map((row) => {
  const state = row.code.startsWith('US-');
  const nameSlug = row.name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
  const slug = (state ? 'united-states/' : '') + nameSlug;
  const note = notes[row.code];
  if (!note?.sources.length || !note.topic) throw new Error(`Missing sourced law note for ${row.code}`);
  const resource = row.resource ?? (row.guide && { label: `Law Library of Congress: legal research in ${row.name}`, url: `https://guides.loc.gov/law-${row.guide}` });
  return { ...row, state, slug, note, resource, href: directory + slug + '/', aliases: aliases[row.code] || '' };
}).sort((a, b) => a.name.localeCompare(b.name, 'en'));
export type Place = typeof places[number];
export const states = places.filter(place => place.state);
