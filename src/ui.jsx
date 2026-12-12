// Komponen kecil yang dipakai di banyak halaman.

// Logo kaca pembesar dengan tanda centang di dalamnya.
export function Logo({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="20" cy="20" r="14" fill="#ffd23f" stroke="#1b2550" strokeWidth="4" />
      <path d="M13 20.5l5 5 9-10" fill="none" stroke="#1b2550" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30.5 30.5L42 42" stroke="#1b2550" strokeWidth="6" strokeLinecap="round" />
    </svg>
  )
}

export function Brand() {
  return <div className="brand"><Logo size={34} /> Kuis Detektif Logika</div>
}

export function Avatar({ name }) {
  const ch = (name || '?').trim().charAt(0).toUpperCase() || '?'
  return <span className="avatar" aria-hidden="true">{ch}</span>
}

// Soal disimpan dengan awalan "[Mudah]" / "[Sedang]" / "[Sulit]".
// Awalan itu dipisah supaya tampil sebagai label, bukan bagian kalimat soal.
export function splitLevel(body = '') {
  const m = body.match(/^\s*\[(Mudah|Sedang|Sulit)\]\s*/i)
  if (!m) return { level: null, text: body }
  const lv = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase()
  return { level: lv, text: body.slice(m[0].length) }
}

export function LevelBadge({ level }) {
  if (!level) return null
  const cls = level === 'Mudah' ? 'mint' : level === 'Sedang' ? 'marker' : 'coral'
  return <span className={`badge ${cls}`}>{level}</span>
}

export const TYPE_LABEL = {
  pilihan_ganda: 'Pilihan ganda',
  isian: 'Isian singkat',
  tabel_kebenaran: 'Tabel kebenaran',
  cari_bug: 'Cari & perbaiki bug',
}
