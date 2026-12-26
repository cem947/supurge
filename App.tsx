import { Image } from 'expo-image';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { boyutYaz, sureYaz, type Dosya, type Kisi, type KisiGrubu, type Medya, type MedyaGrubu } from './src/mantik';
import * as S from './src/servis';
import type { KisiSonuc, MailAyar, MedyaSonuc } from './src/tipler';

const acik = { zemin: '#F1F4F3', kart: '#FFFFFF', yazi: '#14211E', soluk: '#5A6B66', cizgi: '#DCE4E1', ana: '#0A6B57', anaYazi: '#FFFFFF', sil: '#B4371F', dolu: '#9DB0AA' };
const koyu: typeof acik = { zemin: '#0E1614', kart: '#182320', yazi: '#E8EFEC', soluk: '#9DAFA9', cizgi: '#2A3834', ana: '#5CCBAF', anaYazi: '#06231C', sil: '#F08A72', dolu: '#4C5F59' };
const useRenk = () => (useColorScheme() === 'dark' ? koyu : acik);

type Sayfa = 'ana' | 'medya' | 'kisi' | 'mail' | 'video' | 'dosya';
const hataYazi = (e: unknown) => (e instanceof Error ? e.message : String(e));
const topla = (l: { boyut?: number | null }[]) => l.reduce((t, x) => t + (x.boyut ?? 0), 0);

// Tarama sürerken ekranın kapanmasını önler.
function Uyanik() {
  useEffect(() => {
    activateKeepAwakeAsync('tarama').catch(() => {});
    return () => { Promise.resolve(deactivateKeepAwake('tarama')).catch(() => {}); };
  }, []);
  return null;
}

function Dugme({ yazi, onPress, tur = 'ana', kapali }: { yazi: string; onPress: () => void; tur?: 'ana' | 'sil' | 'sade'; kapali?: boolean }) {
  const r = useRenk();
  const dolgu = tur === 'sade' ? 'transparent' : tur === 'sil' ? r.sil : r.ana;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!kapali }} disabled={kapali} onPress={onPress}
      style={({ pressed }) => [s.dugme, { backgroundColor: dolgu, borderColor: tur === 'sade' ? r.cizgi : dolgu, opacity: kapali ? 0.4 : pressed ? 0.8 : 1 }]}>
      <Text style={[s.dugmeYazi, { color: tur === 'sade' ? r.yazi : r.anaYazi }]}>{yazi}</Text>
    </Pressable>
  );
}

function Satir({ baslik, alt, deger, onPress }: { baslik: string; alt: string; deger?: string; onPress: () => void }) {
  const r = useRenk();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.satir, { borderColor: r.cizgi, opacity: pressed ? 0.6 : 1 }]}>
      <View style={{ flex: 1 }}>
        <Text style={[s.satirBaslik, { color: r.yazi }]}>{baslik}</Text>
        <Text style={[s.kucuk, { color: r.soluk }]}>{alt}</Text>
      </View>
      {deger ? <Text style={[s.deger, { color: r.ana }]}>{deger}</Text> : null}
      <Text style={{ color: r.soluk, fontSize: 22 }}>›</Text>
    </Pressable>
  );
}

function Kart({ children }: { children: ReactNode }) {
  const r = useRenk();
  return <View style={[s.kart, { backgroundColor: r.kart }]}>{children}</View>;
}

function Secim({ secili }: { secili: boolean }) {
  const r = useRenk();
  return (
    <View style={[s.secim, { borderColor: secili ? r.sil : r.dolu, backgroundColor: secili ? r.sil : 'transparent' }]}>
      {secili ? <Text style={{ color: r.anaYazi, fontSize: 13, fontWeight: '800' }}>✓</Text> : null}
    </View>
  );
}

const degistir = (k: Set<string>, x: string) => { const y = new Set(k); if (!y.delete(x)) y.add(x); return y; };

function Uygulama() {
  const r = useRenk();
  const [sayfa, setSayfa] = useState<Sayfa>('ana');
  const [is, setIs] = useState<{ oran: number; yazi: string } | null>(null);
  const [mesaj, setMesaj] = useState<string[]>([]);
  const [alan, setAlan] = useState(S.alan);
  const [medya, setMedya] = useState<MedyaSonuc | null>(null);
  const [kisi, setKisi] = useState<KisiSonuc | null>(null);
  const [mail, setMail] = useState<number | null>(null);
  const [ayar, setAyar] = useState<MailAyar | null>(null);
  const [dosya, setDosya] = useState<{ klasor: string; dosyalar: Dosya[] } | null>(null);
  const [haric, setHaric] = useState<Set<string>>(new Set());   // otomatik silmeden çıkarılan gruplar
  const [secili, setSecili] = useState<Set<string>>(new Set()); // sorarak silinecekler

  useEffect(() => { S.mailAyarOku().then(setAyar).catch(() => {}); }, []);
  useEffect(() => {
    const b = BackHandler.addEventListener('hardwareBackPress', () => { if (sayfa === 'ana') return false; setSayfa('ana'); return true; });
    return () => b.remove();
  }, [sayfa]);

  const ilerle = useCallback((oran: number, yazi: string) => setIs({ oran, yazi }), []);
  const git = (p: Sayfa) => { setSecili(new Set()); setSayfa(p); };

  const mGrup = useMemo(() => medya?.gruplar.filter(g => !haric.has('m' + g.anahtar)) ?? [], [medya, haric]);
  const kGrup = useMemo(() => kisi?.gruplar.filter(g => !haric.has('k' + g.kalan.id)) ?? [], [kisi, haric]);
  const mSil = mGrup.flatMap(g => g.silinecek), kSil = kGrup.flatMap(g => g.silinecek);

  async function tara() {
    const n: string[] = [];
    setMesaj([]); setHaric(new Set()); setMedya(null); setKisi(null); setMail(null);
    ilerle(0, 'Kişiler okunuyor');
    try { setKisi(await S.kisiTara()); } catch (e) { n.push(hataYazi(e)); }
    try { setMedya(await S.medyaTara(ilerle)); } catch (e) { n.push(hataYazi(e)); }
    if (ayar) { ilerle(1, 'Reklam mailleri sayılıyor'); try { setMail((await S.mailIstek(ayar, 'say')).adet); } catch (e) { n.push(hataYazi(e)); } }
    setMesaj(n); setAlan(S.alan()); setIs(null);
  }

  async function temizle() {
    const n: string[] = [];
    if (mSil.length) {
      ilerle(0.2, 'Yinelenen fotoğraf ve videolar siliniyor');
      if (await S.medyaSil(mSil)) {
        n.push(`${mSil.length} yinelenen fotoğraf/video silindi (${boyutYaz(topla(mSil))}).`);
        const giden = new Set(mSil.map(m => m.id));
        setMedya(x => x && { ...x, gruplar: x.gruplar.filter(g => !mGrup.includes(g)), buyukler: x.buyukler.filter(v => !giden.has(v.id)) });
      } else n.push('Fotoğraf ve videolar silinmedi: onay verilmedi ya da sistem izin vermedi.');
    }
    if (kSil.length) {
      ilerle(0.6, 'Yinelenen kişiler siliniyor');
      try {
        const a = await S.kisiSil(kSil);
        n.push(a === kSil.length ? `${a} yinelenen kişi silindi, yedeği alındı.` : `${kSil.length} kişiden ${a} tanesi silinebildi.`);
        setKisi(await S.kisiTara());
      } catch (e) { n.push(hataYazi(e)); }
    }
    if (ayar && mail) {
      let toplam = 0, kalan = mail;
      try {
        for (let t = 0; t < 12 && kalan > 0; t++) {
          ilerle(0.7 + 0.3 * toplam / mail, `${toplam} reklam maili çöpe taşındı`);
          const y = await S.mailIstek(ayar, 'temizle');
          toplam += y.adet; kalan = y.kalan;
          if (!y.adet) break;
        }
      } catch (e) { n.push(hataYazi(e)); }
      if (toplam) n.push(`${toplam} reklam konusu Gmail çöp kutusuna taşındı.`);
      setMail(kalan);
    }
    setMesaj(n); setAlan(S.alan()); setIs(null);
  }

  async function videoSil(l: Medya[]) {
    // Fotoğraf arşivinin kendi onay penceresi de ayrıca çıkar.
    if (!(await S.sor(`${l.length} video silinsin mi?`, `${boyutYaz(topla(l))} yer açılacak.`, 'Sil'))) return;
    if (await S.medyaSil(l)) {
      const giden = new Set(l.map(m => m.id));
      setMedya(x => x && { ...x, buyukler: x.buyukler.filter(m => !giden.has(m.id)),
        gruplar: x.gruplar.filter(g => ![g.kalan, ...g.silinecek].some(m => giden.has(m.id))) });
      setMesaj([`${l.length} video silindi.`]); setSecili(new Set());
    } else setMesaj(['Videolar silinmedi.']);
  }

  async function klasorSec() {
    setMesaj([]);
    try { const d = await S.dosyaTara(ilerle); if (d) { setDosya(d); setSecili(new Set()); } } catch (e) { setMesaj([hataYazi(e)]); }
    setIs(null);
  }
  async function dosyaSil(l: Dosya[]) {
    if (!(await S.sor(`${l.length} dosya silinsin mi?`, `${boyutYaz(topla(l))} yer açılacak. Dosyalar kalıcı silinir, geri alınamaz.`, 'Kalıcı sil'))) return;
    const g = await S.dosyaSil(l);
    setDosya(d => d && { ...d, dosyalar: d.dosyalar.filter(x => !g.includes(x.uri)) });
    setSecili(new Set()); setAlan(S.alan());
    setMesaj([g.length === l.length ? `${g.length} dosya silindi.` : `${l.length} dosyadan ${g.length} tanesi silinebildi.`]);
  }

  const bildirim = mesaj.length ? (
    <View accessibilityLiveRegion="polite" style={[s.bildirim, { borderColor: r.ana, backgroundColor: r.kart }]}>
      {mesaj.map((m, i) => <Text key={i} style={[s.metin, { color: r.yazi }]}>{m}</Text>)}
    </View>
  ) : null;

  const calisiyor = is ? (
    <View style={{ gap: 8 }}>
      <Uyanik />
      <View style={[s.cubuk, { backgroundColor: r.cizgi, height: 8 }]}><View style={{ width: `${Math.round(is.oran * 100)}%`, backgroundColor: r.ana }} /></View>
      <Text style={[s.kucuk, { color: r.soluk }]}>{is.yazi}. Uygulamayı açık tut.</Text>
    </View>
  ) : null;

  const govde = () => {
    if (sayfa === 'medya') return <MedyaSayfa sonuc={medya} haric={haric} setHaric={setHaric} />;
    if (sayfa === 'kisi') return <KisiSayfa sonuc={kisi} haric={haric} setHaric={setHaric} />;
    if (sayfa === 'mail') return <MailSayfa ayar={ayar} sayi={mail} kaydet={async a => { const y = await S.mailIstek(a, 'say'); await S.mailAyarYaz(a); setAyar(a); setMail(y.adet); }} />;
    if (sayfa === 'video') {
      const l = medya?.buyukler ?? [], sec = l.filter(x => secili.has(x.id));
      return <SecimListesi bos={medya ? '100 MB’tan büyük video yok.' : 'Önce ana sayfadan telefonu tara.'} liste={l.map(v => ({ id: v.id, baslik: new Date(v.tarih).toLocaleDateString('tr-TR'), alt: `${v.ad} · ${sureYaz(v.sure)}`, boyut: v.boyut, resim: v.uri }))}
        secili={secili} setSecili={setSecili} alt={<Dugme tur="sil" kapali={!sec.length} yazi={sec.length ? `${sec.length} videoyu sil (${boyutYaz(topla(sec))})` : 'Silinecek videoları seç'} onPress={() => videoSil(sec)} />} ust={bildirim} />;
    }
    if (sayfa === 'dosya') {
      const l = dosya?.dosyalar ?? [], sec = l.filter(x => secili.has(x.uri));
      return <SecimListesi bos={dosya ? `“${dosya.klasor}” klasöründe 50 MB’tan büyük dosya yok.` : 'Bir klasör seç, örneğin “İndirilenler”. Uygulama yalnızca seçtiğin klasöre bakar.'}
        liste={l.map(d => ({ id: d.uri, baslik: d.ad, alt: dosya!.klasor, boyut: d.boyut }))} secili={secili} setSecili={setSecili}
        ust={<>{bildirim}{calisiyor}</>}
        alt={<><Dugme tur="sade" kapali={!!is} yazi={dosya ? 'Başka klasör seç' : 'Klasör seç'} onPress={klasorSec} />
          {l.length ? <Dugme tur="sil" kapali={!sec.length} yazi={sec.length ? `${sec.length} dosyayı sil (${boyutYaz(topla(sec))})` : 'Silinecek dosyaları seç'} onPress={() => dosyaSil(sec)} /> : null}</>} />;
    }
    const taranmis = medya || kisi || mail !== null;
    const isVar = mSil.length || kSil.length || (ayar && mail);
    const dolu = alan.toplam ? 1 - alan.bos / alan.toplam : 0;
    const acilacak = alan.toplam ? Math.min(topla(mSil) / alan.toplam, dolu) : 0;
    return (
      <ScrollView contentContainerStyle={s.icerik}>
        <Text accessibilityRole="header" style={[s.dev, { color: r.yazi }]}>{boyutYaz(alan.bos)} boş</Text>
        <View style={[s.cubuk, { backgroundColor: r.cizgi }]}>
          <View style={{ width: `${(dolu - acilacak) * 100}%`, backgroundColor: r.dolu }} />
          <View style={{ width: `${acilacak * 100}%`, minWidth: acilacak ? 4 : 0, backgroundColor: r.sil }} />
        </View>
        <Text style={[s.kucuk, { color: r.soluk, marginBottom: 12 }]}>
          {boyutYaz(alan.toplam)} toplam{mSil.length ? ` · kopyalar ${boyutYaz(topla(mSil))} kaplıyor` : ''}
        </Text>
        {calisiyor ?? <Dugme tur={isVar ? 'sade' : 'ana'} yazi={taranmis ? 'Yeniden tara' : 'Telefonu tara'} onPress={tara} />}
        {bildirim}
        <Text accessibilityRole="header" style={[s.bolum, { color: r.yazi }]}>Otomatik silinir</Text>
        <Kart>
          <Satir baslik="Yinelenen fotoğraf ve video" onPress={() => git('medya')} deger={medya ? String(mSil.length) : undefined}
            alt={medya ? (mSil.length ? `${boyutYaz(topla(mSil))}, her birinden bir tane kalır` : 'Kopya yok') : 'Taranmadı'} />
          <Satir baslik="Yinelenen kişiler" onPress={() => git('kisi')} deger={kisi ? String(kSil.length) : undefined}
            alt={kisi ? (kSil.length ? `${kisi.toplam} kişi içinde` : 'Güvenle silinecek kopya yok') : 'Taranmadı'} />
          <Satir baslik="Reklam mailleri" onPress={() => git('mail')} deger={ayar && mail !== null ? String(mail) : undefined}
            alt={!ayar ? 'Gmail bağlı değil, bağlamak için dokun' : mail === null ? 'Taranmadı' : mail ? 'Gmail çöp kutusuna taşınır' : 'Reklam yok'} />
          {isVar && !is ? <View style={{ paddingVertical: 14 }}><Dugme yazi="Hepsini temizle" onPress={temizle} /></View> : null}
        </Kart>
        <Text accessibilityRole="header" style={[s.bolum, { color: r.yazi }]}>Sana sorar</Text>
        <Kart>
          <Satir baslik="Büyük videolar" onPress={() => git('video')} deger={medya ? String(medya.buyukler.length) : undefined}
            alt={medya ? (medya.buyukler.length ? boyutYaz(topla(medya.buyukler)) : '100 MB’tan büyük video yok') : 'Taranmadı'} />
          <Satir baslik="Büyük dosyalar" onPress={() => git('dosya')} alt={dosya ? `${dosya.klasor}: ${dosya.dosyalar.length} dosya` : 'Bakılacak klasörü sen seçersin'} />
        </Kart>
        {medya?.sinirli || kisi?.sinirli ? <Text style={[s.kucuk, { color: r.sil }]}>Süpürge’ye yalnızca seçtiğin öğeler için izin verilmiş. Hepsini taramak için telefonun Ayarlar bölümünden tam erişim ver.</Text> : null}
        {medya?.atlanan ? <Text style={[s.kucuk, { color: r.soluk }]}>{medya.atlanan} öğe karşılaştırılmadı. Bunlar yalnızca iCloud’da duruyor ya da okunamadı.</Text> : null}
      </ScrollView>
    );
  };

  const basliklar: Record<Sayfa, string> = { ana: 'Süpürge', medya: 'Yinelenen fotoğraf ve video', kisi: 'Yinelenen kişiler', mail: 'Reklam mailleri', video: 'Büyük videolar', dosya: 'Büyük dosyalar' };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: r.zemin }}>
      <StatusBar style="auto" />
      <View style={s.ust}>
        {sayfa !== 'ana' ? <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => { setMesaj([]); setSayfa('ana'); }} style={s.geri}><Text style={{ color: r.ana, fontSize: 32, lineHeight: 34 }}>‹</Text></Pressable> : null}
        <Text style={[s.sayfaBaslik, { color: r.yazi }]}>{basliklar[sayfa]}</Text>
      </View>
      {govde()}
    </SafeAreaView>
  );
}

type Haric = { haric: Set<string>; setHaric: (x: Set<string>) => void };

function MedyaSayfa({ sonuc, haric, setHaric }: Haric & { sonuc: MedyaSonuc | null }) {
  const r = useRenk();
  const kare = (m: Medya, kalir: boolean, etkin: boolean) => (
    <View key={m.id} style={{ width: 92 }}>
      <Image source={{ uri: m.uri }} recyclingKey={m.id} contentFit="cover" style={[s.kare, { borderColor: kalir || !etkin ? r.ana : r.sil }]} />
      <Text style={[s.kucuk, { color: kalir || !etkin ? r.ana : r.sil, fontWeight: '700' }]}>{kalir || !etkin ? 'Kalacak' : 'Silinecek'}</Text>
    </View>
  );
  return (
    <FlatList<MedyaGrubu> data={sonuc?.gruplar ?? []} keyExtractor={g => g.anahtar} contentContainerStyle={s.icerik}
      ListHeaderComponent={<Text style={[s.metin, { color: r.soluk }]}>{!sonuc ? 'Önce ana sayfadan telefonu tara.' : sonuc.gruplar.length ? 'İçeriği birebir aynı olanlar. Silinmesini istemediğin grubu kapat.' : 'Birebir aynı fotoğraf ya da video yok.'}</Text>}
      renderItem={({ item: g }) => {
        const etkin = !haric.has('m' + g.anahtar);
        return (
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: etkin }} onPress={() => setHaric(degistir(haric, 'm' + g.anahtar))} style={[s.kart, s.grup, { backgroundColor: r.kart }]}>
            <View style={s.grupUst}><Text style={[s.satirBaslik, { color: r.yazi, flex: 1 }]}>{g.silinecek.length + 1} aynı {g.kalan.tur === 'video' ? 'video' : 'fotoğraf'} · {boyutYaz(topla(g.silinecek))} açılır</Text><Secim secili={etkin} /></View>
            <View style={s.kareler}>{kare(g.kalan, true, etkin)}{g.silinecek.slice(0, 5).map(m => kare(m, false, etkin))}</View>
            {g.silinecek.length > 5 ? <Text style={[s.kucuk, { color: r.soluk }]}>ve {g.silinecek.length - 5} kopya daha</Text> : null}
          </Pressable>
        );
      }} />
  );
}

const kisiAd = (k: Kisi) => k.name || [k.firstName, k.lastName].filter(Boolean).join(' ') || 'Adsız';
const kisiBilgi = (k: Kisi) => [...(k.phoneNumbers ?? []).map(t => t.number), ...(k.emails ?? []).map(e => e.email)].filter(Boolean).join(', ');

function KisiSayfa({ sonuc, haric, setHaric }: Haric & { sonuc: KisiSonuc | null }) {
  const r = useRenk();
  return (
    <FlatList<KisiGrubu> data={sonuc?.gruplar ?? []} keyExtractor={g => g.kalan.id} contentContainerStyle={s.icerik}
      ListHeaderComponent={<Text style={[s.metin, { color: r.soluk }]}>{!sonuc ? 'Önce ana sayfadan telefonu tara.' : sonuc.gruplar.length ? 'Adı aynı ve bütün bilgileri kalan kişide de bulunan kayıtlar. iPhone kişi notlarını uygulamalara göstermez; kopyada not varsa grubu kapat.' : 'Bilgi kaybı olmadan silinecek kopya yok.'}</Text>}
      renderItem={({ item: g }) => {
        const etkin = !haric.has('k' + g.kalan.id);
        return (
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: etkin }} onPress={() => setHaric(degistir(haric, 'k' + g.kalan.id))} style={[s.kart, s.grup, { backgroundColor: r.kart }]}>
            <View style={s.grupUst}><Text style={[s.satirBaslik, { color: r.yazi, flex: 1 }]}>{kisiAd(g.kalan)}</Text><Secim secili={etkin} /></View>
            <Text style={[s.metin, { color: r.ana }]}>Kalacak: {kisiBilgi(g.kalan)}</Text>
            {g.silinecek.map(k => <Text key={k.id} style={[s.metin, { color: etkin ? r.sil : r.ana }]}>{etkin ? 'Silinecek' : 'Kalacak'}: {kisiBilgi(k)}</Text>)}
          </Pressable>
        );
      }}
      ListFooterComponent={<View style={{ gap: 12 }}>
        {sonuc?.elle.length ? <>
          <Text style={[s.bolum, { color: r.yazi }]}>Elle birleştir</Text>
          <Text style={[s.metin, { color: r.soluk }]}>Bu kayıtların her birinde ayrı bir bilgi var, o yüzden silinmez. Telefonun Kişiler uygulamasından birleştirebilirsin.</Text>
          {sonuc.elle.map(l => <Kart key={l[0].id}><View style={s.grup}><Text style={[s.satirBaslik, { color: r.yazi }]}>{kisiAd(l[0])}</Text>
            {l.map(k => <Text key={k.id} style={[s.metin, { color: r.soluk }]}>{kisiBilgi(k)}</Text>)}</View></Kart>)}
        </> : null}
        {S.yedekVar() ? <Dugme tur="sade" yazi="Son silinen kişilerin yedeğini aç" onPress={() => { S.yedekPaylas().catch(() => {}); }} /> : null}
      </View>} />
  );
}

function MailSayfa({ ayar, sayi, kaydet }: { ayar: MailAyar | null; sayi: number | null; kaydet: (a: MailAyar) => Promise<void> }) {
  const r = useRenk();
  const [url, setUrl] = useState(ayar?.url ?? ''), [anahtar, setAnahtar] = useState(ayar?.anahtar ?? '');
  const [durum, setDurum] = useState(''), [mesgul, setMesgul] = useState(false);
  const kutu = [s.kutu, { borderColor: r.dolu, color: r.yazi, backgroundColor: r.kart }];
  return (
    <ScrollView contentContainerStyle={s.icerik} keyboardShouldPersistTaps="handled">
      <Text style={[s.metin, { color: r.soluk }]}>Gmail’in Tanıtımlar sekmesindeki 3 günden eski mailler her gece çöp kutusuna taşınır. Yıldızlı, önemli, ekli maillere ve konusunda fatura, sipariş, kargo gibi sözcükler geçenlere dokunulmaz. Çöpteki mail 30 gün boyunca geri alınabilir.</Text>
      {ayar && sayi !== null ? <Text style={[s.dev, { color: r.yazi }]}>{sayi} reklam</Text> : null}
      <Text style={[s.satirBaslik, { color: r.yazi }]}>Web uygulaması adresi</Text>
      <TextInput accessibilityLabel="Web uygulaması adresi" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://script.google.com/macros/s/…/exec" placeholderTextColor={r.soluk} style={kutu} />
      <Text style={[s.satirBaslik, { color: r.yazi }]}>Anahtar</Text>
      <TextInput accessibilityLabel="Anahtar" value={anahtar} onChangeText={setAnahtar} autoCapitalize="none" autoCorrect={false} secureTextEntry placeholder="kur işlevinin yazdığı anahtar" placeholderTextColor={r.soluk} style={kutu} />
      <Dugme kapali={mesgul || !url.trim() || !anahtar.trim()} yazi={mesgul ? 'Bağlanıyor' : ayar ? 'Kaydet ve yeniden say' : 'Bağlan'} onPress={async () => {
        setMesgul(true); setDurum('');
        try { await kaydet({ url: url.trim(), anahtar: anahtar.trim() }); setDurum('Gmail bağlandı.'); } catch (e) { setDurum(hataYazi(e)); }
        setMesgul(false);
      }} />
      {durum ? <Text accessibilityLiveRegion="polite" style={[s.metin, { color: r.yazi }]}>{durum}</Text> : null}
    </ScrollView>
  );
}

type Oge = { id: string; baslik: string; alt: string; boyut?: number | null; resim?: string };
function SecimListesi({ liste, secili, setSecili, bos, ust, alt }: { liste: Oge[]; secili: Set<string>; setSecili: (x: Set<string>) => void; bos: string; ust?: ReactNode; alt: ReactNode }) {
  const r = useRenk();
  return (
    <View style={{ flex: 1 }}>
      <FlatList data={liste} keyExtractor={x => x.id} contentContainerStyle={s.icerik} ListHeaderComponent={<View style={{ gap: 10 }}>{ust}</View>}
        ListEmptyComponent={<Text style={[s.metin, { color: r.soluk }]}>{bos}</Text>}
        renderItem={({ item: x }) => (
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: secili.has(x.id) }} onPress={() => setSecili(degistir(secili, x.id))} style={[s.kart, s.oge, { backgroundColor: r.kart }]}>
            {x.resim ? <Image source={{ uri: x.resim }} recyclingKey={x.id} contentFit="cover" style={s.mini} /> : null}
            <View style={{ flex: 1 }}><Text numberOfLines={2} style={[s.satirBaslik, { color: r.yazi }]}>{x.baslik}</Text><Text numberOfLines={1} style={[s.kucuk, { color: r.soluk }]}>{x.alt}</Text></View>
            <Text style={[s.deger, { color: r.yazi }]}>{x.boyut ? boyutYaz(x.boyut) : 'ağır çekim'}</Text><Secim secili={secili.has(x.id)} />
          </Pressable>
        )} />
      <View style={[s.altCubuk, { borderColor: r.cizgi }]}>{alt}</View>
    </View>
  );
}

export default function App() { return <SafeAreaProvider><Uygulama /></SafeAreaProvider>; }

const s = StyleSheet.create({
  ust: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 52, gap: 6 },
  geri: { width: 44, height: 44, marginLeft: -16, alignItems: 'center', justifyContent: 'center' },
  sayfaBaslik: { fontSize: 18, fontWeight: '700', flexShrink: 1 },
  icerik: { paddingHorizontal: 20, paddingBottom: 32, gap: 12 },
  dev: { fontSize: 38, fontWeight: '800', letterSpacing: -1, marginTop: 8 },
  cubuk: { height: 18, borderRadius: 5, flexDirection: 'row', overflow: 'hidden' },
  bolum: { fontSize: 17, fontWeight: '700', marginTop: 14 },
  kart: { borderRadius: 14, paddingHorizontal: 16 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 66, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  satirBaslik: { fontSize: 16, fontWeight: '600' },
  kucuk: { fontSize: 13, lineHeight: 18 },
  metin: { fontSize: 15, lineHeight: 21 },
  deger: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dugme: { minHeight: 50, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  dugmeYazi: { fontSize: 16, fontWeight: '700' },
  bildirim: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 4 },
  grup: { paddingVertical: 14, gap: 8 },
  grupUst: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kareler: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kare: { width: 92, height: 92, borderRadius: 8, borderWidth: 3 },
  mini: { width: 54, height: 54, borderRadius: 8 },
  oge: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  secim: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  kutu: { borderWidth: 1, borderRadius: 12, minHeight: 50, paddingHorizontal: 14, fontSize: 16 },
  altCubuk: { padding: 16, gap: 10, borderTopWidth: StyleSheet.hairlineWidth },
});
