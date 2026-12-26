import * as Contacts from 'expo-contacts/legacy';
import { Directory, File, Paths } from 'expo-file-system';
import { Asset } from 'expo-media-library';
import * as ML from 'expo-media-library/legacy';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import { Alert, Platform } from 'react-native';
import { boyutaGoreAyir, kalaniSec, kisileriAyikla, medyaAdaylari, vcard, type Dosya, type Kisi, type Medya, type MedyaGrubu } from './mantik';
import type { Alan, Ilerleme, KisiSonuc, MailAyar, MedyaSonuc } from './tipler';

export const BUYUK_VIDEO = 100e6;
export const BUYUK_DOSYA = 50e6;
const ios = Platform.OS === 'ios';

export function sor(baslik: string, mesaj: string, dugme: string): Promise<boolean> {
  return new Promise(r => Alert.alert(baslik, mesaj, [
    { text: 'Vazgeç', style: 'cancel', onPress: () => r(false) },
    { text: dugme, style: 'destructive', onPress: () => r(true) },
  ], { onDismiss: () => r(false) }));
}

export const alan = (): Alan => ({ bos: Paths.availableDiskSpace, toplam: Paths.totalDiskSpace });

// ---------- Fotoğraf ve video ----------

type Onbellek = Record<string, { b?: number; h?: string }>;
const onbellekDosyasi = () => new File(Paths.cache, 'medya-izleri.json');
function onbellekOku(): Onbellek {
  try { const f = onbellekDosyasi(); return f.exists ? JSON.parse(f.textSync()) : {}; } catch { return {}; }
}
const iz = (m: Medya) => `${m.id}|${m.degisim}`;

/** Telefondaki asıl dosyanın yolu. Yalnızca iCloud'da duran öğeyi indirmez, null döner. */
async function yerelYol(m: Medya): Promise<string | null> {
  if (!ios) return m.uri;
  const a = new Asset(`ph://${m.id}`);
  if (await a.getIsInCloud()) return null;
  return a.getUri();
}

async function havuz<T>(liste: T[], is: (x: T) => Promise<void>, n = 4) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < liste.length) await is(liste[i++]); }));
}

export async function medyaTara(ilerle: Ilerleme): Promise<MedyaSonuc> {
  const izin = await ML.requestPermissionsAsync(false, ['photo', 'video']);
  if (!izin.granted) throw new Error('Fotoğraflara erişim izni verilmedi. Telefonun Ayarlar bölümünden Süpürge’ye tam erişim ver.');
  const hepsi: Medya[] = [];
  let son: string | undefined;
  for (;;) {
    const s = await ML.getAssetsAsync({ first: 500, after: son, mediaType: ['photo', 'video'], sortBy: [['creationTime', false]] });
    for (const a of s.assets) hepsi.push({
      id: a.id, uri: a.uri, ad: a.filename, tur: a.mediaType as 'photo' | 'video', en: a.width, boy: a.height,
      sure: a.duration, tarih: a.creationTime, degisim: a.modificationTime,
      canli: a.mediaSubtypes?.includes('livePhoto'), agirCekim: a.mediaSubtypes?.includes('highFrameRate'),
    });
    ilerle(0.02, `${hepsi.length} fotoğraf ve video listelendi`);
    if (!s.hasNextPage || !s.assets.length) break;
    son = s.endCursor;
  }

  const eski = onbellekOku(), yeni: Onbellek = {};
  let atlanan = 0, biten = 0;
  const adaylar = medyaAdaylari(hepsi);
  const olculecek = [...new Set([...adaylar.flat(), ...hepsi.filter(m => m.tur === 'video' && !m.agirCekim)])];
  await havuz(olculecek, async m => {
    try {
      const kayit = eski[iz(m)];
      if (kayit?.b) m.boyut = kayit.b;
      else {
        const yol = await yerelYol(m);
        if (yol) m.boyut = new File(yol).size; else atlanan++;
      }
      if (m.boyut) yeni[iz(m)] = { b: m.boyut, h: kayit?.h };
    } catch { atlanan++; }
    if (++biten % 20 === 0) ilerle(0.05 + 0.65 * biten / olculecek.length, `${biten} / ${olculecek.length} öğe ölçüldü`);
  });

  // Boyutu da aynı olanların içeriğini bayt bayt özetle: yalnızca birebir aynı dosyalar eşleşir.
  const kesin = adaylar.flatMap(boyutaGoreAyir);
  const gruplar: MedyaGrubu[] = [];
  let g = 0;
  for (const aday of kesin) {
    const kova = new Map<string, Medya[]>();
    for (const m of aday) {
      try {
        let h = yeni[iz(m)]?.h;
        if (!h) {
          const yol = await yerelYol(m);
          if (!yol) continue;
          h = await new File(yol).digest('SHA-256');
          yeni[iz(m)] = { b: m.boyut!, h };
        }
        const v = kova.get(h);
        if (v) v.push(m); else kova.set(h, [m]);
      } catch { atlanan++; }
    }
    for (const [h, v] of kova) if (v.length > 1) {
      if (ios) for (const m of v) try { m.favori = await new Asset(`ph://${m.id}`).getFavorite(); } catch {}
      gruplar.push(kalaniSec(v, h));
    }
    ilerle(0.7 + 0.3 * ++g / kesin.length, `${g} / ${kesin.length} olası kopya karşılaştırıldı`);
  }
  try { onbellekDosyasi().writeSync(JSON.stringify(yeni)); } catch {}
  const buyukler = hepsi.filter(m => m.tur === 'video' && ((m.boyut ?? 0) >= BUYUK_VIDEO || (m.agirCekim && m.sure >= 20)))
    .sort((a, b) => (b.boyut ?? 0) - (a.boyut ?? 0));
  return { toplam: hepsi.length, gruplar, buyukler, atlanan, sinirli: izin.accessPrivileges === 'limited' };
}

/** Sistem kendi onay penceresini gösterir; kullanıcı vazgeçerse false döner. */
export async function medyaSil(liste: Medya[]): Promise<boolean> {
  if (!liste.length) return true;
  try { return await ML.deleteAssetsAsync(liste.map(m => m.id)); } catch { return false; }
}

// ---------- Kişiler ----------

const F = Contacts.Fields;
const ALANLAR = [F.ContactType, F.Name, F.FirstName, F.MiddleName, F.LastName, F.MaidenName, F.NamePrefix, F.NameSuffix, F.Nickname,
  F.Birthday, F.Emails, F.PhoneNumbers, F.Addresses, F.SocialProfiles, F.InstantMessageAddresses, F.UrlAddresses,
  F.Company, F.JobTitle, F.Department, F.ImageAvailable, F.Dates, F.Relationships];

export async function kisiTara(): Promise<KisiSonuc> {
  const izin = await Contacts.requestPermissionsAsync();
  if (!izin.granted) throw new Error('Kişilere erişim izni verilmedi. Telefonun Ayarlar bölümünden izin verebilirsin.');
  // Not alanını iOS uygulamalara vermez; Android'de not varsa karşılaştırmaya girer.
  const { data } = await Contacts.getContactsAsync({ fields: ios ? ALANLAR : [...ALANLAR, F.Note, F.IsFavorite] });
  return { toplam: data.length, ...kisileriAyikla(data as unknown as Kisi[]), sinirli: izin.accessPrivileges === 'limited' };
}

const yedekKlasoru = () => new Directory(Paths.document, 'kisi-yedekleri');

/** Önce yedek yazılır; yedek doğrulanamazsa hiçbir kişi silinmez. */
export async function kisiSil(liste: Kisi[]): Promise<number> {
  if (!liste.length) return 0;
  const k = yedekKlasoru();
  if (!k.exists) k.create({ intermediates: true });
  const metin = vcard(liste);
  const f = new File(k, `kisiler-${Date.now()}.vcf`);
  f.writeSync(metin);
  if (f.textSync() !== metin) throw new Error('Kişi yedeği yazılamadı, bu yüzden hiçbir kişi silinmedi.');
  let n = 0;
  for (const x of liste) try { await Contacts.removeContactAsync(x.id); n++; } catch {}
  return n;
}

export function yedekVar(): boolean {
  try { return yedekKlasoru().exists && yedekKlasoru().list().length > 0; } catch { return false; }
}
export async function yedekPaylas() {
  const son = yedekKlasoru().list().filter((x): x is File => x instanceof File).sort((a, b) => b.name.localeCompare(a.name))[0];
  if (son) await Sharing.shareAsync(son.uri, { mimeType: 'text/vcard', UTI: 'public.vcard' });
}

// ---------- Büyük dosyalar ----------

export async function dosyaTara(ilerle: Ilerleme): Promise<{ klasor: string; dosyalar: Dosya[] } | null> {
  let kok: Directory;
  try { kok = await Directory.pickDirectoryAsync(); } catch { return null; }
  const bulunan: Dosya[] = [], sira: Directory[] = [kok];
  let n = 0;
  while (sira.length) {
    const d = sira.pop()!;
    try {
      for (const x of d.list()) {
        if (x instanceof Directory) sira.push(x);
        else { n++; const b = x.size; if (b >= BUYUK_DOSYA) bulunan.push({ uri: x.uri, ad: x.name, boyut: b }); }
      }
    } catch {}
    ilerle(0.5, `${n} dosyaya bakıldı`);
    await new Promise(r => setTimeout(r, 0));
  }
  return { klasor: kok.name, dosyalar: bulunan.sort((a, b) => b.boyut - a.boyut) };
}
/** Silinebilen dosyaların adreslerini döner. */
export async function dosyaSil(liste: Dosya[]): Promise<string[]> {
  const silinen: string[] = [];
  for (const d of liste) try { new File(d.uri).delete(); silinen.push(d.uri); } catch {}
  return silinen;
}

// ---------- Mail (Gmail betiği) ----------

export async function mailAyarOku(): Promise<MailAyar | null> {
  const s = await SecureStore.getItemAsync('mail');
  return s ? JSON.parse(s) : null;
}
export const mailAyarYaz = (a: MailAyar) => SecureStore.setItemAsync('mail', JSON.stringify(a));

export async function mailIstek(a: MailAyar, islem: 'say' | 'temizle'): Promise<{ adet: number; kalan: number }> {
  if (!/^https:\/\/script\.google\.com\//.test(a.url)) throw new Error('Adres https://script.google.com/ ile başlamalı.');
  const y = await fetch(a.url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ anahtar: a.anahtar, islem }) });
  let s: { hata?: string; adet: number; kalan: number };
  try { s = JSON.parse(await y.text()); } catch { throw new Error('Gmail betiği beklenen yanıtı vermedi. Dağıtımda erişimin “Herkes” olduğunu kontrol et.'); }
  if (s.hata) throw new Error(s.hata);
  return s;
}
