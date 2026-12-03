import 'dart:io';

import 'package:material_ui/material_ui.dart';

import '../kategori_gorunum.dart';
import '../ortak.dart';
import '../veri/depo.dart';
import '../veri/modeller.dart';
import 'yazili_not.dart' show fotografSec;

/// Bir kategoriye basılı tutunca açılan menü: adı değiştir, ikon/renk/kapak, sil.
/// Raftaki kitaplarda, klasör satırlarında ve kategori listesinde aynı menü kullanılır.
Future<void> kategoriMenusuAc(BuildContext context, Kategori k) async {
  final secim = await showModalBottomSheet<String>(
    context: context,
    showDragHandle: true,
    backgroundColor: Renk.zemin,
    builder: (ctx) => SafeArea(
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
          child: Align(
            alignment: Alignment.centerLeft,
            child: Text(Depo.instance.agac.tamAd(k.id), style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Renk.yazi)),
          ),
        ),
        ListTile(leading: const Icon(Icons.edit_outlined), title: const Text('Adını değiştir'), onTap: () => Navigator.pop(ctx, 'ad')),
        ListTile(
            leading: const Icon(Icons.palette_outlined),
            title: const Text('İkon, renk ve kapak'),
            onTap: () => Navigator.pop(ctx, 'gorunum')),
        ListTile(
          leading: Icon(Icons.delete_outline, color: Renk.hata),
          title: Text('Sil', style: TextStyle(color: Renk.hata)),
          onTap: () => Navigator.pop(ctx, 'sil'),
        ),
      ]),
    ),
  );
  if (secim == null || !context.mounted) return;
  switch (secim) {
    case 'ad':
      await kategoriAdiniDegistir(context, k);
    case 'gorunum':
      await kategoriGorunumuAc(context, k);
    case 'sil':
      await kategoriSilAkisi(context, k);
  }
}

Future<void> kategoriAdiniDegistir(BuildContext context, Kategori k) async {
  final c = TextEditingController(text: k.ad);
  final ad = await showDialog<String>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text('Kategorinin adı'),
      content: TextField(
        controller: c,
        autofocus: true,
        textCapitalization: TextCapitalization.sentences,
        onSubmitted: (v) => Navigator.pop(ctx, v),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Vazgeç')),
        FilledButton(onPressed: () => Navigator.pop(ctx, c.text), child: const Text('Kaydet')),
      ],
    ),
  );
  final t = ad?.trim();
  if (t != null && t.isNotEmpty && t != k.ad) await Depo.instance.kategoriAdlandir(k.id, t);
}

/// Ad, renk, ikon / emoji, kapak resmi ve sil bir arada olan pencere.
Future<void> kategoriGorunumuAc(BuildContext context, Kategori k) async {
  await showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    backgroundColor: Renk.zemin,
    isScrollControlled: true,
    builder: (ctx) => KategoriDuzenle(
      kategori: k,
      sil: () async {
        Navigator.pop(ctx);
        await kategoriSilAkisi(context, k);
      },
    ),
  );
}

/// Silmeden önce sorar: içindeki notlar başka bir kategoriye mi taşınsın, "Kategorisiz"e mi düşsün.
Future<void> kategoriSilAkisi(BuildContext context, Kategori k) async {
  final depo = Depo.instance;
  final agac = depo.agac;
  final yasaklilar = agac.kendisiVeAltlari(k.id);
  final hedefler = [for (final x in depo.kategoriler) if (!yasaklilar.contains(x.id)) x];
  final altlariVar = agac.altlari(k.id).isNotEmpty;
  final notSayisi = depo.aktifNotlar.where((n) => n.kategoriIdler.any(yasaklilar.contains)).length;
  // Seçim: null = Kategorisiz, -1 = vazgeç, diğerleri hedef kategori
  int? hedef;
  final onay = await showDialog<bool>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setS) => AlertDialog(
        title: Text('"${k.ad}" silinsin mi?'),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            if (altlariVar) const Text('Alt kategorileri de silinir.'),
            Text(notSayisi == 0 ? 'İçinde not yok.' : 'İçindeki $notSayisi not silinmez. Nereye gitsin?'),
            if (notSayisi > 0) ...[
              const SizedBox(height: 8),
              RadioGroup<int?>(
                groupValue: hedef,
                onChanged: (v) => setS(() => hedef = v),
                child: Column(children: [
                  const RadioListTile<int?>(dense: true, value: null, title: Text('Kategorisiz')),
                  for (final h in hedefler)
                    RadioListTile<int?>(dense: true, value: h.id, title: Text(agac.tamAd(h.id))),
                ]),
              ),
            ],
          ]),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Vazgeç')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Sil')),
        ],
      ),
    ),
  );
  if (onay == true) await depo.kategoriSil(k.id, tasiHedef: hedef);
}

/// Kategorinin rengiyle dolu yuvarlak içinde simgesi.
class KategoriYuvarlagi extends StatelessWidget {
  final KategoriAgaci agac;
  final int id;
  final bool kucuk;
  const KategoriYuvarlagi({super.key, required this.agac, required this.id, this.kucuk = false});

  @override
  Widget build(BuildContext context) {
    final r = kucuk ? 15.0 : 19.0;
    return CircleAvatar(
      radius: r,
      backgroundColor: agac.renkOf(id),
      child: kategoriSimgesi(agac, id, size: r, renk: Colors.white),
    );
  }
}


/// Kategori düzenleme penceresi.
class KategoriDuzenle extends StatefulWidget {
  final Kategori kategori;
  final VoidCallback sil;
  const KategoriDuzenle({super.key, required this.kategori, required this.sil});

  @override
  State<KategoriDuzenle> createState() => KategoriDuzenleDurumu();
}

class KategoriDuzenleDurumu extends State<KategoriDuzenle> {
  late final _ad = TextEditingController(text: widget.kategori.ad);
  final _emoji = TextEditingController();

  @override
  void dispose() {
    _ad.dispose();
    _emoji.dispose();
    super.dispose();
  }

  Future<void> _adKaydet() async {
    final t = _ad.text.trim();
    if (t.isNotEmpty && t != widget.kategori.ad) await Depo.instance.kategoriAdlandir(widget.kategori.id, t);
  }

  @override
  Widget build(BuildContext context) {
    final k = widget.kategori;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SafeArea(
        child: ListenableBuilder(
          listenable: Depo.instance,
          builder: (context, _) {
            final agac = Depo.instance.agac;
            final guncel = agac.bul(k.id) ?? k;
            final renk = agac.renkOf(k.id);
            return SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  KategoriYuvarlagi(agac: agac, id: k.id),
                  const SizedBox(width: 12),
                  Expanded(
                    child: TextField(
                      controller: _ad,
                      textCapitalization: TextCapitalization.sentences,
                      decoration: const InputDecoration(labelText: 'Ad'),
                      onSubmitted: (_) => _adKaydet(),
                      onEditingComplete: _adKaydet,
                      onTapOutside: (_) => _adKaydet(),
                    ),
                  ),
                ]),
                const SizedBox(height: 18),
                Text('Kitap kapağı', style: Theme.of(context).textTheme.titleSmall),
                const SizedBox(height: 8),
                Row(children: [
                  if (guncel.kapakResmi != null && File(guncel.kapakResmi!).existsSync())
                    Padding(
                      padding: const EdgeInsets.only(right: 12),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: Image.file(File(guncel.kapakResmi!), width: 52, height: 64, fit: BoxFit.cover, cacheWidth: 200),
                      ),
                    ),
                  Expanded(
                    child: Wrap(spacing: 8, children: [
                      OutlinedButton.icon(
                        onPressed: () async {
                          final yollar = await fotografSec(kamera: false);
                          if (yollar.isNotEmpty) await Depo.instance.kategoriKapakResmi(k.id, yollar.first);
                        },
                        icon: const Icon(Icons.image_outlined),
                        label: Text(guncel.kapakResmi == null ? 'Kapağa resim koy' : 'Resmi değiştir'),
                      ),
                      if (guncel.kapakResmi != null)
                        TextButton(onPressed: () => Depo.instance.kategoriKapakResmi(k.id, null), child: const Text('Kaldır')),
                    ]),
                  ),
                ]),
                const SizedBox(height: 18),
                Text('Renk', style: Theme.of(context).textTheme.titleSmall),
                const SizedBox(height: 8),
                Wrap(spacing: 10, runSpacing: 10, children: [
                  for (final c in KategoriGorunum.renkler)
                    InkWell(
                      customBorder: const CircleBorder(),
                      onTap: () => Depo.instance.kategoriGorunumu(k.id, renk: c.toARGB32()),
                      child: CircleAvatar(
                        radius: 18,
                        backgroundColor: c,
                        child: renk.toARGB32() == c.toARGB32() ? const Icon(Icons.check, color: Colors.white) : null,
                      ),
                    ),
                  if (guncel.renkDegeri != null)
                    TextButton(
                        onPressed: () => Depo.instance.kategoriGorunumu(k.id, renkiTemizle: true),
                        child: const Text('Varsayılan renk')),
                ]),
                const SizedBox(height: 18),
                Text('İkon', style: Theme.of(context).textTheme.titleSmall),
                const SizedBox(height: 8),
                Wrap(spacing: 10, runSpacing: 10, children: [
                  for (final e in KategoriGorunum.ikonlar.entries)
                    InkWell(
                      borderRadius: BorderRadius.circular(12),
                      onTap: () => Depo.instance.kategoriGorunumu(k.id, ikon: e.key),
                      child: Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(
                          color: guncel.ikonAnahtari == e.key ? renk.withValues(alpha: 0.3) : Renk.kart,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: guncel.ikonAnahtari == e.key ? renk : Renk.sinir),
                        ),
                        child: Icon(e.value, color: Renk.yazi),
                      ),
                    ),
                ]),
                const SizedBox(height: 12),
                Row(children: [
                  Expanded(
                    child: TextField(
                      controller: _emoji,
                      decoration: const InputDecoration(
                        labelText: 'Ya da emoji',
                        hintText: 'Klavyenin emoji düğmesiyle seç',
                      ),
                      onChanged: (v) {
                        final e = KategoriGorunum.ilkEmoji(v);
                        if (e != null) Depo.instance.kategoriGorunumu(k.id, ikon: e);
                      },
                    ),
                  ),
                  if (KategoriGorunum.emojiMi(guncel.ikonAnahtari))
                    Padding(
                      padding: const EdgeInsets.only(left: 12),
                      child: Text(guncel.ikonAnahtari!, style: const TextStyle(fontSize: 28)),
                    ),
                ]),
                const SizedBox(height: 16),
                Row(children: [
                  Flexible(
                    child: TextButton.icon(
                      onPressed: widget.sil,
                      icon: Icon(Icons.delete_outline, color: Renk.hata),
                      label: Text('Kategoriyi sil', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: Renk.hata)),
                    ),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    onPressed: () async {
                      await _adKaydet();
                      if (context.mounted) Navigator.pop(context);
                    },
                    child: const Text('Tamam'),
                  ),
                ]),
              ]),
            );
          },
        ),
      ),
    );
  }
}
