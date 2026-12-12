import { useState } from 'react'
import { supabase } from '../supabase'
import { Logo } from '../ui'

const toEmail = (u) => `${u.trim().toLowerCase()}@kuis.local`

export default function Login() {
  const [mode, setMode] = useState('masuk')
  const [f, setF] = useState({ username: '', password: '', nama: '', kelas: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!/^[a-z0-9._-]{3,}$/i.test(f.username.trim())) return setErr('Username minimal 3 karakter: huruf, angka, titik, strip, atau garis bawah.')
    if (f.password.length < 6) return setErr('Password minimal 6 karakter.')
    setBusy(true)
    const email = toEmail(f.username)
    const { error } = mode === 'masuk'
      ? await supabase.auth.signInWithPassword({ email, password: f.password })
      : await supabase.auth.signUp({ email, password: f.password,
          options: { data: { full_name: f.nama.trim(), class_name: f.kelas.trim() } } })
    setBusy(false)
    if (error) setErr(mode === 'masuk' ? 'Username atau password salah.' : error.message)
  }

  const go = (m) => { setMode(m); setErr('') }

  return (
    <main className="login">
      <div className="login-box">
        <div className="login-head">
          <Logo size={64} />
          <h1>Kuis Detektif Logika</h1>
          <p className="muted">{mode === 'masuk' ? 'Masuk untuk mengerjakan misi kuis dari pengajarmu.' : 'Buat akun dulu, setelah itu masukkan kunci batch dari pengajar.'}</p>
        </div>
        <form className="card stack" onSubmit={submit}>
          <div className="switch" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'masuk'} className={mode === 'masuk' ? 'on' : ''} onClick={() => go('masuk')}>Masuk</button>
            <button type="button" role="tab" aria-selected={mode === 'daftar'} className={mode === 'daftar' ? 'on' : ''} onClick={() => go('daftar')}>Daftar</button>
          </div>
          {mode === 'daftar' && (<>
            <div><label htmlFor="nama">Nama lengkap</label><input id="nama" value={f.nama} onChange={set('nama')} autoComplete="name" required /></div>
            <div><label htmlFor="kelas">Kelas</label><input id="kelas" value={f.kelas} onChange={set('kelas')} placeholder="mis. 5A" required /></div>
          </>)}
          <div><label htmlFor="username">Username</label><input id="username" value={f.username} onChange={set('username')} autoCapitalize="none" autoComplete="username" required /></div>
          <div><label htmlFor="password">Password</label><input id="password" type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'} required /></div>
          {err && <div className="err" role="alert">{err}</div>}
          <button className="big" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Sebentar…' : mode === 'masuk' ? 'Masuk' : 'Buat akun'}
          </button>
        </form>
      </div>
    </main>
  )
}
