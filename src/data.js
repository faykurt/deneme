// Sabit veriler: sınav yapısı, ders adları, varsayılan konu listesi (taslak, uygulamada düzenlenebilir).

export const DNAME = { tr: 'Türkçe', sos: 'Sosyal', mat: 'Matematik', geo: 'Geometri', fiz: 'Fizik', kim: 'Kimya', bio: 'Biyoloji' };
export const SN = { D: 'Doğru', Y: 'Yanlış', B: 'Boş', U: 'Okunmadı' };
export const L = ['A', 'B', 'C', 'D', 'E'];
export const TOTAL = { TYT: 120, AYT: 80 };

// Her testin içindeki dersler: [ders, ilk soru no, son soru no]
export const STRUCT = {
  TYT: [
    { id: 'tr', name: 'Türkçe Testi', ders: [['tr', 1, 40]] },
    { id: 'sos', name: 'Sosyal Bilimler Testi', ders: [['sos', 1, 20]] },
    { id: 'mt', name: 'Temel Matematik Testi', ders: [['mat', 1, 30], ['geo', 31, 40]] },
    { id: 'fen', name: 'Fen Bilimleri Testi', ders: [['fiz', 1, 7], ['kim', 8, 14], ['bio', 15, 20]] }
  ],
  AYT: [
    { id: 'mt', name: 'Matematik Testi', ders: [['mat', 1, 30], ['geo', 31, 40]] },
    { id: 'fen', name: 'Fen Bilimleri Testi', ders: [['fiz', 1, 14], ['kim', 15, 27], ['bio', 28, 40]] }
  ]
};
export const COLS = { TYT: ['tr', 'sos', 'mat', 'geo', 'fiz', 'kim', 'bio'], AYT: ['mat', 'geo', 'fiz', 'kim', 'bio'] };
export const RROWS = { TYT: ['tr', 'sos', 'MAT', 'fiz', 'kim', 'bio'], AYT: ['MAT', 'fiz', 'kim', 'bio'] };
export const DIST = {
  TYT: [['Türkçe', '40'], ['Sosyal', '20'], ['Matematik', '40 (Matematik 1–30, Geometri 31–40)'], ['Fen', '20 (Fizik 1–7, Kimya 8–14, Biyoloji 15–20)'], ['Toplam', '120']],
  AYT: [['Matematik', '40 (Matematik 1–30, Geometri 31–40)'], ['Fen', '40 (Fizik 1–14, Kimya 15–27, Biyoloji 28–40)'], ['Toplam', '80']]
};

export function testById(type, id) { return STRUCT[type].filter(t => t.id === id)[0]; }
export function testMax(type, id) { const t = testById(type, id); return t.ders[t.ders.length - 1][2]; }
export function dersOf(type, id, no) {
  const t = testById(type, id);
  for (const d of t.ders) if (no >= d[1] && no <= d[2]) return d[0];
  return null;
}

// Konu adı gösterimi: "Problemler › Yaş Problemleri" -> "Yaş Problemleri"
export function leaf(t) { return String(t).split(' › ').pop(); }

// Varsayılan konu listeleri. Bunlar benim bilgimle yazılmış TASLAK listelerdir (resmî MEB/ÖSYM belgesinden alınmadı).
export const TOPICS_DEFAULT = {
  TYT: {
    tr: [
      'Sözcükte Anlam', 'Deyimler ve Atasözleri', 'Cümlede Anlam', 'Paragrafta Ana Düşünce', 'Paragraf Tamamlama', 'Paragraf Yapısı',
      'Anlatım Biçimleri', 'Düşünceyi Geliştirme Yolları', 'Ses Bilgisi', 'Yazım Kuralları', 'Noktalama İşaretleri', 'Sözcükte Yapı',
      'İsimler', 'Sıfatlar', 'Zamirler', 'Zarflar', 'Edat, Bağlaç, Ünlem', 'Fiiller', 'Ek Fiil', 'Fiilimsiler', 'Fiilde Çatı',
      'Cümlenin Ögeleri', 'Cümle Türleri', 'Anlatım Bozukluğu', 'Söz Sanatları', 'Metin Türleri'
    ],
    sos: [
      'Tarih › Tarih Bilimi', 'Tarih › İlk Türk Devletleri', 'Tarih › İlk Türk-İslam Devletleri', 'Tarih › Osmanlı Kuruluş Dönemi',
      'Tarih › Osmanlı Yükselme Dönemi', 'Tarih › Osmanlı Duraklama ve Gerileme', 'Tarih › Osmanlı Kültür ve Medeniyeti', 'Tarih › XX. Yüzyıl Başlarında Osmanlı',
      'Tarih › Kurtuluş Savaşı', 'Tarih › Atatürk İnkılapları', 'Tarih › Atatürk İlkeleri', 'Tarih › Atatürk Dönemi Dış Politika', 'Tarih › II. Dünya Savaşı ve Soğuk Savaş',
      'Coğrafya › Doğa ve İnsan', 'Coğrafya › Dünya\'nın Şekli ve Hareketleri', 'Coğrafya › Harita Bilgisi', 'Coğrafya › Coğrafi Konum', 'Coğrafya › İklim Bilgisi',
      'Coğrafya › Yerşekilleri', 'Coğrafya › Nüfus', 'Coğrafya › Yerleşme', 'Coğrafya › Ekonomik Faaliyetler', 'Coğrafya › Doğal Afetler', 'Coğrafya › Çevre ve Toplum',
      'Felsefe › Felsefenin Alanı', 'Felsefe › Bilgi Felsefesi', 'Felsefe › Varlık Felsefesi', 'Felsefe › Ahlak Felsefesi', 'Felsefe › Sanat Felsefesi',
      'Felsefe › Din Felsefesi', 'Felsefe › Siyaset Felsefesi', 'Felsefe › Bilim Felsefesi',
      'Din Kültürü › Bilgi ve İnanç', 'Din Kültürü › İslam ve İbadet', 'Din Kültürü › Ahlak ve Değerler', 'Din Kültürü › Hz. Muhammed\'in Hayatı',
      'Din Kültürü › Vahiy ve Akıl', 'Din Kültürü › Dinler ve Mezhepler', 'Din Kültürü › Kur\'an-ı Kerim ve Yorumu'
    ],
    mat: [
      'Temel Kavramlar', 'Sayı Basamakları', 'Bölme ve Bölünebilme', 'EBOB-EKOK', 'Rasyonel Sayılar', 'Basit Eşitsizlikler', 'Mutlak Değer',
      'Üslü Sayılar', 'Köklü Sayılar', 'Çarpanlara Ayırma', 'Oran-Orantı', 'Denklem Çözme',
      'Problemler › Sayı Problemleri', 'Problemler › Kesir Problemleri', 'Problemler › Yaş Problemleri', 'Problemler › İşçi Problemleri',
      'Problemler › Hız Problemleri', 'Problemler › Yüzde Problemleri', 'Problemler › Karışım Problemleri', 'Problemler › Tablo ve Grafik Problemleri',
      'Kümeler', 'Kartezyen Çarpım', 'Mantık', 'Fonksiyonlar', 'Polinomlar', 'İkinci Dereceden Denklemler', 'Permütasyon', 'Kombinasyon', 'Olasılık', 'İstatistik'
    ],
    geo: [
      'Doğruda ve Üçgende Açılar', 'Üçgenler › Dik Üçgen', 'Üçgenler › İkizkenar ve Eşkenar Üçgen', 'Üçgenler › Açıortay', 'Üçgenler › Kenarortay',
      'Üçgenler › Benzerlik', 'Üçgenler › Alan', 'Çokgenler', 'Dörtgenler › Paralelkenar', 'Dörtgenler › Dikdörtgen ve Kare', 'Dörtgenler › Yamuk', 'Dörtgenler › Deltoid',
      'Çember ve Daire', 'Analitik Geometri', 'Katı Cisimler', 'Çevre ve Alan Hesapları'
    ],
    fiz: [
      'Fizik Bilimine Giriş', 'Madde ve Özellikleri', 'Hareket', 'Kuvvet ve Newton\'ın Hareket Yasaları', 'İş, Güç ve Enerji', 'Isı ve Sıcaklık', 'Genleşme',
      'Basınç', 'Kaldırma Kuvveti', 'Elektrostatik', 'Elektrik Akımı ve Devreler', 'Manyetizma', 'Dalgalar', 'Optik › Yansıma ve Aynalar', 'Optik › Kırılma ve Mercekler'
    ],
    kim: [
      'Kimya Bilimi', 'Atom ve Periyodik Sistem', 'Kimyasal Türler Arası Etkileşimler', 'Maddenin Halleri', 'Karışımlar', 'Kimyanın Temel Kanunları',
      'Mol Kavramı', 'Kimyasal Hesaplamalar', 'Asitler, Bazlar ve Tuzlar', 'Çevre Kimyası'
    ],
    bio: [
      'Canlıların Ortak Özellikleri', 'Canlıların Temel Bileşenleri', 'Hücre ve Organeller', 'Hücre Zarından Madde Geçişi', 'Canlıların Sınıflandırılması',
      'Hücre Bölünmeleri', 'Kalıtım', 'Ekosistem Ekolojisi', 'Biyolojik Çeşitlilik ve Çevre'
    ]
  },
  AYT: {
    mat: [
      'Fonksiyonlar', 'Polinomlar', 'İkinci Dereceden Denklemler', 'Eşitsizlikler', 'Parabol', 'Trigonometri', 'Logaritma', 'Diziler',
      'Üstel ve Logaritmik Fonksiyonlar', 'Limit', 'Süreklilik', 'Türev', 'İntegral', 'Permütasyon ve Kombinasyon', 'Binom', 'Olasılık'
    ],
    geo: [
      'Doğruda ve Üçgende Açılar', 'Üçgenler', 'Çokgenler ve Dörtgenler', 'Çember ve Daire', 'Analitik Geometri › Doğru', 'Analitik Geometri › Çember',
      'Katı Cisimler', 'Dönüşüm Geometrisi', 'Vektörler'
    ],
    fiz: [
      'Vektörler', 'Bağıl Hareket', 'Newton\'ın Hareket Yasaları', 'Bir Boyutta Sabit İvmeli Hareket', 'İki Boyutta Hareket ve Atışlar', 'Enerji ve Hareket',
      'İtme ve Momentum', 'Tork ve Denge', 'Basit Makineler', 'Elektriksel Kuvvet ve Alan', 'Elektriksel Potansiyel', 'Düzgün Elektrik Alan ve Sığa',
      'Manyetik Alan ve Manyetik Kuvvet', 'İndüksiyon ve Alternatif Akım', 'Transformatörler', 'Çembersel Hareket', 'Dönme, Yuvarlanma ve Açısal Momentum',
      'Kütle Çekim ve Kepler Yasaları', 'Basit Harmonik Hareket', 'Dalga Mekaniği', 'Atom Fiziğine Giriş ve Radyoaktivite', 'Modern Fizik', 'Modern Fiziğin Teknolojideki Uygulamaları'
    ],
    kim: [
      'Modern Atom Teorisi', 'Gazlar', 'Sıvı Çözeltiler ve Çözünürlük', 'Kimyasal Tepkimelerde Enerji', 'Kimyasal Tepkimelerde Hız', 'Kimyasal Denge',
      'Asit-Baz Dengesi', 'Çözünürlük Dengesi', 'Kimya ve Elektrik', 'Karbon Kimyasına Giriş', 'Organik Bileşikler', 'Enerji Kaynakları ve Bilimsel Gelişmeler'
    ],
    bio: [
      'Sinir Sistemi', 'Endokrin Sistem ve Hormonlar', 'Duyu Organları', 'Destek ve Hareket Sistemi', 'Sindirim Sistemi', 'Dolaşım ve Bağışıklık Sistemi',
      'Solunum Sistemi', 'Üriner Sistem', 'Üreme Sistemi ve Embriyonik Gelişim', 'Komünite ve Popülasyon Ekolojisi', 'Genden Proteine', 'Genetik Mühendisliği ve Biyoteknoloji',
      'Canlılarda Enerji Dönüşümleri', 'Bitki Biyolojisi'
    ]
  }
};

export const MODELS = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', note: 'En iyi okuma, en pahalı (deneme başına kabaca 50 cent)' },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', note: 'Dengeli (deneme başına kabaca 25 cent)' },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'En ucuz (deneme başına kabaca 1-2 cent), el yazısını daha az doğru okuyabilir' }
];
export const DEFAULT_MODEL = 'claude-opus-5-5';
