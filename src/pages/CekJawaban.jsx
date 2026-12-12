import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabase'
import { splitLevel, LevelBadge } from '../ui'

// Tab "Cek Jawaban": jawaban isian & cari bug, dipilah per batch, per kuis, lalu per soal.
// Jawaban yang isinya sama digabung, jadi cukup satu klik untuk menilai semuanya.

const norm = (t) => (t || '').toLowerCase().replace(/\s+/g, ' ').trim()

const JENIS = {
  urutan: 'Bug Urutan', kondisi: 'Bug Kondisi', perulangan: 'Bug Perulangan',
  syntax: 'Syntax Error', logic: 'Logic Error', runtime: 'Runtime Error',
}
const jenisLabel = (v) => JENIS[v] || v || '-'

const STATUS = {
  perlu_dicek: { label: 'Perlu dicek', cls: 'marker' },
  benar_otomatis: { label: 'Benar, cocok kunci', cls: 'mint' },
  benar_manual: { label: 'Benar (kamu nilai)', cls: 'mint' },
  salah_manual: { label: 'Salah (kamu nilai)', cls: 'coral' },
  salah_otomatis: { label: 'Salah', cls: 'coral' },
}
const statusOf = (r) => (r.status === 'benar_manual' && !r.bisa_benar ? { label: 'Benar (bonus)', cls: 'mint' } : STATUS[r.status])

const FILTERS = [
  ['perlu_dicek', 'Perlu dicek'],
  ['manual', 'Sudah kamu nilai'],
  ['semua', 'Semua jawaban'],
]

export default function CekJawaban() {
  const [summary, setSummary] = useState(null)
  const [sel, setSel] = useState(null)
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState('perlu_dicek')
  const [tipe, setTipe] = useState('')
  const [cari, setCari] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [toast, setToast] = useState('')
  const [editKey, setEditKey] = useState(null)
  const [keyText, setKeyText] = useState('')
  const [openBody, setOpenBody] = useState({})
  const [openGroup, setOpenGroup] = useState({})

  const loadSummary = async (keepSel = true) => {
    const { data, error } = await supabase.from('ringkasan_cek_jawaban').select('*').order('created_at')
    if (error) {
      setErr('Halaman ini butuh file supabase/migration_cek_jawaban.sql. Jalankan file itu sekali di Supabase > SQL Editor, lalu muat ulang halaman.')
      setSummary([])
      return
    }
    setSummary(data)
    if (!keepSel || !sel) {
      const first = data.find((q) => q.perlu_dicek > 0) || data.find((q) => q.total > 0)
      if (first) setSel(first.quiz_id)
    }
  }

  const loadRows = async (quizId) => {
    if (!quizId) return
    const { data, error } = await supabase.from('jawaban_review').select('*')
      .eq('quiz_id', quizId).order('position').order('nama').limit(5000)
    if (error) return setErr(error.message)
    setRows(data || [])
  }

  useEffect(() => { loadSummary(false) }, [])
  useEffect(() => { setRows(null); setEditKey(null); loadRows(sel) }, [sel])

  const flash = (t) => { setToast(t); setTimeout(() => setToast(''), 2600) }
  const refresh = async () => { await Promise.all([loadRows(sel), loadSummary(true)]) }

  const grade = async (qid, items, val) => {
    setBusy(true)
    const { error } = await supabase.rpc('admin_grade_many', {
      p_question: qid, p_attempts: items.map((r) => r.attempt_id), p_correct: val,
    })
    setBusy(false)
    if (error) return alert(error.message)
    flash(val === null ? 'Penilaian dibatalkan, nilai siswa dihitung ulang.'
      : `${items.length} jawaban ditandai ${val ? 'benar' : 'salah'}. Nilai siswa sudah diperbarui.`)
    refresh()
  }

  const saveKey = async (q, list) => {
    const clean = [...new Map(list.map((x) => x.trim()).filter(Boolean).map((x) => [norm(x), x])).values()]
    if (q.tipe === 'isian' && clean.length === 0) return alert('Isi minimal satu jawaban yang diterima.')
    setBusy(true)
    const { error } = await supabase.rpc('admin_update_key', {
      p_question: q.question_id,
      p_accepted: q.tipe === 'isian' ? clean : null,
      p_keywords: q.tipe === 'cari_bug' ? clean : null,
    })
    setBusy(false)
    if (error) return alert(error.message)
    setEditKey(null)
    flash('Kunci disimpan. Nilai semua siswa di kuis ini sudah dihitung ulang.')
    refresh()
  }

  // ---------- data untuk panel kiri ----------
  const batches = useMemo(() => {
    const m = new Map()
    for (const q of summary || []) {
      if (!m.has(q.batch_id)) m.set(q.batch_id, { name: q.batch, quizzes: [], perlu: 0 })
      const b = m.get(q.batch_id)
      b.quizzes.push(q)
      b.perlu += Number(q.perlu_dicek)
    }
    return [...m.values()]
  }, [summary])
  const cur = (summary || []).find((q) => q.quiz_id === sel)

  // ---------- kelompokkan: soal > jawaban yang sama ----------
  const questions = useMemo(() => {
    if (!rows) return []
    const keyword = norm(cari)
    const pass = (r) =>
      (filter === 'semua'
        || (filter === 'perlu_dicek' && r.status === 'perlu_dicek')
        || (filter === 'manual' && (r.status === 'benar_manual' || r.status === 'salah_manual')))
      && (!tipe || r.tipe === tipe)
      && (!keyword || norm(r.nama).includes(keyword))
    const qmap = new Map()
    for (const r of rows) {
      if (!qmap.has(r.question_id)) qmap.set(r.question_id, { ...r, all: [], groups: new Map() })
      const q = qmap.get(r.question_id)
      q.all.push(r)
      if (!pass(r)) continue
      const gk = r.tipe === 'cari_bug' ? `${r.chosen_langkah}|${r.chosen_jenis}|${norm(r.jawaban_teks)}` : norm(r.jawaban_teks)
      if (!q.groups.has(gk)) q.groups.set(gk, { key: gk, text: r.jawaban_teks, langkah: r.chosen_langkah, jenis: r.chosen_jenis, items: [] })
      q.groups.get(gk).items.push(r)
    }
    const rank = (g) => (g.items.some((r) => r.status === 'perlu_dicek') ? 0 : 1)
    return [...qmap.values()]
      .map((q) => ({ ...q, groups: [...q.groups.values()].sort((a, b) => rank(a) - rank(b) || b.items.length - a.items.length) }))
      .filter((q) => q.groups.length > 0)
      .sort((a, b) => a.position - b.position)
  }, [rows, filter, tipe, cari])

  const shownCount = questions.reduce((t, q) => t + q.groups.reduce((s, g) => s + g.items.length, 0), 0)

  if (err) return <div className="banner" role="alert">{err}</div>
  if (!summary) return <p className="muted">Memuat…</p>
  if (summary.length === 0) return <div className="empty"><strong>Belum ada kuis.</strong></div>

  return (
    <div className="review">
      {/* ---------- panel kiri: batch > kuis ---------- */}
      <aside className="review-nav card">
        <label htmlFor="pilih-kuis" className="only-mobile">Pilih kuis</label>
        <select id="pilih-kuis" className="only-mobile" value={sel || ''} onChange={(e) => setSel(e.target.value)}>
          {batches.map((b) => (
            <optgroup key={b.name} label={b.name}>
              {b.quizzes.map((q) => (
                <option key={q.quiz_id} value={q.quiz_id}>{q.kuis}{q.perlu_dicek > 0 ? ` (${q.perlu_dicek} perlu dicek)` : ''}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <div className="only-desktop">
          {batches.map((b) => (
            <div key={b.name} className="nav-batch">
              <div className="nav-batch-name">
                <span>{b.name}</span>
                {b.perlu > 0 && <span className="count">{b.perlu}</span>}
              </div>
              {b.quizzes.map((q) => (
                <button key={q.quiz_id}
                  className={`nav-quiz ${q.quiz_id === sel ? 'on' : ''} ${Number(q.total) === 0 ? 'dim' : ''}`}
                  aria-current={q.quiz_id === sel ? 'true' : undefined}
                  onClick={() => setSel(q.quiz_id)}>
                  <span className="nav-quiz-title">{q.kuis}</span>
                  <span className="nav-quiz-sub">
                    {Number(q.total) === 0 ? 'Belum ada jawaban'
                      : q.perlu_dicek > 0 ? <span className="count">{q.perlu_dicek} perlu dicek</span>
                      : 'Semua beres'}
                    <span className="nav-date">{new Date(q.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </aside>

      {/* ---------- isi utama ---------- */}
      <section className="review-main">
        {cur && (
          <div className="review-head">
            <div>
              <span className="badge">{cur.batch}</span>
              <h2 style={{ margin: '.35rem 0 0' }}>{cur.kuis}</h2>
            </div>
            <div className="mini-stats">
              <div><b>{cur.perlu_dicek}</b><span>perlu dicek</span></div>
              <div><b>{cur.dinilai_manual}</b><span>kamu nilai</span></div>
              <div><b>{cur.total}</b><span>jawaban isian & bug</span></div>
            </div>
          </div>
        )}

        <div className="review-tools">
          <div className="seg small" role="tablist" aria-label="Status jawaban">
            {FILTERS.map(([k, l]) => (
              <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>
          <select value={tipe} onChange={(e) => setTipe(e.target.value)} aria-label="Tipe soal">
            <option value="">Isian & cari bug</option>
            <option value="isian">Isian saja</option>
            <option value="cari_bug">Cari bug saja</option>
          </select>
          <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama siswa…" aria-label="Cari nama siswa" />
        </div>

        {toast && <div className="toast" role="status">{toast}</div>}
        {rows === null && <p className="muted">Memuat jawaban…</p>}

        {rows && questions.length === 0 && (
          <div className="empty">
            {filter === 'perlu_dicek'
              ? <><strong>Tidak ada yang perlu dicek di kuis ini.</strong><p style={{ margin: '.3rem 0 0' }}>Pilih "Semua jawaban" kalau mau melihat atau mengubah penilaian.</p></>
              : <strong>Tidak ada jawaban yang cocok dengan filter ini.</strong>}
          </div>
        )}

        {rows && questions.length > 0 && (
          <p className="muted" style={{ margin: '0 0 .75rem' }}>{shownCount} jawaban dari {questions.length} soal</p>
        )}

        {questions.map((q) => {
          const { level, text } = splitLevel(q.pertanyaan || '')
          const isBug = q.tipe === 'cari_bug'
          const keys = (isBug ? q.perbaikan_keywords : q.accepted_answers) || []
          const long = text.length > 140 || text.includes('\n')
          const perlu = q.all.filter((r) => r.status === 'perlu_dicek').length
          return (
            <article className="card review-q" key={q.question_id}>
              <header className="qhead">
                <span className="qnum">Soal {q.position}</span>
                <LevelBadge level={level} />
                <span className="badge">{isBug ? 'Cari & perbaiki bug' : 'Isian'}</span>
                {perlu > 0 && <span className="badge marker">{perlu} perlu dicek</span>}
                {(() => {
                  const belum = q.all.filter((r) => !r.status.startsWith('benar'))
                  if (!belum.length) return null
                  return (
                    <button className="link push-right" disabled={busy} title="Untuk soal yang bermasalah: semua jawaban di soal ini dihitung benar"
                      onClick={() => {
                        if (confirm(`Hitung BENAR semua ${belum.length} jawaban yang belum benar di Soal ${q.position}? Bisa dibatalkan per jawaban nanti.`))
                          grade(q.question_id, belum, true)
                      }}>Benarkan semua di soal ini ({belum.length})</button>
                  )
                })()}
              </header>

              <div className={`review-body ${long && !openBody[q.question_id] ? 'clamp' : ''}`}>{text}</div>
              {long && (
                <button className="link" onClick={() => setOpenBody((o) => ({ ...o, [q.question_id]: !o[q.question_id] }))}>
                  {openBody[q.question_id] ? 'Ringkas soal' : 'Lihat soal lengkap'}
                </button>
              )}

              {/* ---------- kunci ---------- */}
              <div className="keybox">
                {editKey === q.question_id ? (
                  <div className="stack">
                    <label htmlFor={`key-${q.question_id}`}>
                      {isBug ? 'Kata kunci perbaikan (satu per baris)' : 'Jawaban yang diterima (satu per baris)'}
                    </label>
                    <textarea id={`key-${q.question_id}`} rows={Math.min(8, Math.max(3, keyText.split('\n').length + 1))}
                      value={keyText} onChange={(e) => setKeyText(e.target.value)} />
                    <p className="muted" style={{ margin: 0 }}>
                      {isBug
                        ? 'Penjelasan siswa dianggap benar kalau memuat salah satu kata kunci, dan langkah serta jenis bugnya juga benar.'
                        : 'Huruf besar/kecil dan spasi berlebih diabaikan.'} Setelah disimpan, nilai semua siswa dihitung ulang.
                    </p>
                    <div className="row">
                      <button disabled={busy} onClick={() => saveKey(q, keyText.split(/\n/))}>Simpan kunci</button>
                      <button className="ghost" onClick={() => setEditKey(null)}>Batal</button>
                    </div>
                  </div>
                ) : (
                  <div className="row between">
                    <div className="keyline">
                      {isBug && <span className="muted">Langkah <b>{q.correct_langkah}</b>, {jenisLabel(q.correct_jenis)}. Kata kunci:</span>}
                      {!isBug && <span className="muted">Kunci:</span>}
                      {keys.length ? keys.map((k) => <span className="chip" key={k}>{k}</span>) : <em className="muted">belum ada</em>}
                    </div>
                    <button className="ghost sm" onClick={() => { setEditKey(q.question_id); setKeyText(keys.join('\n')) }}>Ubah kunci</button>
                  </div>
                )}
              </div>

              {/* ---------- kelompok jawaban ---------- */}
              <div className="groups">
                {q.groups.map((g) => {
                  const st = [...new Set(g.items.map((r) => r.status))]
                  const one = st.length === 1 ? statusOf(g.items[0]) : null
                  const langkahOk = isBug && g.langkah === q.correct_langkah
                  const jenisOk = isBug && g.jenis === q.correct_jenis
                  const wrongStep = isBug && !(langkahOk && jenisOk)
                  const anyManual = g.items.some((r) => r.manual_correct !== null)
                  const empty = !(g.text || '').trim()
                  const gid = `${q.question_id}:${g.key}`
                  const inKey = !isBug && keys.some((k) => norm(k) === norm(g.text))
                  return (
                    <div className={`group ${st.includes('perlu_dicek') ? 'todo' : ''}`} key={g.key}>
                      <div className="group-main">
                        {isBug && (
                          <div className="bugline">
                            <span className={langkahOk ? 'ok' : 'no'}>Langkah {g.langkah ?? '-'}</span>
                            <span className={jenisOk ? 'ok' : 'no'}>{jenisLabel(g.jenis)}</span>
                          </div>
                        )}
                        <div className="answer">{empty ? <em className="muted">(kosong)</em> : g.text}</div>
                        <div className="who-list">
                          <span className="muted">{g.items.length} siswa:</span>{' '}
                          {g.items.map((r) => r.nama).join(', ')}
                        </div>
                        {wrongStep && <p className="muted note">Langkah atau jenis bug tidak cocok dengan kunci. Kalau mau tetap dihitung (misalnya sebagai bonus), klik Benar.</p>}
                      </div>

                      <div className="group-side">
                        {one ? <span className={`badge ${one.cls}`}>{one.label}</span> : <span className="badge">Campuran</span>}
                        <div className="group-actions">
                          <button className="ok sm" disabled={busy}
                            onClick={() => grade(q.question_id, g.items, true)}>Benar{g.items.length > 1 ? ` (${g.items.length})` : ''}</button>
                          <button className="ghost sm" disabled={busy} onClick={() => grade(q.question_id, g.items, false)}>Salah</button>
                          {anyManual && <button className="link" disabled={busy} onClick={() => grade(q.question_id, g.items, null)}>Batalkan</button>}
                        </div>
                        {!isBug && !empty && !inKey && (
                          <button className="link" disabled={busy} title="Jawaban ini jadi benar otomatis untuk semua siswa, termasuk yang mengerjakan nanti"
                            onClick={() => saveKey(q, [...keys, g.text.trim()])}>+ Jadikan kunci</button>
                        )}
                        {g.items.length > 1 && (
                          <button className="link" onClick={() => setOpenGroup((o) => ({ ...o, [gid]: !o[gid] }))}>
                            {openGroup[gid] ? 'Tutup' : 'Nilai satu per satu'}
                          </button>
                        )}
                      </div>

                      {openGroup[gid] && (
                        <div className="each">
                          {g.items.map((r) => (
                            <div className="each-row" key={r.attempt_id}>
                              <span>{r.nama}{r.kelas ? <span className="muted"> ({r.kelas})</span> : null}</span>
                              <span className={`badge ${statusOf(r).cls}`}>{statusOf(r).label}</span>
                              <span className="group-actions">
                                <button className="ok sm" disabled={busy} onClick={() => grade(q.question_id, [r], true)}>Benar</button>
                                <button className="ghost sm" disabled={busy} onClick={() => grade(q.question_id, [r], false)}>Salah</button>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}