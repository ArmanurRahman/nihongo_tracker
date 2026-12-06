"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/site-nav";
import { dailyTaskIds, dailySessions } from "@/lib/daily-tasks";
import {
  DEFAULT_STUDY_SETTINGS,
  type StudyKind,
  type StudySettings,
} from "@/lib/study-data";

type StudyRecord = {
  id: string;
  kind: StudyKind;
  term?: string;
  reading?: string;
  meaning?: string;
  notes?: string;
  status?: string;
  title?: string;
  date?: string;
  sections?: Record<string, { score: number; max: number }>;
  category?: string;
  createdAt?: string;
  [key: string]: unknown;
};

type ProgressDay = { date: string; checked: Record<string, boolean> };
type Tab = "overview" | "vocabulary" | "exams" | "journal" | "settings";

const dailyTaskTitles = dailySessions.reduce<Record<string, string>>((titles, session) => {
  for (const task of session.tasks) titles[task.id] = task.title;
  return titles;
}, {});

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function shiftDate(date: Date, amount: number) {
  const shifted = new Date(date);
  shifted.setDate(shifted.getDate() + amount);
  return shifted;
}

async function readJson(response: Response) {
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Something went wrong.");
  return result;
}

export default function StudyHubPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [email, setEmail] = useState("");
  const [records, setRecords] = useState<Record<string, StudyRecord[]>>({});
  const [history, setHistory] = useState<ProgressDay[]>([]);
  const [settings, setSettings] = useState<StudySettings>(DEFAULT_STUDY_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [vocabType, setVocabType] = useState<"vocabulary" | "kanji">("vocabulary");
  const [term, setTerm] = useState("");
  const [reading, setReading] = useState("");
  const [meaning, setMeaning] = useState("");
  const [vocabNotes, setVocabNotes] = useState("");
  const [examTitle, setExamTitle] = useState("");
  const [examDate, setExamDate] = useState(localDateKey(new Date()));
  const [examScores, setExamScores] = useState({ language: "", reading: "", listening: "" });
  const [mistakeTitle, setMistakeTitle] = useState("");
  const [mistakeNotes, setMistakeNotes] = useState("");
  const [mistakeCategory, setMistakeCategory] = useState("grammar");
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");

  const loadData = useCallback(async () => {
    const sessionResponse = await fetch("/api/auth/session");
    const session = await readJson(sessionResponse);
    if (!session.account) {
      window.location.assign("/login?next=/study");
      return;
    }
    setEmail(session.account.email);
    const today = new Date();
    const start = localDateKey(shiftDate(today, -365));
    const end = localDateKey(today);
    const kinds: StudyKind[] = ["vocabulary", "kanji", "exam", "mistake", "settings"];
    const [vocabulary, kanji, exams, mistakes, preferences, progressResult] = await Promise.all([
      ...kinds.map((kind) => fetch(`/api/study-records?kind=${kind}`).then(readJson)),
      fetch(`/api/daily-tasks?start=${start}&end=${end}`).then(readJson),
    ]) as [
      { items?: StudyRecord[] },
      { items?: StudyRecord[] },
      { items?: StudyRecord[] },
      { items?: StudyRecord[] },
      { settings?: StudySettings },
      { days: ProgressDay[] },
    ];
    setSettings({ ...DEFAULT_STUDY_SETTINGS, ...preferences.settings, taskMinutes: { ...DEFAULT_STUDY_SETTINGS.taskMinutes, ...preferences.settings?.taskMinutes } });
    setRecords({
      vocabulary: vocabulary.items || [],
      kanji: kanji.items || [],
      exam: exams.items || [],
      mistake: mistakes.items || [],
    });
    setHistory(progressResult.days || []);
    setError("");
  }, []);

  useEffect(() => {
    void loadData().catch((loadError: unknown) => {
      console.error("Unable to load study dashboard.", loadError);
      setError(loadError instanceof Error ? loadError.message : "Unable to load your study data.");
    });
  }, [loadData]);

  useEffect(() => {
    if ("Notification" in window) setPermission(Notification.permission);
  }, []);

  useEffect(() => {
    if (!settings.reminderEnabled || permission !== "granted") return;
    const checkReminder = () => {
      const now = new Date();
      const weekday = now.getDay();
      const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const key = `jlpt-reminder-sent-${localDateKey(now)}`;
      if (settings.reminderDays.includes(weekday) && currentTime === settings.reminderTime && localStorage.getItem(key) !== "yes") {
        new Notification("Time for your Japanese study", {
          body: "Your JLPT N2 study plan is ready. A little practice goes a long way!",
        });
        localStorage.setItem(key, "yes");
      }
    };
    checkReminder();
    const timer = window.setInterval(checkReminder, 20_000);
    return () => window.clearInterval(timer);
  }, [permission, settings.reminderDays, settings.reminderEnabled, settings.reminderTime]);

  const historyByDate = useMemo(() => new Map(history.map((day) => [day.date, day.checked])), [history]);
  const studyStats = useMemo(() => {
    const taskMinutes = settings.taskMinutes as Record<string, number>;
    const completedOn = (key: string) => {
      const state = historyByDate.get(key);
      return state ? dailyTaskIds.filter((id) => state[id]).length : 0;
    };
    const today = new Date();
    const week = Array.from({ length: 7 }, (_, index) => {
      const day = shiftDate(today, index - 6);
      const key = localDateKey(day);
      const completed = completedOn(key);
      const minutes = dailyTaskIds.reduce((sum, id) => sum + (historyByDate.get(key)?.[id] ? taskMinutes[id] || 0 : 0), 0);
      return { key, label: new Intl.DateTimeFormat("en", { weekday: "short" }).format(day), completed, minutes };
    });
    let streak = 0;
    let cursor = today;
    if (completedOn(localDateKey(cursor)) === 0) cursor = shiftDate(cursor, -1);
    while (completedOn(localDateKey(cursor)) > 0 && streak < 366) {
      streak += 1;
      cursor = shiftDate(cursor, -1);
    }
    const thisWeekMinutes = week.reduce((sum, day) => sum + day.minutes, 0);
    const studyDays = week.filter((day) => day.completed > 0).length;
    return { week, streak, thisWeekMinutes, studyDays };
  }, [historyByDate, settings.taskMinutes]);

  async function saveRecord(kind: StudyKind, data: object) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await readJson(await fetch("/api/study-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, data }),
      }));
      await loadData();
      setNotice("Saved to your account.");
      return true;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function deleteRecord(kind: StudyKind, id: string) {
    if (!window.confirm("Delete this item? This cannot be undone.")) return;
    try {
      await readJson(await fetch(`/api/study-records?id=${encodeURIComponent(id)}&kind=${kind}`, { method: "DELETE" }));
      await loadData();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete.");
    }
  }

  async function updateRecord(record: StudyRecord, update: Record<string, unknown>) {
    try {
      await readJson(await fetch("/api/study-records", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: record.id, kind: record.kind, data: { ...record, ...update } }),
      }));
      await loadData();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update.");
    }
  }

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveRecord("settings", settings);
  }

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    setPermission(await Notification.requestPermission());
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Weekly review" },
    { id: "vocabulary", label: "Vocabulary & kanji" },
    { id: "exams", label: "Mock exams" },
    { id: "journal", label: "Mistake journal" },
    { id: "settings", label: "Plan & reminders" },
  ];

  return (
    <main>
      <SiteNav links={[
        { href: "/", label: "Roadmap" },
        { href: "/daily", label: "Daily tasks" },
        { href: "/calendar", label: "Calendar" },
      ]} />
      <section className="daily-hero">
        <div className="daily-hero-inner">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR PERSONAL STUDY SPACE</div>
          <h1>Keep your momentum<span>.</span></h1>
          <p className="daily-hero-copy">{email ? `Signed in as ${email}. Your progress, practice, and notes in one place.` : "Your progress, practice, and notes in one place."}</p>
        </div>
      </section>
      <section className="study-shell">
        <div className="study-tabs" role="tablist" aria-label="Study tools">
          {tabs.map((item) => <button key={item.id} className={tab === item.id ? "study-tab active" : "study-tab"} type="button" role="tab" aria-selected={tab === item.id} onClick={() => { setTab(item.id); setError(""); setNotice(""); }}>{item.label}</button>)}
        </div>
        {error && <div className="daily-error" role="alert">{error}</div>}
        {notice && <p className="study-notice" role="status">{notice}</p>}

        {tab === "overview" && (
          <section className="study-pane">
            <div className="study-section-heading"><div><span className="calendar-overline">ONE WEEK AT A TIME</span><h2>Your weekly review</h2><p>Consistency matters more than a perfect week.</p></div><Link className="calendar-open-link" href="/calendar">Open calendar →</Link></div>
            <div className="analytics-cards">
              <article className="analytics-card"><span>CURRENT STREAK</span><strong>{studyStats.streak}<small> days</small></strong><p>Keep showing up for your Japanese.</p></article>
              <article className="analytics-card"><span>STUDY DAYS</span><strong>{studyStats.studyDays}<small> / 7</small></strong><p>Your target is six days each week.</p></article>
              <article className="analytics-card"><span>STUDY TIME</span><strong>{Math.floor(studyStats.thisWeekMinutes / 60)}<small>h </small>{studyStats.thisWeekMinutes % 60}<small>m</small></strong><p>Estimated from completed tasks.</p></article>
            </div>
            <div className="weekly-chart">
              <div className="chart-heading"><div><h3>Last seven days</h3><span>Completed tasks each day</span></div><strong>{studyStats.week.reduce((sum, day) => sum + day.completed, 0)} tasks</strong></div>
              <div className="chart-bars">{studyStats.week.map((day) => <div className="chart-day" key={day.key}><span className="chart-count">{day.completed || ""}</span><div className="chart-track"><i style={{ height: `${Math.max(4, day.completed / dailyTaskIds.length * 100)}%` }} /></div><span className="chart-label">{day.label}</span></div>)}</div>
            </div>
            <div className="weekly-review-note"><strong>Weekly reflection</strong><span>You studied on {studyStats.studyDays} of 7 days and completed {studyStats.week.reduce((sum, day) => sum + day.completed, 0)} tasks. Review one tricky grammar point and choose a focus for next week.</span></div>
          </section>
        )}

        {tab === "vocabulary" && (
          <section className="study-pane">
            <div className="study-section-heading"><div><span className="calendar-overline">BUILD YOUR WORD BANK</span><h2>Vocabulary & kanji</h2><p>{(records.vocabulary?.length || 0) + (records.kanji?.length || 0)} saved items</p></div></div>
            <form className="study-form" onSubmit={async (event) => {
              event.preventDefault();
              const saved = await saveRecord(vocabType, { term: term.trim(), reading: reading.trim(), meaning: meaning.trim(), notes: vocabNotes.trim(), status: "learning" });
              if (saved) { setTerm(""); setReading(""); setMeaning(""); setVocabNotes(""); }
            }}>
              <div className="form-grid">
                <label>Type<select value={vocabType} onChange={(event) => setVocabType(event.target.value as "vocabulary" | "kanji")}><option value="vocabulary">Vocabulary</option><option value="kanji">Kanji</option></select></label>
                <label>{vocabType === "kanji" ? "Kanji" : "Word"}<input required maxLength={100} value={term} onChange={(event) => setTerm(event.target.value)} placeholder={vocabType === "kanji" ? "例: 勉強" : "例: 経験"} /></label>
                <label>Reading<input maxLength={200} value={reading} onChange={(event) => setReading(event.target.value)} placeholder="けいけん" /></label>
                <label>Meaning<input required maxLength={500} value={meaning} onChange={(event) => setMeaning(event.target.value)} placeholder="Meaning or translation" /></label>
              </div>
              <label>Notes<textarea maxLength={2000} value={vocabNotes} onChange={(event) => setVocabNotes(event.target.value)} placeholder="Example sentence, mnemonic, or context…" /></label>
              <button className="primary-button" disabled={busy}>Add to study list <span>＋</span></button>
            </form>
            <div className="record-list">
              {(["vocabulary", "kanji"] as const).map((kind) => (records[kind] || []).map((record) => (
                <article className="record-card" key={record.id}>
                  <div className="record-main"><strong>{record.term}</strong>{record.reading && <span className="record-reading">{record.reading}</span>}<p>{record.meaning}</p>{record.notes && <small>{record.notes}</small>}</div>
                  <select aria-label={`Review status for ${record.term}`} value={record.status || "learning"} onChange={(event) => void updateRecord(record, { status: event.target.value })}><option value="learning">Learning</option><option value="review">Needs review</option><option value="mastered">Mastered</option></select>
                  <button className="icon-delete" type="button" aria-label={`Delete ${record.term}`} onClick={() => void deleteRecord(kind, record.id)}>×</button>
                </article>
              )))}
              {!records.vocabulary?.length && !records.kanji?.length && <p className="empty-state">Your study list is ready for its first word.</p>}
            </div>
          </section>
        )}

        {tab === "exams" && (
          <section className="study-pane">
            <div className="study-section-heading"><div><span className="calendar-overline">PRACTICE UNDER PRESSURE</span><h2>Mock exam scores</h2><p>Track section scores and spot your next focus.</p></div></div>
            <form className="study-form" onSubmit={async (event) => {
              event.preventDefault();
              const sections = Object.fromEntries(Object.entries(examScores).map(([key, score]) => [key, { score: Number(score), max: 60 }]));
              const saved = await saveRecord("exam", { title: examTitle.trim(), date: examDate, sections });
              if (saved) { setExamTitle(""); setExamScores({ language: "", reading: "", listening: "" }); }
            }}>
              <div className="form-grid">
                <label>Mock exam name<input required maxLength={120} value={examTitle} onChange={(event) => setExamTitle(event.target.value)} placeholder="Practice test 1" /></label>
                <label>Exam date<input type="date" required value={examDate} onChange={(event) => setExamDate(event.target.value)} /></label>
                {(["language", "reading", "listening"] as const).map((section) => <label key={section}>{section[0].toUpperCase() + section.slice(1)} score (out of 60)<input required type="number" min="0" max="60" step="1" value={examScores[section]} onChange={(event) => setExamScores({ ...examScores, [section]: event.target.value })} /></label>)}
              </div>
              <button className="primary-button" disabled={busy}>Save mock exam <span>＋</span></button>
            </form>
            <div className="record-list">
              {(records.exam || []).map((record) => <article className="exam-card" key={record.id}><div className="exam-card-title"><div><strong>{record.title}</strong><span>{record.date}</span></div><button className="icon-delete" type="button" aria-label={`Delete ${record.title}`} onClick={() => void deleteRecord("exam", record.id)}>×</button></div><div className="exam-scores">{(["language", "reading", "listening"] as const).map((section) => <span key={section}><small>{section}</small><strong>{record.sections?.[section]?.score ?? 0}<i> / {record.sections?.[section]?.max ?? 60}</i></strong></span>)}</div></article>)}
              {!records.exam?.length && <p className="empty-state">Log a mock exam to start seeing how your scores change.</p>}
            </div>
          </section>
        )}

        {tab === "journal" && (
          <section className="study-pane">
            <div className="study-section-heading"><div><span className="calendar-overline">LEARN FROM EVERY MISS</span><h2>Mistake journal</h2><p>Capture confusing points so you can revisit them later.</p></div></div>
            <form className="study-form" onSubmit={async (event) => {
              event.preventDefault();
              const saved = await saveRecord("mistake", { title: mistakeTitle.trim(), notes: mistakeNotes.trim(), category: mistakeCategory, status: "open" });
              if (saved) { setMistakeTitle(""); setMistakeNotes(""); }
            }}>
              <div className="form-grid"><label>Topic or question<input required maxLength={160} value={mistakeTitle} onChange={(event) => setMistakeTitle(event.target.value)} placeholder="What caught you out?" /></label><label>Category<select value={mistakeCategory} onChange={(event) => setMistakeCategory(event.target.value)}><option value="grammar">Grammar</option><option value="vocabulary">Vocabulary</option><option value="kanji">Kanji</option><option value="reading">Reading</option><option value="listening">Listening</option><option value="other">Other</option></select></label></div>
              <label>What did you learn?<textarea required maxLength={4000} value={mistakeNotes} onChange={(event) => setMistakeNotes(event.target.value)} placeholder="Write the correction, explanation, or a reminder to yourself…" /></label>
              <button className="primary-button" disabled={busy}>Save to journal <span>＋</span></button>
            </form>
            <div className="record-list">
              {(records.mistake || []).map((record) => <article className={`mistake-card ${record.status === "resolved" ? "resolved" : ""}`} key={record.id}><div className="mistake-card-top"><span className="mistake-category">{record.category}</span><div><button className="status-button" type="button" onClick={() => void updateRecord(record, { status: record.status === "resolved" ? "open" : "resolved" })}>{record.status === "resolved" ? "Reopen" : "Mark reviewed"}</button><button className="icon-delete" type="button" aria-label={`Delete ${record.title}`} onClick={() => void deleteRecord("mistake", record.id)}>×</button></div></div><strong>{record.title}</strong><p>{record.notes}</p></article>)}
              {!records.mistake?.length && <p className="empty-state">No mistakes logged yet. That is a good thing—and a useful tool when one appears.</p>}
            </div>
          </section>
        )}

        {tab === "settings" && (
          <section className="study-pane">
            <div className="study-section-heading"><div><span className="calendar-overline">MAKE THE PLAN YOURS</span><h2>Plan & reminders</h2><p>Adjust your daily targets and study routine.</p></div></div>
            <form className="study-form settings-form" onSubmit={saveSettings}>
              <h3>Daily study goals</h3>
              <div className="form-grid">
                <label>Total study target (minutes)<input type="number" min="30" max="600" value={settings.dailyGoalMinutes} onChange={(event) => setSettings({ ...settings, dailyGoalMinutes: Number(event.target.value) })} /></label>
                <label>New vocabulary words<input type="number" min="1" max="100" value={settings.vocabularyGoal} onChange={(event) => setSettings({ ...settings, vocabularyGoal: Number(event.target.value) })} /></label>
                <label>New kanji<input type="number" min="1" max="100" value={settings.kanjiGoal} onChange={(event) => setSettings({ ...settings, kanjiGoal: Number(event.target.value) })} /></label>
                <label>Grammar patterns<input type="number" min="1" max="20" value={settings.grammarGoal} onChange={(event) => setSettings({ ...settings, grammarGoal: Number(event.target.value) })} /></label>
              </div>
              <h3>Customize task time</h3>
              <div className="form-grid">
                {dailyTaskIds.map((id) => {
                  return <label key={id}>{dailyTaskTitles[id]} (minutes)<input type="number" min="5" max="120" value={settings.taskMinutes[id]} onChange={(event) => setSettings({ ...settings, taskMinutes: { ...settings.taskMinutes, [id]: Number(event.target.value) } })} /></label>;
                })}
              </div>
              <h3>Study reminders</h3>
              <label className="checkbox-setting"><input type="checkbox" checked={settings.reminderEnabled} onChange={(event) => setSettings({ ...settings, reminderEnabled: event.target.checked })} /> Remind me to study on selected days</label>
              <div className="form-grid">
                <label>Reminder time (your local time)<input type="time" value={settings.reminderTime} onChange={(event) => setSettings({ ...settings, reminderTime: event.target.value })} /></label>
                <label>Reminder days<div className="day-choices">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, index) => <label key={day}><input type="checkbox" checked={settings.reminderDays.includes(index)} onChange={(event) => setSettings({ ...settings, reminderDays: event.target.checked ? [...settings.reminderDays, index].sort() : settings.reminderDays.filter((item) => item !== index) })} />{day}</label>)}</div></label>
              </div>
              <div className="reminder-permission">
                {permission === "granted" ? <span>Browser notifications are enabled for this device.</span> : permission === "unsupported" ? <span>This browser does not support notifications.</span> : <span>Allow notifications to receive reminders while this app is open.</span>}
                {permission !== "granted" && permission !== "unsupported" && <button type="button" onClick={() => void enableNotifications()}>Enable notifications</button>}
              </div>
              <p className="reminder-disclaimer">Reminders run only while this app is open in a browser tab.</p>
              <button className="primary-button" disabled={busy}>Save my plan <span>✓</span></button>
            </form>
          </section>
        )}
      </section>
      <footer className="footer"><Link className="brand" href="/"><span className="brand-mark">あ</span><span>nihongo<span className="brand-dot">.</span></span></Link><span>YOUR N2 JOURNEY, ONE DAY AT A TIME.</span><Link href="/calendar" className="back-top">OPEN CALENDAR ↗</Link></footer>
    </main>
  );
}
