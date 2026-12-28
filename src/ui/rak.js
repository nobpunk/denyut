// Sampul asli dalam bingkai kaca. Titik di bawah rak menelusuri riwayat tanpa mengubah pemutaran.
const alamat = id => id ? 'url(denyut://app/sampul/' + id + '.png)' : '';
const minim = matchMedia('(prefers-reduced-motion: reduce)');

export class Rak {
  constructor(wadah, bagian, saat) {
    this.wadah = wadah;
    this.titik = document.getElementById('titik');
    this.kartu = new Map();
    this.lega = false;
    this.fokus = 0;
    let x0 = null, bergeser = false;
    bagian.addEventListener('pointerdown', (e) => { if (e.button === 0) { x0 = e.clientX; bergeser = false; } });
    bagian.addEventListener('pointercancel', () => { x0 = null; });
    window.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) {
        bergeser = true;
        if (this.diam) this.telusuri(this.fokus + (dx < 0 ? 1 : -1));
        else saat.geser(dx < 0 ? 1 : -1);
        setTimeout(() => { bergeser = false; }, 60);
      }
    });
    wadah.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b && !bergeser) saat.pilih(b.dataset.kunci, !this.diam && b.dataset.kunci === this.aktif);
    });
    this.titik.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b) this.telusuri(Number(b.dataset.indeks));
    });
    let lalu = 0;
    wadah.addEventListener('wheel', e => {
      if (this.lirikAktif || !e.deltaY || performance.now() - lalu < 220) return;
      lalu = performance.now(); this.telusuri(this.fokus + Math.sign(e.deltaY));
    });
  }

  perbarui(daftar, main, diam = false, lirikAktif = false) {
    const urut = [...daftar].sort((a,b) => a.jarak - b.jarak);
    const aktif = daftar.find(l => !l.jarak)?.kunci;
    const ganti = aktif !== this.aktif || diam !== this.diam || lirikAktif !== this.lirikAktif;
    this.aktif = aktif; this.diam = diam; this.lirikAktif = lirikAktif;
    this.daftar = urut;
    const ada = new Set(urut.map(l => l.kunci));
    for (const [kunci, el] of this.kartu) if (!ada.has(kunci)) {
      this.kartu.delete(kunci); el.inert = true; el.style.opacity = '0'; el.removeAttribute('data-jarak');
      setTimeout(() => el.remove(), minim.matches ? 0 : 360);
    }
    if (ganti || this.titik.childElementCount !== urut.length) this.fokus = Math.max(0, urut.findIndex(l => !l.jarak));
    if (ganti || this.titik.childElementCount !== urut.length) this.titik.replaceChildren(...urut.map((l,i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.indeks = i; b.title = l.judul;
      b.setAttribute('aria-label', 'Lihat sampul ' + l.judul);
      return b;
    }));
    for (const lagu of urut) {
      let el = this.kartu.get(lagu.kunci);
      if (!el) {
        el = document.createElement('button');
        el.type = 'button'; el.className = 'kartu'; el.dataset.kunci = lagu.kunci;
        el.innerHTML = '<span class="bingkai"><span class="seni"></span></span><b dir="auto"></b><small dir="auto"></small><span class="bayang"></span>';
        this.kartu.set(lagu.kunci, el);
        this.#taruh(el, 1.4); el.style.opacity = '0';
        this.wadah.append(el); el.getBoundingClientRect();
      }
      const aktif = !diam && !lagu.jarak;
      const aksi = aktif ? (main ? 'Jeda' : 'Putar') : 'Cari di Spotify';
      el.title = aksi + ' · ' + lagu.judul + ' — ' + lagu.artis;
      el.setAttribute('aria-label', el.title);
      el.querySelector('b').textContent = lagu.judul;
      el.querySelector('small').textContent = lagu.artis || lagu.album;
      el.style.setProperty('--gambar', alamat(lagu.sampul) || 'none');
      el.classList.toggle('kosong', !lagu.sampul);
    }
    this.telusuri(this.fokus);
  }

  telusuri(indeks) {
    const n = this.daftar?.length;
    if (!n) return;
    this.fokus = (indeks + n) % n;
    this.daftar.forEach((l,i) => {
      let d = i - this.fokus;
      if (d > (n - 1) / 2) d -= n;
      if (d < -n / 2) d += n;
      const el = this.kartu.get(l.kunci);
      this.#taruh(el,d);
      el.dataset.jarak = String(d);
      this.titik.children[i].setAttribute('aria-pressed', String(!d));
      if (!d && this.seni !== el.firstChild.firstChild) {
        if (this.seni) this.seni.style.transform = '';
        this.seni = el.firstChild.firstChild;
      }
    });
  }

  lapang(ya) { this.lega = ya; this.telusuri(this.fokus); }
  lirik(x,y) {
    if (!minim.matches) this.wadah.style.perspectiveOrigin = (50 + x * 9).toFixed(1) + '% ' + (50 + y * 12).toFixed(1) + '%';
  }

  #taruh(el,d) {
    const a = Math.abs(d), s = Math.sign(d), jauh = a > (this.lirikAktif ? 0 : 2);
    const x = (this.lega ? 1.15 : 1) * (a ? 144 + (a - 1) * 111 : 0);
    el.style.transform = 'translateX(' + s*x + 'px) translateZ(' + (-a*123) + 'px) rotateY(' + (-s*(27 + a*4)) + 'deg)';
    el.style.zIndex = String(5 - Math.round(a));
    el.style.opacity = jauh ? '0' : '1';
    el.inert = jauh;
    el.style.visibility = jauh ? 'hidden' : 'visible';
    el.style.transitionDelay = jauh ? '0s, 0s, 360ms' : '0s';
    el.lastChild.style.opacity = String(a === 0 ? 0 : a <= 1 ? .08 : .23);
  }
  denyut(p) { if (this.seni) this.seni.style.transform = p > .002 ? 'scale(' + (1 + p * .035).toFixed(4) + ')' : ''; }
}
