import 'package:material_ui/material_ui.dart';

import '../ai/isleyici.dart';
import '../market/market_listesi.dart';
import '../ortak.dart';
import 'sesli_not.dart';

/// Ana sayfadaki sabit "Market listem" kartı: çizgili kâğıt, ilk birkaç madde.
class MarketKarti extends StatelessWidget {
  const MarketKarti({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: MarketListesi.instance,
      builder: (context, _) {
        final liste = MarketListesi.instance;
        final bekleyen = liste.maddeler.where((m) => !m.alindi).toList();
        final onizleme = bekleyen; // hepsi yazılır, kısaltma yok
        return Padding(
          padding: const EdgeInsets.only(top: 14),
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              borderRadius: BorderRadius.circular(18),
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const MarketSayfasi()),
              ),
              child: CustomPaint(
                painter: _CizgiliKagit(),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.fromLTRB(18, 12, 14, 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(
                            Icons.shopping_basket_outlined,
                            color: Color(0xFF6B5A44),
                          ),
                          const SizedBox(width: 8),
                          const Flexible(
                            child: Text(
                              'Market listem',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontFamily: 'Caveat',
                                fontVariations: [FontVariation('wght', 700)],
                                fontSize: 28,
                                color: Color(0xFF2B1F18),
                              ),
                            ),
                          ),
                          const Spacer(),
                          if (bekleyen.isNotEmpty)
                            Text(
                              '${bekleyen.length} madde',
                              style: const TextStyle(
                                fontSize: 12,
                                color: Color(0xFF6B5A44),
                              ),
                            ),
                          const Icon(
                            Icons.chevron_right,
                            color: Color(0xFF6B5A44),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      if (onizleme.isEmpty)
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 6),
                          child: Text(
                            'Listen boş. Tarif sayfalarından malzeme ekleyebilirsin.',
                            style: TextStyle(
                              fontSize: 13,
                              color: Color(0xFF6B5A44),
                            ),
                          ),
                        )
                      else
                        for (final m in onizleme)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 3),
                            child: Text(
                              '• ${m.etiket}',
                              style: const TextStyle(
                                fontSize: 15,
                                color: Color(0xFF2B1F18),
                              ),
                            ),
                          ),
                      if (bekleyen.length > onizleme.length)
                        Text(
                          '+ ${bekleyen.length - onizleme.length} madde daha',
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF6B5A44),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _CizgiliKagit extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final r = RRect.fromRectAndRadius(
      Offset.zero & size,
      const Radius.circular(18),
    );
    canvas.drawRRect(r, Paint()..color = const Color(0xFFFFF9E8));
    canvas.save();
    canvas.clipRRect(r);
    final cizgi = Paint()
      ..color = const Color(0xFF8DB3D6).withValues(alpha: 0.45)
      ..strokeWidth = 1;
    for (double y = 44; y < size.height; y += 26) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), cizgi);
    }
    canvas.drawLine(
      const Offset(10, 0),
      Offset(10, size.height),
      Paint()
        ..color = const Color(0xFFE08A8A).withValues(alpha: 0.6)
        ..strokeWidth = 1.2,
    );
    canvas.restore();
    canvas.drawRRect(
      r,
      Paint()
        ..style = PaintingStyle.stroke
        ..color = const Color(0x22000000),
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}

/// Market listesinin kendisi: alınanı işaretle, elle ya da sesle ekle, alınanları temizle.
class MarketSayfasi extends StatefulWidget {
  const MarketSayfasi({super.key});

  @override
  State<MarketSayfasi> createState() => _MarketSayfasiState();
}

class _MarketSayfasiState extends State<MarketSayfasi> {
  final _alan = TextEditingController();
  bool _sesBoluyor = false;

  @override
  void dispose() {
    _alan.dispose();
    super.dispose();
  }

  Future<void> _ekle() async {
    final t = _alan.text.trim();
    if (t.isEmpty) return;
    _alan.clear();
    await MarketListesi.instance.ekle(t);
  }

  Future<void> _sesle() async {
    final metin = await sesliMetinAl();
    if (metin == null || metin.trim().isEmpty || !mounted) return;
    setState(() => _sesBoluyor = true);
    final parcalar = await AiIsleyici.instance.metniMaddelereBol(metin);
    await MarketListesi.instance.cokEkle(parcalar);
    if (mounted) setState(() => _sesBoluyor = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Renk.zemin,
        title: const Text('Market listem'),
        actions: [
          ListenableBuilder(
            listenable: MarketListesi.instance,
            builder: (context, _) => TextButton(
              onPressed: MarketListesi.instance.maddeler.any((m) => m.alindi)
                  ? MarketListesi.instance.alinanlariTemizle
                  : null,
              child: const Text('Alınanları temizle'),
            ),
          ),
        ],
      ),
      body: ListenableBuilder(
        listenable: MarketListesi.instance,
        builder: (context, _) {
          final maddeler = MarketListesi.instance.maddeler;
          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 100),
            children: [
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _alan,
                      textCapitalization: TextCapitalization.sentences,
                      onSubmitted: (_) => _ekle(),
                      decoration: InputDecoration(
                        hintText: 'Madde ekle (ör. 2 patates)',
                        filled: true,
                        fillColor: Renk.kart,
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(14),
                          borderSide: BorderSide.none,
                        ),
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Sesle ekle',
                    icon: _sesBoluyor
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.mic_none),
                    onPressed: _sesBoluyor ? null : _sesle,
                  ),
                  IconButton(
                    tooltip: 'Ekle',
                    icon: const Icon(Icons.add_circle_outline),
                    onPressed: _ekle,
                  ),
                ],
              ),
              const SizedBox(height: 10),
              if (maddeler.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text(
                    'Listen boş. Bir tarifin malzemelerinin yanındaki sepet simgesine basarak ekleyebilirsin.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Renk.yazi.withValues(alpha: 0.7)),
                  ),
                ),
              Material(
                type: MaterialType.transparency,
                child: Column(
                  children: [
                    for (final m in maddeler)
                      Dismissible(
                        key: ValueKey('${m.anahtar}${m.hashCode}'),
                        direction: DismissDirection.endToStart,
                        background: Container(
                          alignment: Alignment.centerRight,
                          padding: const EdgeInsets.only(right: 20),
                          color: Renk.hata.withValues(alpha: 0.2),
                          child: Icon(Icons.delete_outline, color: Renk.hata),
                        ),
                        onDismissed: (_) => MarketListesi.instance.sil(m),
                        child: CheckboxListTile(
                          dense: true,
                          controlAffinity: ListTileControlAffinity.leading,
                          value: m.alindi,
                          onChanged: (v) =>
                              MarketListesi.instance.alindiYap(m, v == true),
                          title: Text(
                            m.etiket,
                            style: TextStyle(
                              fontSize: 16,
                              color: Renk.yazi.withValues(
                                alpha: m.alindi ? 0.45 : 1,
                              ),
                              decoration: m.alindi
                                  ? TextDecoration.lineThrough
                                  : null,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
