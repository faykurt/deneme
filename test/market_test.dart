import 'dart:io';

import 'package:aklimda/kategori_gorunum.dart';
import 'package:aklimda/market/market_listesi.dart';
import 'package:aklimda/tarif/tarif_modeli.dart';
import 'package:aklimda/veri/depo.dart';
import 'package:aklimda/veri/modeller.dart';
import 'package:aklimda/ekranlar/market.dart';
import 'package:aklimda/ekranlar/notlar_ekrani.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

class _SahtePathProvider extends PathProviderPlatform with MockPlatformInterfaceMixin {
  final String yol;
  _SahtePathProvider(this.yol);
  @override
  Future<String?> getApplicationDocumentsPath() async => yol;
}

void main() {
  late Directory gecici;
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    await initializeDateFormatting('tr');
    gecici = await Directory.systemTemp.createTemp('aklimda_market');
    PathProviderPlatform.instance = _SahtePathProvider(gecici.path);
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
    await databaseFactory.setDatabasesPath(gecici.path);
    await Depo.instance.ac();
  });
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    await MarketListesi.instance.yukle();
  });
  tearDownAll(() => gecici.delete(recursive: true));

  test('Satır ayrıştırma: miktar, birim ve ad', () {
    var m = MarketListesi.ayir('2 patates')!;
    expect([m.miktar, m.birim, m.ad], [2.0, '', 'patates']);
    m = MarketListesi.ayir('1,5 su bardağı süt')!;
    expect([m.miktar, m.birim, m.ad], [1.5, 'su bardağı', 'süt']);
    m = MarketListesi.ayir('1 kg un')!;
    expect([m.miktar, m.birim, m.ad], [1000.0, 'g', 'un']);
    m = MarketListesi.ayir('yarım demet maydanoz')!;
    expect([m.miktar, m.birim, m.ad], [0.5, 'demet', 'maydanoz']);
    m = MarketListesi.ayir('tuz')!;
    expect([m.miktar, m.ad], [null, 'tuz']);
    m = MarketListesi.ayir('3 adet yumurta')!;
    expect([m.miktar, m.birim, m.ad], [3.0, '', 'yumurta']);
  });

  test('Aynı malzeme toplanır: 2 patates + 3 patates = 5 patates; gram ve kg birleşir', () async {
    final l = MarketListesi.instance;
    await l.ekle('2 patates');
    await l.ekle('3 Patates');
    expect(l.maddeler.length, 1);
    expect(l.maddeler.first.etiket, '5 Patates'.replaceFirst('P', 'p'));
    await l.ekle('300 gr un');
    await l.ekle('1 kg un');
    expect(l.maddeler.firstWhere((m) => m.ad == 'un').etiket, '1,3 kg un');
    // farklı birim ayrı satır
    await l.ekle('2 su bardağı un');
    expect(l.maddeler.where((m) => m.ad == 'un').length, 2);
  });

  test('Alınan madde işaretlenir, temizlenir; yeniden gerekirse listeye döner; kalıcıdır', () async {
    final l = MarketListesi.instance;
    await l.ekle('2 domates');
    await l.alindiYap(l.maddeler.first, true);
    expect(l.alinmayanSayisi, 0);
    await l.ekle('1 domates');
    expect(l.maddeler.first.alindi, isFalse);
    expect(l.maddeler.first.etiket, '1 domates');
    await l.alindiYap(l.maddeler.first, true);
    await l.alinanlariTemizle();
    expect(l.maddeler, isEmpty);
    await l.cokEkle(['süt', '2 yumurta']);
    await l.yukle();
    expect(l.maddeler.length, 2);
  });

  test('Eski liste notları düz nota çevrilir: maddeler metne yazılır', () async {
    final db = await databaseFactory.openDatabase(inMemoryDatabasePath);
    await db.execute('CREATE TABLE notlar (id TEXT PRIMARY KEY, metin TEXT, tur TEXT)');
    await db.execute('CREATE TABLE adimlar (id INTEGER PRIMARY KEY AUTOINCREMENT, not_id TEXT, sira INTEGER, metin TEXT, durum TEXT)');
    await db.insert('notlar', {'id': 'a', 'metin': 'Market', 'tur': 'liste'});
    await db.insert('notlar', {'id': 'b', 'metin': 'Düz', 'tur': 'not'});
    await db.insert('adimlar', {'not_id': 'a', 'sira': 0, 'metin': 'Süt', 'durum': 'yapildi'});
    await db.insert('adimlar', {'not_id': 'a', 'sira': 1, 'metin': 'Ekmek', 'durum': 'yapilacak'});
    await Depo.yukselt(db, 7, 8);
    final a = (await db.query('notlar', where: "id = 'a'")).first;
    expect(a['tur'], 'not');
    expect(a['metin'], 'Market\n☑ Süt\n☐ Ekmek');
    expect((await db.query('adimlar')).length, 0);
    expect((await db.query('notlar', where: "id = 'b'")).first['metin'], 'Düz');
    await db.close();
  });

  test('Yemek bölümlerine özel ikon gelir', () {
    expect(KategoriGorunum.varsayilanIkon('Tatlılar'), 'tatli');
    expect(KategoriGorunum.varsayilanIkon('Çorbalar'), 'corba');
    expect(KategoriGorunum.varsayilanIkon('Ana yemekler'), 'anayemek');
    expect(KategoriGorunum.varsayilanIkon('İçecekler'), 'icecek');
    expect(KategoriGorunum.varsayilanIkon('Hamur işleri'), 'hamur');
    expect(KategoriGorunum.varsayilanIkon('Kahvaltılıklar'), 'kahvalti');
    expect(KategoriGorunum.varsayilanIkon('Salatalar'), 'salata');
    expect(KategoriGorunum.varsayilanIkon('Diğer tarifler'), 'tarifdiger');
    expect(KategoriGorunum.varsayilanIkon('Yemek'), 'yemek');
  });

  test('Tarif düzenleme: süre, kişi, kategori değişir; not yeni bölüme taşınır; yeni kapak eskisinin yerine geçer', () async {
    final depo = Depo.instance;
    final kapak1 = File('${gecici.path}/k1.jpg')..writeAsBytesSync([1, 2, 3]);
    final kapak2 = File('${gecici.path}/k2.jpg')..writeAsBytesSync([4, 5, 6]);
    final n = await depo.tarifEkle(const Tarif(baslik: 'Düzenlenecek', kategori: 'Tatlılar', toplamDk: 20, malzemeler: ['un']),
        kapakDosya: kapak1.path);
    final eskiKapak = n.fotograflar.first;
    final yeni = n.tarif!.duzenle(toplamDk: 45, kisi: '6 kişilik', kategori: 'Ana yemekler');
    await depo.tarifiDuzenle(n.id, yeni, yeniKapak: kapak2.path);
    final g = depo.notlar.firstWhere((x) => x.id == n.id);
    expect(g.tarif!.sure, 45);
    expect(g.tarif!.kisi, '6 kişilik');
    expect(g.tarif!.kategori, 'Ana yemekler');
    final yemek = depo.agac.anaKategoriler.firstWhere((k) => k.ad == 'Yemek');
    final bolum = depo.agac.altlari(yemek.id).firstWhere((k) => k.ad == 'Ana yemekler');
    expect(g.kategoriIdler, [bolum.id]);
    expect(g.fotograflar.length, 1);
    expect(g.fotograflar.first, isNot(eskiKapak));
    expect(File(eskiKapak).existsSync(), isFalse);
    expect(File(g.fotograflar.first).readAsBytesSync(), [4, 5, 6]);
  });

  testWidgets('Yemek kitabının alt klasör satırlarında bölümün özel ikonu görünür', (t) async {
    final depo = Depo.instance;
    await t.runAsync(() async {
      await depo.tarifEkle(const Tarif(baslik: 'İkon Tatlısı', kategori: 'Tatlılar'));
      await depo.tarifEkle(const Tarif(baslik: 'İkon Çorbası', kategori: 'Çorbalar'));
    });
    final yemek = depo.agac.anaKategoriler.firstWhere((k) => k.ad == 'Yemek');
    await t.pumpWidget(MaterialApp(home: Scaffold(body: KategoriGovdesi(kategori: yemek))));
    await t.pump();
    expect(find.byIcon(Icons.cake_outlined), findsOneWidget);
    expect(find.byIcon(Icons.soup_kitchen_outlined), findsOneWidget);
  });

  testWidgets('Ana sayfadaki market kartı bekleyen tüm maddeleri tam yazar (kısaltmaz)', (t) async {
    final l = MarketListesi.instance;
    await t.runAsync(() => l.cokEkle(['süt', 'ekmek', 'yumurta', 'peynir', 'zeytin', 'domates', 'salatalık']));
    await t.pumpWidget(const MaterialApp(home: Scaffold(body: SingleChildScrollView(child: MarketKarti()))));
    await t.pump();
    for (final m in ['süt', 'ekmek', 'yumurta', 'peynir', 'zeytin', 'domates', 'salatalık']) {
      expect(find.text('• $m'), findsOneWidget, reason: m);
    }
    expect(find.textContaining('madde daha'), findsNothing);
  });

  test('Kategori silinirken notlar başka kategoriye taşınabilir ya da Kategorisiz\'e düşer', () async {
    final depo = Depo.instance;
    final a = await depo.kategoriEkle('Silinecek A');
    final b = await depo.kategoriEkle('Hedef B');
    final c = await depo.kategoriEkle('Silinecek C');
    final n1 = await depo.notEkle(metin: 'tasinacak', kaynak: Kaynak.yazili, kategoriIdler: [a]);
    final n2 = await depo.notEkle(metin: 'dusecek', kaynak: Kaynak.yazili, kategoriIdler: [c]);
    await depo.kategoriSil(a, tasiHedef: b);
    await depo.kategoriSil(c);
    expect(depo.notlar.firstWhere((x) => x.id == n1.id).kategoriIdler, [b]);
    expect(depo.notlar.firstWhere((x) => x.id == n2.id).kategoriIdler, isEmpty);
  });

  testWidgets('Yemek bölümüne basılı tutunca menü açılır: ad, ikon/renk, sil', (t) async {
    final depo = Depo.instance;
    await t.runAsync(() => depo.tarifEkle(const Tarif(baslik: 'Menü Tatlısı', kategori: 'Tatlılar')));
    final yemek = depo.agac.anaKategoriler.firstWhere((k) => k.ad == 'Yemek');
    await t.pumpWidget(MaterialApp(home: Scaffold(body: KategoriGovdesi(kategori: yemek))));
    await t.pump();
    await t.longPress(find.text('Tatlılar'));
    await t.pump(const Duration(milliseconds: 400));
    expect(find.text('Adını değiştir'), findsOneWidget);
    expect(find.text('İkon, renk ve kapak'), findsOneWidget);
    expect(find.text('Sil'), findsOneWidget);
  });
}
