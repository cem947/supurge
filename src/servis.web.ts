// Tarayıcı önizlemesi: gerçek hiçbir veriye dokunmaz, örnek veri gösterir.
import { kalaniSec, kisileriAyikla, type Dosya, type Kisi, type Medya } from './mantik';
import type { Alan, Ilerleme, KisiSonuc, MailAyar, MedyaSonuc } from './tipler';
const bekle = (ms: number) => new Promise(r => setTimeout(r, ms));
const resim = (r: string) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="${r}"/><circle cx="6.5" cy="2.5" r="1" fill="#fff8"/><path d="M0 9l3-4 2 2 2-3 2 3v2z" fill="#0003"/></svg>`);
const m = (id: string, renk: string, boyut: number, tur: 'photo' | 'video' = 'photo', sure = 0): Medya =>
  ({ id, uri: resim(renk), ad: `IMG_${id}.${tur === 'video' ? 'MOV' : 'HEIC'}`, tur, en: 4032, boy: 3024, sure, tarih: Date.UTC(2026, 6, +id.slice(0, 2)), degisim: 0, boyut });
export const BUYUK_VIDEO = 100e6, BUYUK_DOSYA = 50e6;
export const sor = async (b: string, x: string, _d: string) => window.confirm(`${b}\n${x}`);
export const alan = (): Alan => ({ bos: 9.4e9, toplam: 64e9 });
export async function medyaTara(ilerle: Ilerleme): Promise<MedyaSonuc> {
  for (let i = 1; i <= 5; i++) { ilerle(i / 5, `${i * 640} / 3200 öğe ölçüldü`); await bekle(120); }
  return { toplam: 3200, atlanan: 214, sinirli: false,
    gruplar: [
      kalaniSec([m('0101', '#7aa5c9', 3.1e6), m('0102', '#7aa5c9', 3.1e6), m('0103', '#7aa5c9', 3.1e6)], 'a'),
      kalaniSec([m('0501', '#c98f6b', 2.6e6), m('0502', '#c98f6b', 2.6e6)], 'b'),
      kalaniSec([m('0901', '#7d9b76', 184e6, 'video', 62), m('0902', '#7d9b76', 184e6, 'video', 62)], 'c')],
    buyukler: [m('1201', '#8d7fb0', 1.42e9, 'video', 412), m('1401', '#b08a7f', 640e6, 'video', 190), m('1701', '#6f9f9c', 212e6, 'video', 71)] };
}
export const medyaSil = async (_: Medya[]) => { await bekle(300); return true; };
const k = (id: string, name: string, tel: string, mail?: string): Kisi => ({ id, name, phoneNumbers: [{ number: tel }], emails: mail ? [{ email: mail }] : [] });
export async function kisiTara(): Promise<KisiSonuc> {
  await bekle(200);
  return { toplam: 486, sinirli: false, ...kisileriAyikla([
    k('1', 'Örnek Kişi', '0532 000 00 01', 'ornek@example.com'), k('2', 'Örnek Kişi', '+90 532 000 00 01'),
    k('3', 'Deneme Usta', '0533 000 00 02'), k('4', 'Deneme Usta', '05330000002'), k('5', 'deneme usta', '+905330000002'),
    k('6', 'Test Servis', '0212 000 00 03', 'a@example.com'), k('7', 'Test Servis', '0212 000 00 03', 'b@example.com')]) };
}
export const kisiSil = async (l: Kisi[]) => l.length;
export const yedekVar = () => true;
export const yedekPaylas = async () => {};
export async function dosyaTara(_: Ilerleme): Promise<{ klasor: string; dosyalar: Dosya[] } | null> {
  return { klasor: 'İndirilenler', dosyalar: [{ uri: '1', ad: 'kurulum-paketi.zip', boyut: 890e6 }, { uri: '2', ad: 'egitim-kaydi.mp4', boyut: 310e6 }] };
}
export const dosyaSil = async (l: Dosya[]) => l.map(d => d.uri);
let ayar: MailAyar | null = { url: 'https://script.google.com/macros/s/ornek/exec', anahtar: 'ornek' };
export const mailAyarOku = async () => ayar;
export const mailAyarYaz = async (a: MailAyar) => { ayar = a; };
let reklam = 1240;
export const mailIstek = async (_: MailAyar, i: 'say' | 'temizle') => {
  await bekle(200);
  const adet = i === 'say' ? reklam : Math.min(500, reklam);
  if (i === 'temizle') reklam -= adet;
  return { adet, kalan: reklam };
};
