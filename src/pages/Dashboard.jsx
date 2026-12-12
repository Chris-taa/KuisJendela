import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../supabase";
import { Brand, Avatar } from "../ui";

export default function Dashboard({ profile }) {
  const [quizzes, setQuizzes] = useState(null);
  const [attempts, setAttempts] = useState({});
  const [key, setKey] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => {
    const { data: q } = await supabase
      .from("quizzes")
      .select("*, batches(name)")
      .eq("is_active", true);
    const { data: a } = await supabase
      .from("attempts")
      .select("quiz_id,score,finished_at");
    setQuizzes(q || []);
    setAttempts(Object.fromEntries((a || []).map((x) => [x.quiz_id, x])));
  };
  useEffect(() => {
    load();
  }, []);

  const join = async (e) => {
    e.preventDefault();
    setMsg("");
    const { error } = await supabase.rpc("join_batch", { p_key: key });
    if (error)
      return setMsg(
        "Kunci salah atau batch sudah ditutup. Cek lagi ke pengajarmu.",
      );
    setKey("");
    setMsg("Berhasil masuk batch!");
    load();
  };

  const first = (profile.full_name || "").trim().split(/\s+/)[0] || "Detektif";

  return (
    <div className="wrap">
      <header className="topbar">
        <Brand />
        <div className="who">
          <Avatar name={profile.full_name} />
          <button className="ghost" onClick={() => supabase.auth.signOut()}>
            Keluar
          </button>
        </div>
      </header>

      <section className="hello" style={{ marginBottom: "1.25rem" }}>
        <h1>Halo, {first}!</h1>
        <p className="muted">
          {profile.full_name}
          {profile.class_name ? `, kelas ${profile.class_name}` : ""}
        </p>
      </section>

      <form className="card" onSubmit={join}>
        <div className="join">
          <div>
            <label htmlFor="kunci">Punya kunci batch dari pengajar?</label>
            <input
              id="kunci"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="mis. LOGIKA-AB12CD"
              autoCapitalize="characters"
              required
            />
          </div>
          <button>Gabung batch</button>
        </div>
        {msg && (
          <p
            className={msg.startsWith("Berhasil") ? "saved" : "err"}
            style={{ margin: ".6rem 0 0" }}
            role="status"
          >
            {msg}
          </p>
        )}
      </form>

      <h2 style={{ marginTop: "1.75rem" }}>Misi kuis kamu</h2>
      {quizzes === null && <p className="muted">Memuat…</p>}
      {quizzes?.length === 0 && (
        <div className="empty">
          <strong>Belum ada kuis yang dibuka.</strong>
          <p style={{ margin: ".3rem 0 0" }}>
            Masukkan kunci batch di atas, atau tunggu pengajarmu membuka kuis.
          </p>
        </div>
      )}
      {quizzes?.map((q) => {
        const a = attempts[q.id];
        const state = a?.finished_at ? "done" : a ? "going" : "new";
        return (
          <div className={`card quiz-item ${state}`} key={q.id}>
            <div>
              <h3 style={{ margin: 0 }}>{q.title}</h3>
              <div className="quiz-meta">
                {q.batches?.name && (
                  <span className="badge">{q.batches.name}</span>
                )}
                <span className="muted">{q.duration_minutes} menit</span>
                {state === "going" && (
                  <span className="badge marker">Sedang dikerjakan</span>
                )}
              </div>
            </div>
            {state === "done" ? (
              <div className="done-side">
                <div className="stamp" aria-label={`Nilai ${a.score}`}>
                  <div>
                    <b>{Math.round(+a.score)}</b>
                    <small>nilai</small>
                  </div>
                </div>
                {q.review_open ? (
                  <Link to={`/pembahasan/${q.id}`}>
                    <button className="ghost sm">Lihat pembahasan</button>
                  </Link>
                ) : (
                  <span className="muted small-note">
                    Pembahasan belum dibuka
                  </span>
                )}
              </div>
            ) : (
              <Link to={`/kuis/${q.id}`}>
                <button>{state === "going" ? "Lanjutkan" : "Mulai"}</button>
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}
