import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Market listesindeki bir satır: "5 patates", "300 g un", "tuz".
class MarketMadde {
  String ad;
  double? miktar;
  String birim; // '' (adet), 'g', 'ml' ya da 'su bardağı' gibi toplanamayan birimler
  bool alindi;
  MarketMadde({required this.ad, this.miktar, this.birim = '', this.alindi = false});

  /// Aynı malzemeyi aynı birimle toplamak için anahtar.
  String get anahtar => '${MarketListesi.kucult(ad)}|$birim';

  String get etiket {
    final m = miktar;
    if (m == null) return ad;
    var deger = m;
    var b = birim;
    if (b == 'g' && deger >= 1000) {
      deger /= 1000;
      b = 'kg';
    } else if (b == 'ml' && deger >= 1000) {
      deger /= 1000;
      b = 'litre';
    }
    return [MarketListesi.sayiYaz(deger), if (b.isNotEmpty) b, ad].join(' ');
  }

  Map<String, Object?> toJson() => {'ad': ad, 'miktar': miktar, 'birim': birim, 'alindi': alindi};
  factory MarketMadde.fromJson(Map<String, dynamic> m) => MarketMadde(
        ad: m['ad'] as String,
        miktar: (m['miktar'] as num?)?.toDouble(),
        birim: (m['birim'] as String?) ?? '',
        alindi: m['alindi'] == true,
      );
}

/// Uygulamadaki tek, sabit market listesi. Tariflerin malzemeleri buraya eklenir; aynı malzeme toplanır.
class MarketListesi extends ChangeNotifier {
  MarketListesi._();
  static final instance = MarketListesi._();

  static const _anahtar = 'market_listesi';

  List<MarketMadde> maddeler = [];

  int get alinmayanSayisi => maddeler.where((m) => !m.alindi).length;

  Future<void> yukle() async {
    try {
      final p = await SharedPreferences.getInstance();
      final ham = p.getString(_anahtar);
      maddeler = ham == null
          ? []
          : (jsonDecode(ham) as List).map((e) => MarketMadde.fromJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      maddeler = [];
    }
    notifyListeners();
  }

  Future<void> _kaydet() async {
    notifyListeners();
    try {
      final p = await SharedPreferences.getInstance();
      await p.setString(_anahtar, jsonEncode(maddeler.map((m) => m.toJson()).toList()));
    } catch (_) {}
  }

  /// Bir satırı ("2 patates", "1 su bardağı un") listeye ekler; aynısı varsa miktarı artırır.
  Future<void> ekle(String satir) async {
    _ekleBellege(satir);
    await _kaydet();
  }

  /// Birden çok satırı tek seferde ekler (bir tarifin tüm malzemeleri gibi).
  Future<int> cokEkle(Iterable<String> satirlar) async {
    var n = 0;
    for (final s in satirlar) {
      if (_ekleBellege(s)) n++;
    }
    await _kaydet();
    return n;
  }

  bool _ekleBellege(String satir) {
    final yeni = ayir(satir);
    if (yeni == null) return false;
    final mevcut = maddeler.where((m) => m.anahtar == yeni.anahtar).firstOrNull;
    if (mevcut == null) {
      maddeler.insert(0, yeni);
      return true;
    }
    if (mevcut.alindi) {
      // Alınmış maddeye yeniden ihtiyaç var: yeni miktarla tekrar listeye döner.
      mevcut.alindi = false;
      mevcut.miktar = yeni.miktar;
    } else if (yeni.miktar != null) {
      mevcut.miktar = (mevcut.miktar ?? 0) + yeni.miktar!;
    }
    return true;
  }

  Future<void> alindiYap(MarketMadde m, bool alindi) async {
    m.alindi = alindi;
    await _kaydet();
  }

  Future<void> sil(MarketMadde m) async {
    maddeler.remove(m);
    await _kaydet();
  }

  Future<void> alinanlariTemizle() async {
    maddeler.removeWhere((m) => m.alindi);
    await _kaydet();
  }

  // ---- Satır ayrıştırma ----

  static String kucult(String s) => s.replaceAll('İ', 'i').replaceAll('I', 'ı').toLowerCase().trim();

  static String sayiYaz(double d) {
    if (d == d.roundToDouble()) return d.round().toString();
    final t = d.toStringAsFixed(2).replaceFirst(RegExp(r'0+$'), '').replaceFirst(RegExp(r'\.$'), '');
    return t.replaceAll('.', ',');
  }

  static const _birimler = <String, String>{
    'su bardağı': 'su bardağı',
    'çay bardağı': 'çay bardağı',
    'yemek kaşığı': 'yemek kaşığı',
    'tatlı kaşığı': 'tatlı kaşığı',
    'çay kaşığı': 'çay kaşığı',
    'kahve fincanı': 'kahve fincanı',
    'bardak': 'su bardağı',
    'kilogram': 'kg',
    'kilo': 'kg',
    'kg': 'kg',
    'gram': 'g',
    'gr': 'g',
    'g': 'g',
    'mililitre': 'ml',
    'ml': 'ml',
    'litre': 'lt',
    'lt': 'lt',
    'adet': '',
    'tane': '',
    'diş': 'diş',
    'demet': 'demet',
    'paket': 'paket',
    'kutu': 'kutu',
    'dilim': 'dilim',
    'tutam': 'tutam',
    'avuç': 'avuç',
    'kase': 'kase',
    'yaprak': 'yaprak',
    'dal': 'dal',
    'baş': 'baş',
    'kaşık': 'kaşık',
  };

  static double? _sayi(String s) {
    final t = s.trim().replaceAll(',', '.');
    if (t == 'yarım') return 0.5;
    if (t == 'çeyrek') return 0.25;
    final kesir = RegExp(r'^(\d+)\s*/\s*(\d+)$').firstMatch(t);
    if (kesir != null) {
      final b = double.parse(kesir.group(2)!);
      return b == 0 ? null : double.parse(kesir.group(1)!) / b;
    }
    return double.tryParse(t);
  }

  /// "2 yemek kaşığı salça" -> miktar 2, birim "yemek kaşığı", ad "salça". Miktarı olmayan satır olduğu gibi kalır.
  static MarketMadde? ayir(String satir) {
    var t = satir.trim().replaceAll(RegExp(r'\s+'), ' ');
    if (t.isEmpty) return null;
    final bas = RegExp(r'^(\d+\s*/\s*\d+|\d+(?:[.,]\d+)?|yarım|çeyrek)\s+(.*)$', caseSensitive: false).firstMatch(t);
    if (bas == null) return MarketMadde(ad: t);
    var miktar = _sayi(bas.group(1)!.toLowerCase());
    var geri = bas.group(2)!;
    if (miktar == null || geri.isEmpty) return MarketMadde(ad: t);
    var birim = '';
    final dusuk = kucult(geri);
    final adaylar = _birimler.keys.toList()..sort((a, b) => b.length.compareTo(a.length));
    for (final b in adaylar) {
      if (dusuk == b) break; // yalnızca birim kalıyorsa ad olarak bırak
      if (dusuk.startsWith('$b ')) {
        birim = _birimler[b]!;
        geri = geri.substring(b.length + 1).trim();
        break;
      }
    }
    if (birim == 'kg') {
      miktar *= 1000;
      birim = 'g';
    } else if (birim == 'lt') {
      miktar *= 1000;
      birim = 'ml';
    }
    if (geri.isEmpty) return MarketMadde(ad: t);
    return MarketMadde(ad: geri, miktar: miktar, birim: birim);
  }
}
