import assert from 'node:assert/strict';
import test from 'node:test';
import { boyutaGoreAyir, kalaniSec, kisileriAyikla, medyaAdaylari, telefonSade, vcard, boyutYaz, type Kisi, type Medya } from '../src/mantik.ts';
const m = (id: string, x: Partial<Medya> = {}): Medya => ({ id, uri: '', ad: id, tur: 'photo', en: 10, boy: 10, sure: 0, tarih: 1, degisim: 1, boyut: 5, ...x });
const k = (id: string, name: string, tel: string[], x: object = {}): Kisi => ({ id, name, phoneNumbers: tel.map(number => ({ number })), ...x });
const sil = (l: Kisi[]) => kisileriAyikla(l).gruplar.flatMap(g => g.silinecek.map(x => x.id)).sort();

test('telefon biçimleri eşitlenir', () => {
  for (const t of ['0532 111 22 33', '+90 532 111 22 33', '00905321112233', '532-111-2233']) assert.equal(telefonSade(t), '5321112233');
  assert.notEqual(telefonSade('+49 532 111 22 33'), '5321112233');
  assert.equal(telefonSade('112'), '112');
});
test('birebir ve alt küme kişi silinir, zengin olan kalır', () => {
  const r = kisileriAyikla([k('1', 'Ali', ['05321112233']), k('2', 'ALİ ', ['+905321112233'], { emails: [{ email: 'A@x.com' }] })]);
  assert.equal(r.gruplar[0].kalan.id, '2'); assert.deepEqual(r.gruplar[0].silinecek.map(x => x.id), ['1']);
});
test('bilgi kaybı olacaksa silinmez, elle listesine düşer', () => {
  const l = [k('1', 'Ali', ['05321112233'], { emails: [{ email: 'a@x.com' }] }), k('2', 'Ali', ['05321112233'], { company: 'X' })];
  assert.deepEqual(sil(l), []); assert.equal(kisileriAyikla(l).elle.length, 1);
});
test('adaş, farklı ad, resimli kopya ve boş kayıt silinmez', () => {
  assert.deepEqual(sil([k('1', 'Ali', ['0532']), k('2', 'Ali', ['0533'])]), []);
  assert.deepEqual(sil([k('1', 'Ali', ['0532']), k('2', 'Veli', ['0532'])]), []);
  assert.deepEqual(sil([k('1', 'Ali', ['0532'], { nickname: 'x', company: 'y' }), k('2', 'Ali', ['0532'], { imageAvailable: true })]), []);
  assert.deepEqual(sil([k('1', 'Ali', []), k('2', 'Ali', [])]), []);
});
test('üç aynı kayıttan tam olarak biri kalır', () => assert.equal(sil([k('1', 'A', ['5']), k('2', 'A', ['5']), k('3', 'A', ['5'])]).length, 2));
test('adres kimlik ve etiket farkı kopyayı bozmaz', () => assert.equal(sil([
  k('1', 'A', ['5'], { addresses: [{ id: 'q', label: 'ev', city: 'İzmit' }] }), k('2', 'A', ['5'], { addresses: [{ id: 'z', label: 'iş', city: 'İzmit' }] })]).length, 1));
test('medya: boyutu okunamayan ve ağır çekim öğe gruba girmez', () => {
  const a = medyaAdaylari([m('1'), m('2', { boyut: null }), m('3'), m('4', { agirCekim: true }), m('5', { en: 11 })]);
  assert.deepEqual(a.map(g => g.map(x => x.id)), [['1', '2', '3']]);
  assert.deepEqual(boyutaGoreAyir(a[0]).map(g => g.map(x => x.id)), [['1', '3']]);
});
test('favori, canlı, en eski sırasıyla korunur', () => {
  assert.equal(kalaniSec([m('1', { tarih: 1 }), m('2', { tarih: 9, favori: true })], 'x').kalan.id, '2');
  assert.equal(kalaniSec([m('1', { tarih: 1 }), m('2', { tarih: 9, canli: true })], 'x').kalan.id, '2');
  assert.equal(kalaniSec([m('1', { tarih: 5 }), m('2', { tarih: 2 })], 'x').kalan.id, '2');
});
test('vcard kaçışları ve boyut yazımı', () => {
  assert.match(vcard([k('1', 'A; B, C', ['5'])]), /FN:A\\; B\\, C\r\nTEL:5\r\nEND:VCARD/);
  assert.equal(boyutYaz(1.42e9), '1,4 GB'); assert.equal(boyutYaz(0), '0 KB');
});
