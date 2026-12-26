/**
 * Süpürge — Gmail reklam temizleyici. Kendi Google hesabında çalışır.
 * Mailleri kalıcı silmez, Çöp Kutusu'na taşır (Gmail 30 gün saklar).
 */
const GUN = 3; // Bu kadar günden yeni reklamlara dokunma

// Reklam sekmesinde olsa bile korunacak konular
const KORU = ['fatura', 'invoice', 'ekstre', 'dekont', 'makbuz', 'sipariş', 'siparis', 'order', 'kargo',
  'bilet', 'rezervasyon', 'randevu', 'poliçe', 'sözleşme', 'şifre', 'password', 'iade'];

const SORGU = 'category:promotions older_than:' + GUN + 'd -is:starred -is:important -has:attachment ' +
  KORU.map(k => '-subject:' + k).join(' ');

/** 1) Bunu bir kez çalıştır: günlük temizliği kurar ve anahtarını yazar. */
function kur() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'gunlukTemizlik')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('gunlukTemizlik').timeBased().everyDays(1).atHour(4).create();
  const ayar = PropertiesService.getScriptProperties();
  if (!ayar.getProperty('ANAHTAR')) ayar.setProperty('ANAHTAR', Utilities.getUuid() + Utilities.getUuid());
  console.log('Günlük temizlik kuruldu. Uygulamaya yazacağın anahtar:\n' + ayar.getProperty('ANAHTAR'));
}

/** Silmeden önce ne silineceğini görmek için: ilk 30 konuyu yazar, hiçbir şeyi değiştirmez. */
function onizle() {
  GmailApp.search(SORGU, 0, 30).forEach(t => console.log(t.getFirstMessageSubject()));
}

/** Günlük temizliği kapatır. */
function durdur() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
}

function gunlukTemizlik() { temizle_(5000, 240); }

function temizle_(enFazla, saniye) {
  const bitis = Date.now() + saniye * 1000;
  let adet = 0, atla = 0;
  while (adet < enFazla && Date.now() < bitis) {
    const konular = GmailApp.search(SORGU, atla, 100);
    if (!konular.length) break;
    const sil = konular.filter(t => !t.hasStarredMessages() && !t.isImportant());
    if (sil.length) GmailApp.moveThreadsToTrash(sil);
    adet += sil.length;
    atla += konular.length - sil.length;
  }
  return adet;
}

function say_() {
  let n = 0;
  while (n < 2000) {
    const k = GmailApp.search(SORGU, n, 500).length;
    n += k;
    if (k < 500) break;
  }
  return n;
}

/** Telefondaki uygulama buraya bağlanır. Anahtar yanlışsa hiçbir şey yapmaz. */
function doPost(e) {
  let sonuc;
  try {
    const istek = JSON.parse(e.postData.contents);
    const anahtar = PropertiesService.getScriptProperties().getProperty('ANAHTAR');
    if (!anahtar || istek.anahtar !== anahtar) sonuc = { hata: 'Anahtar yanlış.' };
    else if (istek.islem === 'say') { const n = say_(); sonuc = { adet: n, kalan: n }; }
    else if (istek.islem === 'temizle') { const n = temizle_(500, 40); sonuc = { adet: n, kalan: say_() }; }
    else sonuc = { hata: 'Bilinmeyen işlem.' };
  } catch (h) { sonuc = { hata: 'Gmail hatası: ' + h.message }; }
  return ContentService.createTextOutput(JSON.stringify(sonuc)).setMimeType(ContentService.MimeType.JSON);
}
