import 'not_ac.dart';
import 'package:material_ui/material_ui.dart';

import '../ai/ai_ayarlar.dart';
import '../oneri/oneri_deposu.dart';
import '../ortak.dart';
import '../veri/depo.dart';
import '../veri/modeller.dart';
import '../oneri/oneri_modeller.dart';
import 'takvime_ekle.dart';

/// Ana sayfadaki öneri kartları, hafta sonu planı ve "Şu an ne yapabilirim?" düğmesi.
class OneriKartlari extends StatelessWidget {
  const OneriKartlari({super.key});

  @override
  Widget build(BuildContext context) {
    final oneri = OneriDeposu.instance;
    return ListenableBuilder(
      listenable: Listenable.merge([oneri, Depo.instance, AiAyarlar.instance]),
      builder: (context, _) {
        final liste = oneri.gosterilecekler();
        final plan = oneri.haftaSonuPlani();
        return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (oneri.acik && AiAyarlar.instance.anahtarVar && (liste.isNotEmpty || oneri.yenileniyor)) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 14, 4, 0),
              child: Row(children: [
                _Baslik('Sana öneriler'),
                const Spacer(),
                if (oneri.yenileniyor)
                  const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)),
              ]),
            ),
            _OneriYigini(oneriler: liste),
          ],
          if (oneri.acik && AiAyarlar.instance.anahtarVar && liste.isEmpty && !oneri.yenileniyor && oneri.adaylar(DateTime.now()).isEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(color: Renk.kart.withValues(alpha: 0.93), borderRadius: BorderRadius.circular(16)),
                child: Row(children: [
                  Icon(Icons.notifications_none, color: Renk.vurgu),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text('Öneri ve hatırlatma almak istediğin notlarda "Bana hatırlat / öner" anahtarını aç.',
                        style: TextStyle(color: Renk.yazi.withValues(alpha: 0.8), fontSize: 13)),
                  ),
                ]),
              ),
            ),
          if (plan != null) _HaftaSonuKarti(plan: plan),
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Material(
              color: Renk.vurguKart(0.2),
              borderRadius: BorderRadius.circular(18),
              child: InkWell(
                borderRadius: BorderRadius.circular(18),
                onTap: () => _suAnPenceresi(context),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
                  child: Row(children: [
                    Icon(Icons.bolt, color: Renk.vurgu),
                    const SizedBox(width: 10),
                    Expanded(child: Text('Şu an ne yapabilirim?', style: TextStyle(color: Renk.yazi, fontWeight: FontWeight.w600))),
                    Icon(Icons.chevron_right, color: Renk.yazi),
                  ]),
                ),
              ),
            ),
          ),
        ]);
      },
    );
  }
}

class _Baslik extends StatelessWidget {
  final String metin;
  const _Baslik(this.metin);
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
        decoration: BoxDecoration(color: Renk.kart.withValues(alpha: 0.9), borderRadius: BorderRadius.circular(12)),
        child: Text(metin, style: TextStyle(color: Renk.yazi, fontWeight: FontWeight.w600)),
      );
}

class _OneriKarti extends StatelessWidget {
  final Not not;
  final String neden;
  const _OneriKarti({super.key, required this.not, required this.neden});

  Future<void> _yaptim(BuildContext context) async {
    final o = OneriDeposu.instance;
    if (await o.sonrakiAdimiTamamla(not)) {
      mesajGoster('Adım tamamlandı.');
      return;
    }
    if (!context.mounted) return;
    final secim = await showDialog<String>(
      context: context,
      builder: (ctx) => SimpleDialog(
        title: const Text('Tekrar hatırlatayım mı?'),
        children: [
          SimpleDialogOption(onPressed: () => Navigator.pop(ctx, 'bugun'), child: const Text('Evet, yarın yine öner')),
          SimpleDialogOption(onPressed: () => Navigator.pop(ctx, 'tam'), child: const Text('Hayır, tamamen bitti (arşive taşı)')),
          SimpleDialogOption(onPressed: () => Navigator.pop(ctx), child: const Text('Vazgeç')),
        ],
      ),
    );
    if (secim == 'tam') {
      await o.tamamenBitti(not);
      mesajGoster('Tamamlandı, arşive taşındı.');
    } else if (secim == 'bugun') {
      await o.yarinaBirak(not, ertelemeSay: false);
      mesajGoster('Güzel! Yarın yine hatırlatırım.');
    }
  }

  Future<void> _sil() async {
    final adim = not.adimlar.where((a) => !a.yapildi).firstOrNull;
    if (adim == null) {
      await silVeGeriAlGoster([not.id]);
      return;
    }
    // Adımlı notta yalnızca sıradaki adım silinir.
    final eski = [...not.adimlar];
    await Depo.instance.adimlariKaydet(not.id, eski.where((a) => a.id != adim.id).toList());
    mesajGoster('Adım silindi', eylem: 'Geri al', eylemFn: () => Depo.instance.adimlariKaydet(not.id, eski), saniye: 5);
  }

  @override
  Widget build(BuildContext context) {
    final yazi = Theme.of(context).textTheme;
    final sonrakiAdim = not.adimlar.where((a) => !a.yapildi).firstOrNull;
    return Card(
      margin: EdgeInsets.zero,
      elevation: 0,
      color: Renk.kart.withValues(alpha: 0.95),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: Renk.vurgu.withValues(alpha: 0.4))),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 0, 4, 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(top: 8),
                child: InkWell(
                  onTap: () => notuAc(context, not),
                  child: Text(not.gorunenBaslik, maxLines: 2, overflow: TextOverflow.ellipsis,
                      style: yazi.titleSmall?.copyWith(color: Renk.yazi, fontWeight: FontWeight.w600)),
                ),
              ),
            ),
            PopupMenuButton<String>(
              tooltip: 'Daha fazla',
              icon: Icon(Icons.more_vert, color: Renk.yazi.withValues(alpha: 0.7)),
              onSelected: (v) {
                if (v == 'yaptim') {
                  _yaptim(context);
                } else if (v == 'sil') {
                  _sil();
                }
              },
              itemBuilder: (_) => [
                const PopupMenuItem(value: 'yaptim', child: Text('Çoktan yaptım')),
                PopupMenuItem(value: 'sil', child: Text('Sil', style: TextStyle(color: Renk.hata))),
              ],
            ),
          ]),
          if (sonrakiAdim != null)
            Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text('Sıradaki adım: ${sonrakiAdim.metin}', style: yazi.bodySmall?.copyWith(color: Renk.vurgu)),
            ),
          const SizedBox(height: 2),
          Text(neden, style: yazi.bodySmall?.copyWith(color: Renk.yazi.withValues(alpha: 0.8))),
        ]),
      ),
    );
  }
}

/// Öneriler üst üste: üstteki kart sağa kaydırılınca ilk uygun zamana takvime eklenir,
/// sola kaydırılınca sonra hatırlatılır. Üç noktadan "Çoktan yaptım" ve "Sil".
class _OneriYigini extends StatefulWidget {
  final List<({Not not, Oneri oneri})> oneriler;
  const _OneriYigini({required this.oneriler});

  @override
  State<_OneriYigini> createState() => _OneriYiginiState();
}

class _OneriYiginiState extends State<_OneriYigini> {
  double _dx = 0;
  bool _suruyor = false;
  bool _isliyor = false;

  static const _esik = 110.0;

  Future<void> _birak(double genislik) async {
    if (_isliyor) return;
    final o = widget.oneriler.first;
    if (_dx.abs() < _esik) {
      setState(() {
        _suruyor = false;
        _dx = 0;
      });
      return;
    }
    final saga = _dx > 0;
    _isliyor = true;
    setState(() {
      _suruyor = false;
      _dx = saga ? genislik : -genislik;
    });
    await Future.delayed(const Duration(milliseconds: 180));
    final deposu = OneriDeposu.instance;
    final not = o.not;
    if (!mounted) return;
    if (saga) {
      final eklendi = await takvimeHizliEkle(
        context,
        not,
        geriAl: () => deposu.ertelemeyiGeriAl(not, ertelemeSay: false),
      );
      if (eklendi) await deposu.yarinaBirak(not, ertelemeSay: false);
    } else {
      await deposu.yarinaBirak(not);
      mesajGoster('Sonra hatırlatacağım.', eylem: 'Geri al', eylemFn: () => deposu.ertelemeyiGeriAl(not));
    }
    if (mounted) {
      setState(() {
        _dx = 0;
        _isliyor = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final liste = widget.oneriler;
    if (liste.isEmpty) return const SizedBox.shrink();
    final ust = liste.first;
    final genislik = MediaQuery.of(context).size.width;
    final ilerleme = (_dx.abs() / _esik).clamp(0.0, 1.0);
    final saga = _dx > 0;
    Widget alt(double yatay, double yukseklik, double bosluk) => Positioned(
          left: yatay,
          right: yatay,
          bottom: bosluk,
          height: yukseklik,
          child: Container(
            decoration: BoxDecoration(
              color: Renk.kart.withValues(alpha: 0.85),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Renk.vurgu.withValues(alpha: 0.25)),
            ),
          ),
        );
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Stack(children: [
        if (liste.length > 2) alt(20, 40, 0),
        if (liste.length > 1) alt(10, 44, 8),
        Padding(
          padding: EdgeInsets.only(bottom: liste.length > 2 ? 16 : (liste.length > 1 ? 8 : 0)),
          child: Stack(children: [
            if (_dx != 0)
              Positioned.fill(
                child: Container(
                  decoration: BoxDecoration(
                    color: (saga ? Renk.vurgu : const Color(0xFFD9A441)).withValues(alpha: 0.25 + 0.5 * ilerleme),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  alignment: saga ? Alignment.centerLeft : Alignment.centerRight,
                  padding: const EdgeInsets.symmetric(horizontal: 24),
                  child: Opacity(
                    opacity: ilerleme,
                    child: Icon(saga ? Icons.edit_calendar_outlined : Icons.schedule, size: 34, color: Renk.yazi),
                  ),
                ),
              ),
            GestureDetector(
              behavior: HitTestBehavior.translucent,
              onHorizontalDragStart: (_) => setState(() => _suruyor = true),
              onHorizontalDragUpdate: (d) => setState(() => _dx += d.delta.dx),
              onHorizontalDragEnd: (_) => _birak(genislik),
              onHorizontalDragCancel: () => setState(() {
                _suruyor = false;
                _dx = 0;
              }),
              child: AnimatedContainer(
                duration: _suruyor ? Duration.zero : const Duration(milliseconds: 180),
                curve: Curves.easeOut,
                transform: Matrix4.translationValues(_dx, 0, 0)..rotateZ(_dx / genislik * 0.12),
                transformAlignment: Alignment.bottomCenter,
                child: _OneriKarti(key: ValueKey(ust.not.id), not: ust.not, neden: ust.oneri.neden),
              ),
            ),
          ]),
        ),
        if (liste.length > 1)
          Positioned(
            right: 12,
            top: 6,
            child: IgnorePointer(
              child: Text('1/${liste.length}', style: TextStyle(fontSize: 11, color: Renk.yazi.withValues(alpha: 0.5))),
            ),
          ),
      ]),
    );
  }
}

class _HaftaSonuKarti extends StatelessWidget {
  final ({String gun, List<Not> ogle, List<Not> aksam}) plan;
  const _HaftaSonuKarti({required this.plan});

  @override
  Widget build(BuildContext context) {
    final baslik = switch (plan.gun) {
      'cumartesi' => 'Cumartesi planı',
      'pazar' => 'Pazar planı',
      _ => 'Hafta sonu fikirleri',
    };
    Widget bolum(String ad, List<Not> notlar) => notlar.isEmpty
        ? const SizedBox.shrink()
        : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Padding(
              padding: const EdgeInsets.only(top: 8, bottom: 2),
              child: Text(ad, style: TextStyle(color: Renk.vurgu, fontWeight: FontWeight.w600, fontSize: 13)),
            ),
            for (final n in notlar)
              InkWell(
                onTap: () => notuAc(context, n),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(children: [
                    Icon(Icons.circle, size: 6, color: Renk.yazi.withValues(alpha: 0.6)),
                    const SizedBox(width: 8),
                    Expanded(child: Text(n.gorunenBaslik, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: Renk.yazi))),
                  ]),
                ),
              ),
          ]);
    return Card(
      margin: const EdgeInsets.only(top: 12),
      elevation: 0,
      color: Renk.kart.withValues(alpha: 0.95),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Icon(Icons.weekend_outlined, color: Renk.vurgu),
            const SizedBox(width: 8),
            Text(baslik, style: TextStyle(color: Renk.yazi, fontWeight: FontWeight.w600, fontSize: 16)),
          ]),
          bolum('Öğle (12:00-18:00)', plan.ogle),
          bolum('Akşam (18:00-24:00)', plan.aksam),
        ]),
      ),
    );
  }
}

/// "Şu an ne yapabilirim?": süre seçilir, o süreye uyan 2-3 not gösterilir (yapay zeka çağrılmaz).
Future<void> _suAnPenceresi(BuildContext context) async {
  await showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    backgroundColor: Renk.zemin,
    isScrollControlled: true,
    builder: (ctx) => const _SuAnPenceresi(),
  );
}

class _SuAnPenceresi extends StatefulWidget {
  const _SuAnPenceresi();
  @override
  State<_SuAnPenceresi> createState() => _SuAnPenceresiState();
}

class _SuAnPenceresiState extends State<_SuAnPenceresi> {
  int? _dk;
  List<Not> _sonuc = [];

  Future<void> _sec(int dk) async {
    final iste = await OneriDeposu.instance.isBlogundaMi();
    if (!mounted) return;
    setState(() {
      _dk = dk;
      _sonuc = OneriDeposu.instance.suAnNeYapabilirim(dk, isBlogundayim: iste);
    });
  }

  @override
  Widget build(BuildContext context) {
    const secenekler = [(15, '15 dk'), (30, '30 dk'), (60, '1 saat'), (180, 'Bütün akşam')];
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Ne kadar vaktin var?', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 10),
          Wrap(spacing: 8, children: [
            for (final s in secenekler)
              ChoiceChip(label: Text(s.$2), selected: _dk == s.$1, onSelected: (_) => _sec(s.$1)),
          ]),
          const SizedBox(height: 12),
          if (_dk != null && _sonuc.isEmpty)
            Text('Bu süreye uyan bir not bulamadım.', style: TextStyle(color: Renk.yazi.withValues(alpha: 0.7))),
          for (final n in _sonuc)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(Icons.arrow_circle_right_outlined, color: Renk.vurgu),
              title: Text(n.gorunenBaslik, maxLines: 2, overflow: TextOverflow.ellipsis),
              subtitle: Text('${n.sureDk ?? 30} dk'),
              onTap: () {
                Navigator.pop(context);
                notuAc(context, n);
              },
            ),
        ]),
      ),
    );
  }
}
