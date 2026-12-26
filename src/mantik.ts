// Silme kararlarını veren saf mantık. Telefona bağlı değildir, bu yüzden test edilebilir.

export type Medya = {
  id: string; uri: string; ad: string; tur: 'photo' | 'video';
  en: number; boy: number; sure: number; tarih: number; degisim: number;
  canli?: boolean; agirCekim?: boolean; favori?: boolean; boyut?: number | null;
};
export type MedyaGrubu = { anahtar: string; kalan: Medya; silinecek: Medya[] };

export type Kisi = {
  id: string; name?: string; firstName?: string; middleName?: string; lastName?: string;
  phoneNumbers?: { number?: string; digits?: string; label?: string }[];
  emails?: { email?: string; label?: string }[];
  imageAvailable?: boolean;
  [alan: string]: unknown;
};
export type KisiGrubu = { kalan: Kisi; silinecek: Kisi[] };
export type Dosya = { uri: string; ad: string; boyut: number };

/** Aynı olma ihtimali olanlar: tür, çözünürlük ve süre aynı. */
export function medyaAdaylari(hepsi: Medya[]): Medya[][] {
  const kova = new Map<string, Medya[]>();
  for (const m of hepsi) {
    if (m.agirCekim) continue;
    const k = `${m.tur}|${m.en}x${m.boy}|${Math.round(m.sure * 10)}`;
    const v = kova.get(k);
    if (v) v.push(m); else kova.set(k, [m]);
  }
  return [...kova.values()].filter(v => v.length > 1);
}

/** Dosya boyutu aynı olanları ayırır; boyutu okunamayan hiçbir öğe gruba giremez. */
export function boyutaGoreAyir(grup: Medya[]): Medya[][] {
  const kova = new Map<number, Medya[]>();
  for (const m of grup) {
    if (!m.boyut) continue;
    const v = kova.get(m.boyut);
    if (v) v.push(m); else kova.set(m.boyut, [m]);
  }
  return [...kova.values()].filter(v => v.length > 1);
}

/** Kalacak olan: önce favori, sonra canlı fotoğraf, sonra en eski. */
export function kalaniSec(grup: Medya[], anahtar: string): MedyaGrubu {
  const s = [...grup].sort((a, b) =>
    Number(!!b.favori) - Number(!!a.favori) || Number(!!b.canli) - Number(!!a.canli) ||
    a.tarih - b.tarih || a.id.localeCompare(b.id));
  return { anahtar, kalan: s[0], silinecek: s.slice(1) };
}

export function telefonSade(n?: string): string {
  let d = (n ?? '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 12 && d.startsWith('90')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
}

export function adSade(k: Kisi): string {
  const ad = (k.name || [k.firstName, k.middleName, k.lastName].filter(Boolean).join(' ')).normalize('NFC');
  return ad.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/\s+/g, ' ').trim();
}

const ATLA = new Set(['id', 'name', 'firstName', 'middleName', 'lastName', 'phoneNumbers', 'emails', 'imageAvailable',
  'contactType', 'image', 'rawImage', 'lookupKey', 'isFavorite']);

function sadelestir(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sadelestir);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v as object)
      .filter(([a, d]) => a !== 'id' && a !== 'label' && d !== undefined && d !== null && d !== '')
      .sort(([a], [b]) => a.localeCompare(b)).map(([a, d]) => [a, sadelestir(d)]));
  }
  return typeof v === 'string' ? v.trim() : v;
}

/** Kişideki her bilgi parçası. Alt küme karşılaştırması bununla yapılır. */
export function bilgiler(k: Kisi): Set<string> {
  const s = new Set<string>();
  for (const t of k.phoneNumbers ?? []) { const d = telefonSade(t.number ?? t.digits); if (d) s.add('tel:' + d); }
  for (const e of k.emails ?? []) { const m = e.email?.trim().toLowerCase(); if (m) s.add('mail:' + m); }
  if (k.imageAvailable) s.add('resim');
  if (k.isFavorite) s.add('favori');
  for (const [alan, deger] of Object.entries(k)) {
    if (ATLA.has(alan) || deger === undefined || deger === null || deger === '') continue;
    if (Array.isArray(deger)) deger.forEach(d => s.add(`${alan}:${JSON.stringify(sadelestir(d))}`));
    else s.add(`${alan}:${JSON.stringify(sadelestir(deger))}`);
  }
  return s;
}

const iletisim = (s: Set<string>) => [...s].filter(x => x.startsWith('tel:') || x.startsWith('mail:'));

/**
 * Yalnızca bilgi kaybı olmayan kopyaları otomatik siler: adı aynı, telefon ya da e-postası var ve
 * taşıdığı her bilgi kalan kişide de bulunuyor. Fazladan bilgisi olanlar "elle" listesine düşer.
 */
export function kisileriAyikla(hepsi: Kisi[]): { gruplar: KisiGrubu[]; elle: Kisi[][] } {
  const kova = new Map<string, { k: Kisi; b: Set<string> }[]>();
  for (const k of hepsi) {
    const b = bilgiler(k);
    if (!iletisim(b).length) continue;
    const ad = adSade(k);
    const v = kova.get(ad);
    if (v) v.push({ k, b }); else kova.set(ad, [{ k, b }]);
  }
  const gruplar: KisiGrubu[] = [], elle: Kisi[][] = [];
  for (const v of kova.values()) {
    if (v.length < 2) continue;
    v.sort((a, b) => b.b.size - a.b.size || a.k.id.localeCompare(b.k.id));
    const kalanlar: { k: Kisi; b: Set<string>; sil: Kisi[] }[] = [];
    for (const x of v) {
      const ust = kalanlar.find(y => [...x.b].every(z => y.b.has(z)));
      if (ust) ust.sil.push(x.k); else kalanlar.push({ ...x, sil: [] });
    }
    for (const y of kalanlar) if (y.sil.length) gruplar.push({ kalan: y.k, silinecek: y.sil });
    const ortak = kalanlar.filter(a => kalanlar.some(b => a !== b && iletisim(a.b).some(t => b.b.has(t))));
    if (ortak.length > 1) elle.push(ortak.map(o => o.k));
  }
  return { gruplar, elle };
}

const kacis = (s: unknown) => String(s ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** Silinen kişilerin geri yüklenebilir vCard yedeği. */
export function vcard(kisiler: Kisi[]): string {
  return kisiler.map(k => {
    const s = ['BEGIN:VCARD', 'VERSION:3.0',
      `N:${kacis(k.lastName)};${kacis(k.firstName)};${kacis(k.middleName)};;`,
      `FN:${kacis(k.name || [k.firstName, k.lastName].filter(Boolean).join(' ') || k.company || 'Adsız')}`];
    if (k.company || k.department) s.push(`ORG:${kacis(k.company)}${k.department ? ';' + kacis(k.department) : ''}`);
    if (k.jobTitle) s.push(`TITLE:${kacis(k.jobTitle)}`);
    if (k.nickname) s.push(`NICKNAME:${kacis(k.nickname)}`);
    for (const t of k.phoneNumbers ?? []) if (t.number) s.push(`TEL:${kacis(t.number)}`);
    for (const e of k.emails ?? []) if (e.email) s.push(`EMAIL:${kacis(e.email)}`);
    for (const a of (k.addresses as Record<string, string>[] | undefined) ?? [])
      s.push(`ADR:;;${[a.street, a.city, a.region, a.postalCode, a.country].map(kacis).join(';')}`);
    for (const u of (k.urlAddresses as { url?: string }[] | undefined) ?? []) if (u.url) s.push(`URL:${kacis(u.url)}`);
    s.push('END:VCARD');
    return s.join('\r\n');
  }).join('\r\n') + '\r\n';
}

export function boyutYaz(b: number): string {
  if (b >= 1e9) return (b / 1e9).toFixed(1).replace('.', ',') + ' GB';
  if (b >= 1e6) return Math.round(b / 1e6) + ' MB';
  return Math.max(b > 0 ? 1 : 0, Math.round(b / 1e3)) + ' KB';
}
export const sureYaz = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
