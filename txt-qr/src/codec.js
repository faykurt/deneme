/*
 * Ortak kod: sıkıştırma + paket biçimi. Hem gönderen hem alan sayfa aynı dosyayı kullanır.
 *
 * Sıkıştırıcı: bit düzeyinde bağlam karıştırma (PAQ ailesi). Her bit için birkaç farklı
 * bağlam (son 1..6 bayt, kelime, sütun, en uzun eşleşme) tahmin üretir, küçük bir ağ bunları
 * birleştirir, aritmetik kodlayıcı yazar. Yalnızca tamsayı işlemi kullanır; bu yüzden
 * farklı tarayıcılarda aynı sonucu verir.
 */
var TxtQr = (function () {
  'use strict';
  if (!Math.imul) Math.imul = function (a, b) {
    return ((a & 65535) * (b & 65535) + (((a >>> 16) * (b & 65535) + (a & 65535) * (b >>> 16)) << 16 >>> 0)) | 0;
  };

  // ---- olasılık alanı <-> lojistik alan tabloları (12 bit) ----
  var SQ = new Int16Array(4096), ST = new Int16Array(4096);
  (function () {
    var t = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348,
      3607, 3785, 3901, 3975, 4022, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094];
    var i, x, v, pi = 0;
    for (i = 0; i < 4096; i++) {
      x = i - 2048;
      var w = x & 127, d = (x >> 7) + 16;
      SQ[i] = (t[d] * (128 - w) + t[Math.min(d + 1, 32)] * w + 64) >> 7;
    }
    for (x = -2047; x <= 2047; x++) {
      v = SQ[x + 2048];
      for (i = pi; i <= v; i++) ST[i] = x;
      pi = v + 1;
    }
    for (i = pi; i < 4096; i++) ST[i] = 2047;
  })();
  function squash(x) { return x > 2047 ? 4095 : x < -2047 ? 0 : SQ[x + 2048]; }

  var N = 9;            // bağlam sayısı
  var IN = N * 2 + 2;   // karıştırıcı girdisi: bağlam başına 2, eşleşme, sabit
  var BITS = 20;        // bağlam başına tablo boyutu (2^20 hücre)
  var RATE = new Int32Array(256);
  (function () { for (var i = 0; i < 256; i++) RATE[i] = Math.floor(65536 / (i + 1.6)); })();

  function Model(size) {
    var MASK = (1 << BITS) - 1;
    var P = [], C = [], i;
    for (i = 0; i < N; i++) {
      P.push(new Uint16Array(MASK + 1)); C.push(new Uint8Array(MASK + 1));
      for (var j = 0; j <= MASK; j++) P[i][j] = 32768;
    }
    var W = new Int32Array(IN * 256 * 3), X = new Int32Array(IN);
    for (i = 0; i < W.length; i++) W[i] = 13000;
    var apm = new Uint16Array(1024 * 33);
    for (i = 0; i < apm.length; i++) apm[i] = squash(((i % 33) - 16) * 128) * 16;
    var H = new Int32Array(N), idx = new Int32Array(N);
    var buf = new Uint8Array(size + 8), pos = 0, c0 = 1, c4 = 0, c8 = 0, word = 0, lineStart = 0, prevLine = 0;
    var mhash = new Int32Array(65536), mptr = 0, mlen = 0, mbit = 0, msel = 0;
    var MP = new Uint16Array(64 * 2);
    for (i = 0; i < 128; i++) MP[i] = 49152;
    var mi = 0, pr = 2048, pm = 2048, wsel = 0, asel = 0, alo = 0;

    function mix2(a, b) {
      var h = Math.imul(a ^ Math.imul(b, 0x2c1b3c6d), 0x9e3779b1);
      h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return h ^ (h >>> 13);
    }

    function contexts() {
      var col = Math.min(pos - lineStart, 255);
      var above = prevLine + col < lineStart ? buf[prevLine + col] : 0;
      var c1 = c4 & 255;
      H[0] = 0;
      H[1] = mix2(c1, 1);
      H[2] = mix2(c4 & 0xffff, 2);
      H[3] = mix2(c4 & 0xffffff, 3);
      H[4] = mix2(c4, 4);
      H[5] = mix2(c4, (c8 & 0xffff) + 5 * 65536);
      H[6] = mix2(word, c1 + 6 * 256);
      H[7] = mix2(above | c1 << 8, 7);
      H[8] = mix2(col | above << 8, 8);
      // en uzun eşleşme
      if (mlen > 0 && buf[mptr] === c1) { mptr++; if (mlen < 63) mlen++; } else mlen = 0;
      var h = pos >= 5 ? mix2(c4, (c8 & 255) + 77) & 65535 : 0;
      if (mlen === 0 && pos >= 5) {
        mptr = mhash[h];
        if (mptr > 0) while (mlen < 63 && mptr - mlen > 0 && buf[mptr - mlen - 1] === buf[pos - mlen - 1]) mlen++;
      }
      if (pos >= 5) mhash[h] = pos;
    }

    function predict() {
      var i, k, p, n, s, dot = 0;
      for (i = 0; i < N; i++) {
        k = (H[i] + Math.imul(c0, 0x3d4d51cb)); k = (k ^ (k >>> 14)) & MASK; idx[i] = k;
        n = C[i][k];
        if (n === 0) { X[i * 2] = 0; X[i * 2 + 1] = 0; }
        else {
          p = P[i][k] >> 4; s = ST[p];
          X[i * 2] = s;
          X[i * 2 + 1] = (p - 2048) >> (n < 3 ? 1 : 0);
        }
      }
      msel = 0;
      if (mlen > 0) {
        var e = buf[mptr] | 256, bl = 0, t = c0;
        while (t > 1) { t >>= 1; bl++; }
        if ((e >> (8 - bl)) === c0) {
          mbit = (e >> (7 - bl)) & 1; mi = mlen * 2 + (bl === 0 ? 0 : 1); msel = mlen < 16 ? 1 : 2;
          s = ST[MP[mi] >> 4]; X[N * 2] = mbit ? s : -s;
        } else { mlen = 0; X[N * 2] = 0; }
      } else X[N * 2] = 0;
      X[N * 2 + 1] = 256;
      wsel = (msel * 256 + c0) * IN;
      for (i = 0; i < IN; i++) dot += Math.imul(X[i], W[wsel + i] >> 2) >> 6;
      dot >>= 8;
      if (dot > 2047) dot = 2047; else if (dot < -2047) dot = -2047;
      pm = squash(dot);
      // son düzeltme (APM)
      asel = (c0 | (c4 & 3) << 8) * 33;
      var u = dot + 2048, lo = u >> 7, w = u & 127;
      alo = asel + lo + (w >> 6);
      p = (apm[asel + lo] * (128 - w) + apm[asel + lo + 1] * w) >> 11;
      pr = (pm + p + 1) >> 1;
      if (pr < 1) pr = 1; else if (pr > 4094) pr = 4094;
      return pr;
    }

    function update(bit) {
      var i, k, n, err = ((bit << 12) - pm) * 4, tgt = bit ? 65535 : 0;
      for (i = 0; i < IN; i++) W[wsel + i] += (Math.imul(X[i], err) + 0x2000) >> 14;
      for (i = 0; i < N; i++) {
        k = idx[i]; n = C[i][k];
        P[i][k] += ((tgt - P[i][k]) * RATE[n]) / 65536 | 0;
        if (n < LIMIT) C[i][k] = n + 1;
      }
      if (msel) MP[mi] += (((mbit === bit ? 65535 : 0) - MP[mi]) >> 6);
      apm[alo] += (tgt - apm[alo]) >> 6;
      c0 = c0 << 1 | bit;
      if (c0 >= 256) {
        var c = c0 & 255; c0 = 1;
        buf[pos++] = c; c8 = c8 << 8 | c4 >>> 24; c4 = c4 << 8 | c;
        if (c === 10) { prevLine = lineStart; lineStart = pos; }
        if (c >= 128 || c >= 65 && c <= 90 || c >= 97 && c <= 122) word = mix2(word, c); else word = 0;
        contexts();
      }
    }
    contexts();
    return { p: predict, u: update };
  }
  var LIMIT = 127;

  function pack(data) {
    var m = Model(data.length), out = new Uint8Array(data.length + (data.length >> 2) + 64), o = 0;
    var x1 = 0, x2 = 0xffffffff, i, b, bit, mid;
    for (i = 0; i < data.length; i++) for (b = 7; b >= 0; b--) {
      bit = data[i] >> b & 1;
      mid = x1 + Math.floor((x2 - x1) / 4096) * m.p();
      if (bit) x2 = mid; else x1 = mid + 1;
      m.u(bit);
      while (((x1 ^ x2) & 0xff000000) === 0) {
        out[o++] = x2 >>> 24; x1 = (x1 << 8) >>> 0; x2 = (x2 << 8 | 255) >>> 0;
      }
    }
    out[o++] = x1 >>> 24 ; out[o++] = 255; out[o++] = 255; out[o++] = 255;
    return out.subarray(0, o);
  }

  function unpack(src, size) {
    var m = Model(size), out = new Uint8Array(size), s = 0;
    var x1 = 0, x2 = 0xffffffff, x = 0, i, b, c, bit, mid;
    function next() { return s < src.length ? src[s++] : 0; }
    for (i = 0; i < 4; i++) x = (x << 8 | next()) >>> 0;
    for (i = 0; i < size; i++) {
      c = 0;
      for (b = 0; b < 8; b++) {
        mid = x1 + Math.floor((x2 - x1) / 4096) * m.p();
        bit = x <= mid ? 1 : 0;
        if (bit) x2 = mid; else x1 = mid + 1;
        m.u(bit); c = c << 1 | bit;
        while (((x1 ^ x2) & 0xff000000) === 0) {
          x1 = (x1 << 8) >>> 0; x2 = (x2 << 8 | 255) >>> 0; x = (x << 8 | next()) >>> 0;
        }
      }
      out[i] = c;
    }
    return out;
  }

  // ---- CRC32 ve UTF-8 yardımcıları ----
  function crc32(d) {
    var c = -1, i, k;
    for (i = 0; i < d.length; i++) { c ^= d[i]; for (k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); }
    return ~c >>> 0;
  }
  function utf8(s) {
    s = unescape(encodeURIComponent(s));
    var a = new Uint8Array(s.length), i;
    for (i = 0; i < a.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function utf8Oku(a) {
    var s = '', i;
    for (i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return decodeURIComponent(escape(s));
  }
  function yaz32(a, o, v) { a[o] = v >>> 24; a[o + 1] = v >>> 16; a[o + 2] = v >>> 8; a[o + 3] = v; }
  function oku32(a, o) { return (a[o] << 24 | a[o + 1] << 16 | a[o + 2] << 8 | a[o + 3]) >>> 0; }

  /*
   * Kutu  = "TQ1" + adUzunluğu(1) + ad + özgünBoyut(4) + özgünCRC32(4) + sıkıştırılmış veri
   * Parça = "Q" + sürüm(1) + kutuCRC32(4) + kutuBoyutu(4) + veriParçaSayısı(2) + toplamParça(2)
   *         + sıra(2) + sayfaBaşınaKod(1) + veri
   * Sırası veriParçaSayısı'ndan küçük olanlar veri, büyük/eşit olanlar yedek (Reed-Solomon) parçadır:
   * toplam parçalardan herhangi "veriParçaSayısı" kadarı okunursa dosya tam çıkar.
   */
  var BASLIK = 17, SURUM = 1;

  function kutula(ad, veri) {
    var a = utf8(ad.slice(-60)), z = pack(veri), k = new Uint8Array(12 + a.length + z.length), i;
    // Göstermeden önce geri açıp karşılaştır: hatalı bir kod ekrana hiç çıkmasın.
    var geri = unpack(z, veri.length);
    for (i = 0; i < veri.length; i++) if (geri[i] !== veri[i]) throw new Error('Sıkıştırma doğrulaması başarısız');
    k[0] = 84; k[1] = 81; k[2] = 49; k[3] = a.length; k.set(a, 4);
    yaz32(k, 4 + a.length, veri.length); yaz32(k, 8 + a.length, crc32(veri));
    k.set(z, 12 + a.length);
    return k;
  }
  function kutuAc(k) {
    if (k[0] !== 84 || k[1] !== 81 || k[2] !== 49) throw new Error('Paket tanınmadı');
    var n = k[3], boy = oku32(k, 4 + n), veri = unpack(k.subarray(12 + n), boy);
    if (crc32(veri) !== oku32(k, 8 + n)) throw new Error('Dosya doğrulaması (CRC) tutmadı');
    return { ad: utf8Oku(k.subarray(4, 4 + n)), veri: veri };
  }

  // ---- GF(256), Cauchy matrisli silinti kodu ----
  var EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    for (var i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285; }
  })();
  function ters(a) { return EXP[255 - LOG[a]]; }
  function ekle(hedef, kaynak, kat) {
    if (!kat) return;
    for (var i = 0, l = LOG[kat]; i < hedef.length; i++) if (kaynak[i]) hedef[i] ^= EXP[l + LOG[kaynak[i]]];
  }

  /* k: kutu, boy: parça başına veri baytı, basina: sayfa başına kod, sayfa: sayfa sayısı. Artan yerler yedekle dolar. */
  function parcala(k, boy, basina, sayfa) {
    var n = Math.ceil(k.length / boy), crc = crc32(k), liste = [], i, j;
    if (n > 65000) throw new Error('Dosya çok büyük');
    var yedek = Math.max(0, Math.min(basina * sayfa, 256) - n);
    function yeni(sira) {
      var p = new Uint8Array(BASLIK + boy), t = n + yedek;
      p[0] = 81; p[1] = SURUM; yaz32(p, 2, crc); yaz32(p, 6, k.length);
      p[10] = n >> 8; p[11] = n; p[12] = t >> 8; p[13] = t; p[14] = sira >> 8; p[15] = sira; p[16] = basina;
      liste.push(p); return p.subarray(BASLIK);
    }
    for (i = 0; i < n; i++) yeni(i).set(k.subarray(i * boy, (i + 1) * boy));
    for (i = 0; i < yedek; i++) {
      var y = yeni(n + i);
      for (j = 0; j < n; j++) ekle(y, liste[j].subarray(BASLIK), ters((n + i) ^ j));
    }
    return liste;
  }

  /* Okunan parçaları toplar. Aynı anda birden çok dosyanın fotoğrafı karışık verilebilir. */
  function Toplayici() {
    var setler = {};
    return {
      setler: setler,
      ekle: function (p) {
        if (!p || p.length <= BASLIK || p[0] !== 81 || p[1] !== SURUM) return null;
        var no = oku32(p, 2) + '-' + p.length, s = setler[no];
        if (!s) s = setler[no] = { no: no, crc: oku32(p, 2), kutuBoy: oku32(p, 6), n: p[10] << 8 | p[11], toplam: p[12] << 8 | p[13],
          basina: p[16], boy: p.length - BASLIK, p: {}, adet: 0, sonuc: null };
        var i = p[14] << 8 | p[15];
        if (s.p[i]) return s;
        s.p[i] = p.slice ? p.slice(BASLIK) : new Uint8Array(p.subarray(BASLIK)); s.adet++;
        return s;
      },
      /* Sayfa sayfa okunan kod sayısı: [{no, okunan, toplam}] */
      sayfalar: function (s) {
        var l = [], i;
        for (i = 0; i < s.toplam; i++) {
          var j = Math.floor(i / s.basina);
          if (!l[j]) l[j] = { no: j + 1, okunan: 0, toplam: 0 };
          l[j].toplam++; if (s.p[i]) l[j].okunan++;
        }
        return l;
      },
      coz: function (s) {
        if (s.sonuc) return s.sonuc;
        if (s.adet < s.n) return null;
        var i, j, r, c, eksik = [], yedek = [], n = s.n;
        var parca = {};
        for (i in s.p) parca[i] = s.p[i];
        for (i = 0; i < n; i++) if (!s.p[i]) eksik.push(i);
        for (i in s.p) if (+i >= n && yedek.length < eksik.length) yedek.push(+i);
        if (eksik.length) {
          var A = [], B = [];
          for (r = 0; r < yedek.length; r++) {
            B[r] = new Uint8Array(s.p[yedek[r]]);
            for (j = 0; j < n; j++) if (s.p[j]) ekle(B[r], s.p[j], ters(yedek[r] ^ j));
            A[r] = new Uint8Array(eksik.length);
            for (c = 0; c < eksik.length; c++) A[r][c] = ters(yedek[r] ^ eksik[c]);
          }
          for (c = 0; c < eksik.length; c++) {
            for (r = c; !A[r][c];) r++;
            var t = A[r]; A[r] = A[c]; A[c] = t; t = B[r]; B[r] = B[c]; B[c] = t;
            var q = ters(A[c][c]), a0 = new Uint8Array(eksik.length), b0 = new Uint8Array(s.boy);
            ekle(a0, A[c], q); ekle(b0, B[c], q); A[c] = a0; B[c] = b0;
            for (r = 0; r < eksik.length; r++) if (r !== c) { q = A[r][c]; ekle(A[r], A[c], q); ekle(B[r], B[c], q); }
          }
          for (c = 0; c < eksik.length; c++) parca[eksik[c]] = B[c];
        }
        var k = new Uint8Array(n * s.boy);
        for (i = 0; i < n; i++) k.set(parca[i], i * s.boy);
        k = k.subarray(0, s.kutuBoy);
        if (crc32(k) !== s.crc) throw new Error('Paket doğrulaması tutmadı');
        return s.sonuc = kutuAc(k);
      }
    };
  }

  /* Baytları metne çevir: UTF-8, UTF-16 (BOM) ya da Türkçe Windows-1254 */
  function metin(v) {
    if (v[0] === 255 && v[1] === 254) return new TextDecoder('utf-16le').decode(v);
    if (v[0] === 254 && v[1] === 255) return new TextDecoder('utf-16be').decode(v);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(v); }
    catch (e) { return new TextDecoder('windows-1254').decode(v); }
  }

  return { pack: pack, unpack: unpack, kutula: kutula, kutuAc: kutuAc, parcala: parcala, Toplayici: Toplayici,
    utf8: utf8, metin: metin, BASLIK: BASLIK };
})();
if (typeof module !== 'undefined') module.exports = TxtQr;
