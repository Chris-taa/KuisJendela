import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "../supabase";
import { useTabGuard } from "../useTabGuard";
import { truthRows, JENIS_BUG } from "../truthTable";
import { Brand, splitLevel, LevelBadge, TYPE_LABEL } from "../ui";

const fmt = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

// Pecah isi soal cari_bug jadi baris. Baris yang diawali "3." bisa diklik sebagai langkah.
const parseSteps = (text) =>
  text.split(/\r?\n/).map((line) => {
    const m = line.match(/^\s*(\d+)\.\s?(.*)$/);
    return m ? { n: +m[1], text: m[2] } : { n: null, text: line };
  });

const isDone = (q, v) => {
  if (q.question_type === "isian") return !!(v && String(v).trim());
  if (q.question_type === "tabel_kebenaran")
    return Array.isArray(v) && v.every((b) => b === 0 || b === 1);
  if (q.question_type === "cari_bug")
    return !!(
      v &&
      v.langkah !== "" &&
      v.langkah != null &&
      v.jenis &&
      v.teks &&
      v.teks.trim()
    );
  return v !== undefined && v !== null;
};

export default function Quiz() {
  const { id } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [att, setAtt] = useState(null);
  const [qs, setQs] = useState([]);
  const [ans, setAns] = useState({});
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(null);
  const [warn, setWarn] = useState("");
  const [result, setResult] = useState(null);
  const [starting, setStarting] = useState(false);
  const offset = useRef(0);
  const finishing = useRef(false);

  useEffect(() => {
    supabase
      .from("quizzes")
      .select("*")
      .eq("id", id)
      .single()
      .then(({ data }) => setQuiz(data));
  }, [id]);

  const start = async () => {
    setStarting(true);
    const { data, error } = await supabase.rpc("start_attempt", { p_quiz: id });
    setStarting(false);
    if (error) return alert(error.message);
    if (data.finished_at) {
      setAtt(data);
      setResult(data.score);
      return;
    }
    offset.current = new Date(data.server_now).getTime() - Date.now();
    try {
      await document.documentElement.requestFullscreen();
    } catch {}
    const { data: q } = await supabase
      .from("questions")
      .select("id,body,question_type,options,position")
      .eq("quiz_id", id)
      .order("position");
    const { data: a } = await supabase
      .from("answers")
      .select(
        "question_id,chosen_index,chosen_text,chosen_table,chosen_langkah,chosen_jenis",
      )
      .eq("attempt_id", data.attempt_id);
    setQs(q || []);
    setAns(
      Object.fromEntries(
        (a || []).map((x) => {
          if (x.chosen_langkah !== null && x.chosen_langkah !== undefined)
            return [
              x.question_id,
              {
                langkah: x.chosen_langkah,
                jenis: x.chosen_jenis,
                teks: x.chosen_text || "",
              },
            ];
          if (x.chosen_jenis)
            return [
              x.question_id,
              { langkah: "", jenis: x.chosen_jenis, teks: x.chosen_text || "" },
            ];
          if (x.chosen_table !== null && x.chosen_table !== undefined)
            return [x.question_id, x.chosen_table];
          if (x.chosen_text !== null && x.chosen_text !== undefined)
            return [x.question_id, x.chosen_text];
          return [x.question_id, x.chosen_index];
        }),
      ),
    );
    setAtt(data);
  };

  const finish = useCallback(async () => {
    if (finishing.current || !att) return;
    finishing.current = true;
    const { data } = await supabase.rpc("finish_attempt", {
      p_attempt: att.attempt_id,
    });
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    setResult(data ?? 0);
  }, [att]);

  // Timer mengikuti jam server
  useEffect(() => {
    if (!att || !quiz || result !== null) return;
    const end =
      new Date(att.started_at).getTime() + quiz.duration_minutes * 60000;
    const tick = () => {
      const remain = end - (Date.now() + offset.current);
      setLeft(remain);
      if (remain <= 0) finish();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [att, quiz, result, finish]);

  useTabGuard(
    att && result === null ? att.attempt_id : null,
    quiz?.max_tab_switch,
    finish,
    (n, type) =>
      setWarn(
        type === "fullscreen_exit"
          ? "Kamu keluar dari layar penuh. Kembali ke layar penuh ya."
          : `Kamu meninggalkan halaman kuis (${n}x).${quiz?.max_tab_switch ? ` Batasnya ${quiz.max_tab_switch}x, setelah itu kuis otomatis dikumpulkan.` : ""}`,
      ),
  );

  // ---------- simpan jawaban ----------
  const pick = async (qid, idx) => {
    setAns((a) => ({ ...a, [qid]: idx }));
    const { error } = await supabase.rpc("save_answer", {
      p_attempt: att.attempt_id,
      p_question: qid,
      p_choice: idx,
    });
    if (error) alert(error.message);
  };

  const typeText = (qid, text) => setAns((a) => ({ ...a, [qid]: text }));
  const saveText = async (qid) => {
    const { error } = await supabase.rpc("save_answer", {
      p_attempt: att.attempt_id,
      p_question: qid,
      p_text: ans[qid] ?? "",
    });
    if (error) alert(error.message);
  };

  // Baris tabel kebenaran yang sudah "diberi tahu" (pre-filled) ke murid, sisanya null (harus diisi)
  const baseTableFor = (q, rows) => {
    const given = q.options?.given;
    if (Array.isArray(given) && given.length === rows.length)
      return given.map((v) => (v === null || v === undefined ? null : v));
    return Array(rows.length).fill(null);
  };

  const pickTable = async (q, rowIdx, val) => {
    const vars = q.options?.variables || ["A", "B"];
    const rows = truthRows(vars.length);
    const current = Array.isArray(ans[q.id])
      ? [...ans[q.id]]
      : baseTableFor(q, rows);
    current[rowIdx] = val;
    setAns((a) => ({ ...a, [q.id]: current }));
    if (current.every((v) => v === 0 || v === 1)) {
      const { error } = await supabase.rpc("save_answer", {
        p_attempt: att.attempt_id,
        p_question: q.id,
        p_table: current,
      });
      if (error) alert(error.message);
    }
  };

  // Jawaban cari_bug. Nilai terbaru dikirim langsung, jadi pilihan yang baru diklik tidak hilang.
  const bugOf = (qid) => ({
    langkah: "",
    jenis: "",
    teks: "",
    ...(ans[qid] || {}),
  });
  const setBug = (qid, patch) => {
    const next = { ...bugOf(qid), ...patch };
    setAns((a) => ({ ...a, [qid]: next }));
    return next;
  };
  const saveBug = async (qid, b = bugOf(qid)) => {
    const { error } = await supabase.rpc("save_answer", {
      p_attempt: att.attempt_id,
      p_question: qid,
      p_text: b.teks || "",
      p_langkah: b.langkah === "" || b.langkah == null ? null : +b.langkah,
      p_jenis: b.jenis || null,
    });
    if (error) alert(error.message);
  };

  const saveCurrent = async (q) => {
    if (!q) return;
    if (q.question_type === "isian") await saveText(q.id);
    if (q.question_type === "cari_bug") await saveBug(q.id);
  };
  const goTo = async (n) => {
    await saveCurrent(qs[i]);
    setI(n);
    window.scrollTo({ top: 0 });
  };

  // ---------- tampilan ----------
  if (!quiz) return <p className="center">Memuat…</p>;

  if (result !== null) {
    const score = Math.max(0, Math.min(100, +result || 0));
    const C = 2 * Math.PI * 80;
    const msg =
      score >= 85
        ? "Luar biasa, insting detektifmu tajam!"
        : score >= 70
          ? "Kerja bagus! Tinggal sedikit lagi menuju sempurna."
          : score >= 50
            ? "Lumayan! Coba ulangi materi yang masih bikin bingung."
            : "Tetap semangat. Detektif hebat juga sering ketemu kasus sulit.";
    return (
      <div className="result">
        <Brand />
        <div
          className="card"
          style={{ marginTop: "1.5rem", padding: "2rem 1.5rem" }}
        >
          <h1>Kuis selesai!</h1>
          <p className="muted">{quiz.title}</p>
          <div className="ring" role="img" aria-label={`Nilai ${score}`}>
            <svg width="190" height="190" viewBox="0 0 190 190">
              <circle
                cx="95"
                cy="95"
                r="80"
                fill="none"
                stroke="#e6eafb"
                strokeWidth="16"
              />
              <circle
                cx="95"
                cy="95"
                r="80"
                fill="none"
                stroke={
                  score >= 70 ? "#138a70" : score >= 50 ? "#e6b800" : "#d9363e"
                }
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - score / 100)}
              />
            </svg>
            <div className="val">
              <div>
                <b>{Math.round(score)}</b>
                <span className="muted">dari 100</span>
              </div>
            </div>
          </div>
          <p style={{ fontWeight: 700 }}>{msg}</p>
          <p className="muted">
            Jawaban isian dan cari bug bisa diperiksa ulang oleh pengajar, jadi
            nilai akhirmu mungkin masih berubah.
          </p>
          <Link to="/">
            <button className="big">Kembali ke beranda</button>
          </Link>
        </div>
      </div>
    );
  }

  if (!att)
    return (
      <div className="wrap" style={{ maxWidth: 640 }}>
        <header className="topbar">
          <Brand />
          <Link to="/">
            <button className="ghost">Kembali</button>
          </Link>
        </header>
        <div className="card">
          <h1>{quiz.title}</h1>
          <p className="muted" style={{ marginBottom: "1rem" }}>
            Baca aturannya dulu sebelum mulai.
          </p>
          <ul className="rules">
            <li>
              <span className="dot">1</span>
              <span>
                Waktunya <strong>{quiz.duration_minutes} menit</strong> dan kuis
                hanya bisa dikerjakan sekali.
              </span>
            </li>
            <li>
              <span className="dot">2</span>
              <span>Kuis dibuka dalam layar penuh.</span>
            </li>
            <li>
              <span className="dot">3</span>
              <span>
                Jangan pindah tab atau aplikasi. Setiap kali pindah akan
                tercatat dan terlihat oleh pengajar.
                {quiz.max_tab_switch ? (
                  <>
                    {" "}
                    Setelah <strong>{quiz.max_tab_switch} kali</strong>, kuis
                    otomatis dikumpulkan.
                  </>
                ) : null}
              </span>
            </li>
            <li>
              <span className="dot">4</span>
              <span>
                Jawaban tersimpan otomatis. Kamu boleh loncat ke soal mana saja
                lewat nomor soal.
              </span>
            </li>
          </ul>
          <button
            className="big"
            style={{ width: "100%" }}
            onClick={start}
            disabled={starting}
          >
            {starting ? "Menyiapkan…" : "Mulai kuis"}
          </button>
        </div>
      </div>
    );

  const q = qs[i];
  const doneCount = qs.filter((x) => isDone(x, ans[x.id])).length;
  const low = left !== null && left < 5 * 60000;
  const { level, text } = splitLevel(q?.body || "");

  return (
    <>
      <div className="quiz-top">
        <div className="quiz-top-in">
          <div className="quiz-title">{quiz.title}</div>
          <span className="muted" style={{ whiteSpace: "nowrap" }}>
            {doneCount}/{qs.length} dijawab
          </span>
          <span className={`timer ${low ? "low" : ""}`} aria-label="Sisa waktu">
            {left !== null && fmt(left)}
          </span>
        </div>
        <div
          className="progress"
          style={{ borderRadius: 0 }}
          aria-hidden="true"
        >
          <span
            style={{
              width: `${qs.length ? (doneCount / qs.length) * 100 : 0}%`,
            }}
          />
        </div>
      </div>

      <div className="quiz-layout">
        <main>
          {warn && (
            <div className="banner" role="alert">
              <span aria-hidden="true">⚠</span>
              <span>{warn}</span>
            </div>
          )}
          {!document.fullscreenElement && (
            <button
              className="ghost"
              style={{ marginBottom: "1rem" }}
              onClick={() =>
                document.documentElement.requestFullscreen().catch(() => {})
              }
            >
              Masuk layar penuh
            </button>
          )}

          {q && (
            <div className="card">
              <div className="qhead">
                <span className="qnum">
                  Soal {i + 1} dari {qs.length}
                </span>
                <LevelBadge level={level} />
                <span className="badge">
                  {TYPE_LABEL[q.question_type] || "Soal"}
                </span>
              </div>

              {q.question_type !== "cari_bug" && (
                <div className="qbody">{text}</div>
              )}

              {q.question_type === "pilihan_ganda" &&
                q.options.map((o, idx) => (
                  <button
                    key={idx}
                    className={`option ${ans[q.id] === idx ? "on" : ""}`}
                    aria-pressed={ans[q.id] === idx}
                    onClick={() => pick(q.id, idx)}
                  >
                    <span className="letter">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{o}</span>
                  </button>
                ))}

              {q.question_type === "isian" && (
                <div>
                  <label htmlFor={`isian-${q.id}`}>Ketik jawabanmu</label>
                  <input
                    id={`isian-${q.id}`}
                    value={ans[q.id] ?? ""}
                    onChange={(e) => typeText(q.id, e.target.value)}
                    onBlur={() => saveText(q.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                    }}
                    placeholder="Jawaban kamu…"
                    autoComplete="off"
                    style={{ fontSize: "1.05rem" }}
                  />
                  <p className="muted" style={{ marginTop: ".4rem" }}>
                    Tersimpan otomatis saat kamu tekan Enter atau pindah soal.
                  </p>
                </div>
              )}

              {q.question_type === "tabel_kebenaran" &&
                (() => {
                  const vars = q.options?.variables || ["A", "B"];
                  const rows = truthRows(vars.length);
                  const given = q.options?.given;
                  const myAns = Array.isArray(ans[q.id])
                    ? ans[q.id]
                    : baseTableFor(q, rows);
                  const adaGiven =
                    Array.isArray(given) &&
                    given.some((v) => v !== null && v !== undefined);
                  return (
                    <div>
                      <div className="scroll">
                        <table className="tt">
                          <thead>
                            <tr>
                              {vars.map((v) => (
                                <th key={v}>{v}</th>
                              ))}
                              <th>Hasil</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((row, ri) => {
                              const locked =
                                Array.isArray(given) &&
                                given[ri] !== null &&
                                given[ri] !== undefined;
                              return (
                                <tr key={ri}>
                                  {row.map((bit, ci) => (
                                    <td key={ci} className="bit">
                                      {bit}
                                    </td>
                                  ))}
                                  <td>
                                    {locked ? (
                                      <span className="given">
                                        {given[ri]}{" "}
                                        <span className="muted">(contoh)</span>
                                      </span>
                                    ) : (
                                      <span
                                        className="bitpick"
                                        role="group"
                                        aria-label={`Hasil baris ${ri + 1}`}
                                      >
                                        {[0, 1].map((v) => (
                                          <button
                                            key={v}
                                            className={
                                              myAns[ri] === v ? "on" : ""
                                            }
                                            aria-pressed={myAns[ri] === v}
                                            onClick={() => pickTable(q, ri, v)}
                                          >
                                            {v}
                                          </button>
                                        ))}
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      <p className="muted" style={{ marginTop: ".6rem" }}>
                        1 artinya TRUE (benar/ya), 0 artinya FALSE
                        (salah/tidak).{" "}
                        {adaGiven ? "Baris bertanda contoh sudah diisi. " : ""}
                        Jawaban tersimpan setelah semua baris terisi.
                      </p>
                    </div>
                  );
                })()}

              {q.question_type === "cari_bug" &&
                (() => {
                  const b = bugOf(q.id);
                  const lines = parseSteps(text);
                  const stepNums = lines
                    .filter((l) => l.n !== null)
                    .map((l) => l.n);
                  const jenisOptions =
                    Array.isArray(q.options?.jenis_options) &&
                    q.options.jenis_options.length
                      ? q.options.jenis_options
                      : JENIS_BUG;
                  const firstStep = lines.findIndex((l) => l.n !== null);
                  const introRaw =
                    firstStep > 0
                      ? lines
                          .slice(0, firstStep)
                          .map((l) => l.text)
                          .join("\n")
                          .trim()
                      : "";
                  // Soal gaya pseudocode diawali "START": itu bagian kode, bukan kalimat pengantar.
                  const intro = /^start$/i.test(introRaw) ? "" : introRaw;
                  const listed = intro ? lines.slice(firstStep) : lines;
                  return (
                    <div className="stack">
                      {intro && (
                        <div className="qbody" style={{ marginBottom: 0 }}>
                          {intro}
                        </div>
                      )}
                      <div>
                        <label>
                          {stepNums.length > 0
                            ? "1. Klik langkah yang SALAH (yang ada bug-nya)"
                            : "1. Ketik nomor langkah yang ada bug-nya"}
                        </label>
                        {stepNums.length > 0 ? (
                          <div
                            className="steps"
                            role="radiogroup"
                            aria-label="Pilih langkah yang salah"
                          >
                            {listed.map((l, k) =>
                              l.n === null ? (
                                l.text.trim() ? (
                                  <div key={k} className="step plain">
                                    <span className="n" /> {l.text}
                                  </div>
                                ) : null
                              ) : (
                                <button
                                  key={k}
                                  role="radio"
                                  aria-checked={+b.langkah === l.n}
                                  className={`step ${+b.langkah === l.n ? "on" : ""}`}
                                  onClick={() =>
                                    saveBug(
                                      q.id,
                                      setBug(q.id, { langkah: l.n }),
                                    )
                                  }
                                >
                                  <span className="n">{l.n}.</span>
                                  <span>{l.text}</span>
                                </button>
                              ),
                            )}
                          </div>
                        ) : (
                          <>
                            <div className="qbody">{text}</div>
                            <input
                              type="number"
                              min="1"
                              style={{ maxWidth: 120 }}
                              aria-label="Nomor langkah"
                              value={b.langkah}
                              onChange={(e) =>
                                setBug(q.id, { langkah: e.target.value })
                              }
                              onBlur={() => saveBug(q.id)}
                            />
                          </>
                        )}
                      </div>
                      <div>
                        <label>2. Bug jenis apa?</label>
                        <div className="seg" role="radiogroup">
                          {jenisOptions.map((j) => (
                            <button
                              key={j.value}
                              role="radio"
                              aria-checked={b.jenis === j.value}
                              className={b.jenis === j.value ? "on" : ""}
                              onClick={() =>
                                saveBug(q.id, setBug(q.id, { jenis: j.value }))
                              }
                            >
                              {j.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label htmlFor={`perbaikan-${q.id}`}>
                          3. Bagaimana cara memperbaikinya?
                        </label>
                        <textarea
                          id={`perbaikan-${q.id}`}
                          rows="3"
                          placeholder="Tulis dengan kalimatmu sendiri…"
                          value={b.teks}
                          onChange={(e) =>
                            setBug(q.id, { teks: e.target.value })
                          }
                          onBlur={() => saveBug(q.id)}
                        />
                      </div>
                    </div>
                  );
                })()}
            </div>
          )}

          <div className="qfoot">
            <button
              className="ghost"
              disabled={i === 0}
              onClick={() => goTo(i - 1)}
            >
              Sebelumnya
            </button>
            {i < qs.length - 1 ? (
              <button onClick={() => goTo(i + 1)}>Berikutnya</button>
            ) : (
              <button
                className="danger"
                onClick={async () => {
                  await saveCurrent(q);
                  const kosong =
                    qs.length - qs.filter((x) => isDone(x, ans[x.id])).length;
                  if (
                    confirm(
                      kosong
                        ? `Masih ada ${kosong} soal yang belum dijawab. Tetap kumpulkan?`
                        : "Kumpulkan jawaban sekarang?",
                    )
                  )
                    finish();
                }}
              >
                Kumpulkan
              </button>
            )}
          </div>
        </main>

        <aside className="side card">
          <h3>Nomor soal</h3>
          <nav className="qnav" aria-label="Nomor soal">
            {qs.map((x, n) => (
              <button
                key={x.id}
                className={n === i ? "cur" : isDone(x, ans[x.id]) ? "done" : ""}
                aria-current={n === i ? "step" : undefined}
                onClick={() => goTo(n)}
              >
                {n + 1}
              </button>
            ))}
          </nav>
          <div className="side-extra">
            <div className="legend">
              <span>
                <i className="done" />
                Sudah dijawab
              </span>
              <span>
                <i />
                Belum
              </span>
              <span>
                <i className="cur" />
                Sekarang
              </span>
            </div>
            <button
              className="danger"
              style={{ width: "100%", marginTop: "1rem" }}
              onClick={async () => {
                await saveCurrent(q);
                const kosong =
                  qs.length - qs.filter((x) => isDone(x, ans[x.id])).length;
                if (
                  confirm(
                    kosong
                      ? `Masih ada ${kosong} soal yang belum dijawab. Tetap kumpulkan?`
                      : "Kumpulkan jawaban sekarang?",
                  )
                )
                  finish();
              }}
            >
              Kumpulkan
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
