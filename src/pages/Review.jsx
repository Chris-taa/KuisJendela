import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { truthRows, JENIS_BUG } from '../truthTable'
import { Brand, splitLevel, LevelBadge, TYPE_LABEL } from '../ui'

// Halaman pembahasan untuk siswa: soal, jawabannya, dan kunci.
// Data datang dari fungsi review_attempt, yang hanya mau menjawab kalau
// siswa sudah selesai dan pengajar sudah membuka pembahasan.

const STATUS = {
  benar: { label: 'Benar', icon: '✓', cls: 'mint' },
  salah: { label: 'Salah', icon: '✗', cls: 'coral' },
  menunggu: { label: 'Sedang diperiksa pengajar', icon: '…', cls: 'marker' },
}

const jenisLabel = (v, opts) => {
  const list = Array.isArray(opts?.jenis_options) && opts.jenis_options.length ? opts.jenis_options : JENIS_BUG
  return list.find((j) => j.value === v)?.label || v || '-'
}

const parseSteps = (text) => text.split(/\r?\n/).map((line) => {
  const m = line.match(/^\s*(\d+)\.\s?(.*)$/)
  return m ? { n: +m[1], text: m[2] } : { n: null, text: line }
})

export default function Review() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [show, setShow] = useState('semua')

  useEffect(() => {
    supabase.rpc('review_attempt', { p_quiz: id }).then(({ data, error }) => {
      if (error) setErr(error.message)
      else setData(data)
    })
  }, [id])

  const back = <Link to="/"><button className="ghost">Kembali</button></Link>

  if (err) return (
    <div className="wrap" style={{ maxWidth: 640 }}>
      <header className="topbar"><Brand />{back}</header>
      <div className="empty"><strong>{err}.</strong><p style={{ margin: '.3rem 0 0' }}>Coba lagi nanti setelah pengajarmu membuka pembahasan.</p></div>
    </div>
  )
  if (!data) return <p className="center">Memuat pembahasan…</p>

  const items = data.items || []
  const count = (s) => items.filter((x) => x.status === s).length
  const shown = show === 'semua' ? items : items.filter((x) => x.status === show)

  return (
    <div className="wrap">
      <header className="topbar"><Brand />{back}</header>

      <section className="card review-summary">
        <div>
          <p className="muted" style={{ margin: 0 }}>Pembahasan</p>
          <h1 style={{ margin: '.15rem 0 .6rem' }}>{data.title}</h1>
          <div className="sum-row">
            <span className="badge mint">{count('benar')} benar</span>
            <span className="badge coral">{count('salah')} salah</span>
            {count('menunggu') > 0 && <span className="badge marker">{count('menunggu')} sedang diperiksa</span>}
          </div>
        </div>
        <div className="stamp" aria-label={`Nilai ${data.score}`}><div><b>{Math.round(+data.score || 0)}</b><small>nilai</small></div></div>
      </section>

      <div className="seg small" role="tablist" aria-label="Tampilkan soal" style={{ margin: '0 0 1rem' }}>
        {[['semua', `Semua (${items.length})`], ['salah', `Yang salah (${count('salah')})`], ['benar', `Yang benar (${count('benar')})`]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={show === k} className={show === k ? 'on' : ''} onClick={() => setShow(k)}>{l}</button>
        ))}
      </div>

      {shown.length === 0 && <div className="empty"><strong>{show === 'salah' ? 'Tidak ada yang salah. Keren!' : 'Tidak ada soal di sini.'}</strong></div>}

      {shown.map((it) => {
        const st = STATUS[it.status] || STATUS.salah
        const { level, text } = splitLevel(it.body || '')
        return (
          <article key={it.position} className={`card rv-item rv-${it.status}`}>
            <header className="qhead">
              <span className={`rv-mark ${st.cls}`} aria-hidden="true">{st.icon}</span>
              <span className="qnum">Soal {it.position}</span>
              <LevelBadge level={level} />
              <span className="badge">{TYPE_LABEL[it.question_type] || 'Soal'}</span>
              <span className={`badge ${st.cls} push-right`}>{st.label}</span>
            </header>

            {it.question_type !== 'cari_bug' && <div className="qbody">{text}</div>}
            {it.kosong && <p className="rv-empty">Kamu tidak menjawab soal ini.</p>}

            {it.question_type === 'pilihan_ganda' && (
              <div>
                {(it.options || []).map((o, idx) => {
                  const mine = it.chosen_index === idx
                  const key = it.correct_index === idx
                  return (
                    <div key={idx} className={`option static ${key ? 'is-key' : ''} ${mine && !key ? 'is-wrong' : ''}`}>
                      <span className="letter">{String.fromCharCode(65 + idx)}</span>
                      <span style={{ flex: 1 }}>{o}</span>
                      {mine && <span className="tag">Jawabanmu</span>}
                      {key && <span className="tag key">Kunci</span>}
                    </div>
                  )
                })}
              </div>
            )}

            {it.question_type === 'isian' && (
              <div className="rv-pairs">
                <div className={`rv-pair ${it.status === 'benar' ? 'ok' : it.status === 'salah' ? 'no' : ''}`}>
                  <span className="muted">Jawabanmu</span>
                  <strong>{(it.chosen_text || '').trim() || <em className="muted">(kosong)</em>}</strong>
                </div>
                <div className="rv-pair ok">
                  <span className="muted">Jawaban yang benar</span>
                  <strong>{(it.accepted_answers || []).slice(0, 3).join(' / ') || '-'}</strong>
                </div>
              </div>
            )}

            {it.question_type === 'tabel_kebenaran' && (() => {
              const vars = it.options?.variables || ['A', 'B']
              const rows = truthRows(vars.length)
              const mine = Array.isArray(it.chosen_table) ? it.chosen_table : []
              const key = Array.isArray(it.correct_table) ? it.correct_table : []
              return (
                <div className="scroll">
                  <table className="tt">
                    <thead><tr>{vars.map((v) => <th key={v}>{v}</th>)}<th>Jawabanmu</th><th>Kunci</th></tr></thead>
                    <tbody>
                      {rows.map((row, ri) => {
                        const ok = mine[ri] === key[ri]
                        return (
                          <tr key={ri} className={ok ? '' : 'row-wrong'}>
                            {row.map((b, ci) => <td key={ci} className="bit">{b}</td>)}
                            <td className="bit">{mine[ri] ?? '-'} {!ok && <span aria-label="salah">✗</span>}</td>
                            <td className="bit">{key[ri]}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )
            })()}

            {it.question_type === 'cari_bug' && (() => {
              const lines = parseSteps(text)
              const first = lines.findIndex((l) => l.n !== null)
              const introRaw = first > 0 ? lines.slice(0, first).map((l) => l.text).join('\n').trim() : ''
              const intro = /^start$/i.test(introRaw) ? '' : introRaw
              const listed = intro ? lines.slice(first) : lines
              const langkahOk = it.chosen_langkah === it.correct_langkah
              const jenisOk = it.chosen_jenis === it.correct_jenis
              return (
                <div className="stack">
                  {intro && <div className="qbody" style={{ marginBottom: 0 }}>{intro}</div>}
                  <div className="steps">
                    {listed.map((l, k) => l.n === null
                      ? (l.text.trim() ? <div key={k} className="step plain"><span className="n" /> {l.text}</div> : null)
                      : (
                        <div key={k} className={`step static ${l.n === it.correct_langkah ? 'is-key' : ''} ${l.n === it.chosen_langkah && !langkahOk ? 'is-wrong' : ''}`}>
                          <span className="n">{l.n}.</span><span style={{ flex: 1 }}>{l.text}</span>
                          {l.n === it.chosen_langkah && <span className="tag">Pilihanmu</span>}
                          {l.n === it.correct_langkah && <span className="tag key">Bug di sini</span>}
                        </div>
                      ))}
                  </div>
                  <div className="rv-pairs">
                    <div className={`rv-pair ${jenisOk ? 'ok' : 'no'}`}>
                      <span className="muted">Jenis bug pilihanmu</span>
                      <strong>{it.chosen_jenis ? jenisLabel(it.chosen_jenis, it.options) : <em className="muted">(belum dipilih)</em>}</strong>
                    </div>
                    <div className="rv-pair ok">
                      <span className="muted">Jenis bug yang benar</span>
                      <strong>{jenisLabel(it.correct_jenis, it.options)}</strong>
                    </div>
                  </div>
                  <div className="rv-pair">
                    <span className="muted">Cara memperbaiki menurutmu</span>
                    <strong>{(it.chosen_text || '').trim() || <em className="muted">(kosong)</em>}</strong>
                  </div>
                  {(it.perbaikan_keywords || []).length > 0 && (
                    <div className="rv-pair ok">
                      <span className="muted">Kata kunci perbaikan yang benar</span>
                      <strong>{it.perbaikan_keywords.slice(0, 4).join(', ')}</strong>
                    </div>
                  )}
                </div>
              )
            })()}
          </article>
        )
      })}
    </div>
  )
}