# YannAjah — ruangan di malam hari

Portfolio 3D: pandangan dari dalam rumah putih ke jendela terbuka. Di luar, malam di perumahan dekat hutan pinus; seorang gadis menunggu di ambang jendela, berkedip, bernapas, rambutnya tertiup angin.

- Three.js + React + Vite + Tailwind, font Mona Sans
- Karakter dipasangi kerangka lewat skrip Blender, digerakkan prosedural (pegas, noise, IK tangan)
- Pinus, rumah, lampu jalan dimodelkan di Blender lewat skrip (`public/world.json`)
- Malam: lampu jalan dengan berkas cahaya, aspal basah, kabut tanah, bloom, grading kamera

Model karakter berasal dari kreator lain dan diubah untuk halaman ini.

```bash
npm install
npm run dev
npm run build   # hasil di dist/
```

Branch ini berdiri sendiri dan tidak terkait dengan Diriku Panel di branch `main`.
