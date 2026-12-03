import 'package:material_ui/material_ui.dart';

import 'veri/modeller.dart';

/// Kategorilerin varsayılan renkleri ve seçilebilir ikonları.
class KategoriGorunum {
  static const renkler = <Color>[
    Color(0xFF5B8DB8), // mavi
    Color(0xFFC0714F), // kiremit
    Color(0xFF7A9E5C), // yeşil
    Color(0xFF9B6FB5), // mor
    Color(0xFFC9A23E), // hardal
    Color(0xFF4FA3A0), // turkuaz
    Color(0xFFC25E7C), // gül
    Color(0xFF8A7F72), // taş
    Color(0xFF6E86C8), // çivit
    Color(0xFFB5683A), // kahve
  ];

  static Color varsayilanRenk(int id) => renkler[id.abs() % renkler.length];

  static const ikonlar = <String, IconData>{
    'is': Icons.work_outline,
    'okul': Icons.school_outlined,
    'ev': Icons.home_outlined,
    'hobi': Icons.palette_outlined,
    'yemek': Icons.restaurant_outlined,
    'proje': Icons.lightbulb_outline,
    'gunluk': Icons.checklist,
    'film': Icons.movie_outlined,
    'kitap': Icons.menu_book_outlined,
    'oyun': Icons.sports_esports_outlined,
    'alisveris': Icons.shopping_cart_outlined,
    'saglik': Icons.favorite_outline,
    'spor': Icons.fitness_center,
    'seyahat': Icons.flight_outlined,
    'para': Icons.account_balance_wallet_outlined,
    'aile': Icons.people_outline,
    'klasor': Icons.folder_outlined,
    // Yemek kitabının bölümleri
    'anayemek': Icons.dinner_dining_outlined,
    'corba': Icons.soup_kitchen_outlined,
    'tatli': Icons.cake_outlined,
    'salata': Icons.eco_outlined,
    'hamur': Icons.bakery_dining_outlined,
    'kahvalti': Icons.egg_alt_outlined,
    'icecek': Icons.local_cafe_outlined,
    'tarifdiger': Icons.ramen_dining_outlined,
  };

  /// Adına bakarak uygun varsayılan ikon anahtarı; bulunamazsa null.
  static String? varsayilanIkon(String ad) {
    final a = ad.replaceAll('İ', 'i').replaceAll('I', 'ı').toLowerCase();
    const eslesme = <String, List<String>>{
      'anayemek': ['ana yemek'],
      'corba': ['çorba'],
      'tatli': ['tatlı', 'tatlılar'],
      'salata': ['salata'],
      'hamur': ['hamur', 'börek'],
      'kahvalti': ['kahvaltı'],
      'icecek': ['içecek'],
      'tarifdiger': ['diğer tarif'],
      'is': ['iş', 'is ', 'çalış', 'toplantı'],
      'okul': ['tez', 'okul', 'ders', 'sınav', 'eğitim'],
      'ev': ['ev', 'dekor', 'ev işi'],
      'hobi': ['hobi', 'sanat', 'müzik'],
      'yemek': ['yemek', 'tarif', 'mutfak'],
      'proje': ['proje', 'fikir'],
      'gunluk': ['günlük', 'yapılacak', 'liste'],
      'film': ['film', 'dizi', 'sinema'],
      'kitap': ['kitap', 'okuma'],
      'oyun': ['oyun'],
      'alisveris': ['alışveriş', 'market', 'satın'],
      'saglik': ['sağlık', 'doktor', 'ilaç'],
      'spor': ['spor', 'egzersiz', 'koşu'],
      'seyahat': ['seyahat', 'gezi', 'tatil'],
      'para': ['para', 'finans', 'fatura', 'bütçe'],
      'aile': ['aile', 'arkadaş', 'dost'],
    };
    for (final e in eslesme.entries) {
      for (final k in e.value) {
        if (a == k.trim() || (k.length > 3 && a.contains(k))) return e.key;
      }
    }
    return null;
  }

  static IconData ikon(String? anahtar) => ikonlar[anahtar] ?? Icons.folder_outlined;

  /// İkon anahtarı hazır ikonlardan biri değilse kullanıcının seçtiği emojidir.
  static bool emojiMi(String? anahtar) => anahtar != null && anahtar.isNotEmpty && !ikonlar.containsKey(anahtar);

  /// Klavyeden gelen metnin ilk emojisini (ya da ilk karakterini) döner; boşsa null.
  static String? ilkEmoji(String metin) {
    final t = metin.trim();
    if (t.isEmpty) return null;
    return t.characters.first;
  }
}

/// Kategorinin simgesi: emoji seçildiyse emoji, yoksa ikon.
Widget kategoriSimgesi(KategoriAgaci agac, int id, {double size = 20, Color? renk}) {
  final e = agac.emojiOf(id);
  if (e != null) return Text(e, style: TextStyle(fontSize: size * 0.9, height: 1.1));
  return Icon(agac.ikonOf(id), size: size, color: renk);
}
