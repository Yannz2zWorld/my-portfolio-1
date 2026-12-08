import { site } from '../site'
import { useReveal } from '../ui'

const BUILD = [
  { k: 'Ruangan', v: 'Rumah putih: dinding dengan lubang jendela, kusen, ambang, dua daun jendela yang terbuka, buku, dan cangkir. Semuanya bentuk dasar yang disusun dengan kode, tanpa model jadi.' },
  { k: 'Kerangka', v: 'Model karakter tidak punya tulang. Lewat skrip Blender saya pasang tiga belas tulang dan menghitung bobot kulit tiap titik sendiri, lalu membuat shape key untuk kedipan.' },
  { k: 'Gerak hidup', v: 'Tidak ada klip animasi. Pegas dan noise berlapis membuat tiap sendi terus bergerak pelan, dan setiap beberapa detik dia memilih gerak baru: menggeser berat badan, menoleh ke luar, menunduk, mengetuk ambang, atau melambai. Tangannya dipegang IK di ambang.' },
  { k: 'Angin dan malam', v: 'Angin datang dari kanan. Shader verteks membelokkan rambut dan tirai ke kiri dengan hembusan yang naik turun. Pinus dan rumah dimodelkan di Blender lewat skrip: pinus dari kartu ranting jarum, rumah dengan papan putih, atap sirap, teras, dan jendela yang menyala. Malamnya diolah seperti game horor: lampu jalan dengan berkas cahaya berdebu, satu lampu yang sekarat dan berkedip, aspal basah yang memantulkan cahaya, kabut tanah, lalu grading dingin, grain, dan vignette di akhir.' },
]

export function About() {
  const ref = useReveal<HTMLElement>()
  return (
    <section ref={ref} id="tentang" aria-labelledby="tentang-h" className="gutter border-t border-line-strong py-[clamp(96px,12vw,180px)]">
      <div className="grid grid-cols-12 gap-x-6 gap-y-10">
        <div className="col-span-12 md:col-span-3">
          <h2 id="tentang-h" className="flex items-center gap-3" data-r>
            <span aria-hidden="true" className="h-2 w-2 bg-accent" />
            <span className="wide text-[15px] font-semibold">Tentang</span>
          </h2>
        </div>
        <p className="col-span-12 text-[clamp(28px,3.6vw,56px)] font-medium leading-[1.08] tracking-[-0.025em] md:col-span-9" data-r>
          {site.about.statement}
        </p>
        <div className="col-span-12 grid grid-cols-1 gap-6 md:col-span-6 md:col-start-4 md:grid-cols-2">
          {site.about.paragraphs.map((p, i) => (
            <p key={i} className={`text-[16px] leading-[1.65] ${i === 2 ? 'md:col-span-2' : ''} ${i === 0 ? 'text-paper' : 'text-mute'}`} data-r>
              {p}
            </p>
          ))}
        </div>
        <dl className="col-span-12 self-end md:col-span-3" data-r>
          {site.about.facts.map((f) => (
            <div key={f.label} className="border-t border-line py-3">
              <dt className="small">{f.label}</dt>
              <dd className="mt-0.5 text-[15px]">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-[clamp(80px,10vw,150px)] grid grid-cols-12 gap-x-6 gap-y-10">
        <div className="col-span-12 md:col-span-3" data-r>
          <h3 className="flex items-center gap-3">
            <span aria-hidden="true" className="h-2 w-2 bg-accent" />
            <span className="wide text-[15px] font-semibold">Cara adegan dibuat</span>
          </h3>
        </div>
        <dl className="col-span-12 grid grid-cols-1 gap-x-6 sm:grid-cols-2 md:col-span-9">
          {BUILD.map((b) => (
            <div key={b.k} className="border-t border-line py-5" data-r>
              <dt className="wide text-[15px] font-semibold">{b.k}</dt>
              <dd className="mt-2 max-w-[44ch] text-[15px] leading-relaxed text-mute">{b.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
