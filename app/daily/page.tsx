"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/site-nav";
import {
  createDailyTaskState,
  dailySessions,
  type DailyTask,
  type DailyTaskId,
  type DailyTaskState,
} from "@/lib/daily-tasks";
import { DEFAULT_STUDY_SETTINGS, type StudySettings } from "@/lib/study-data";

function getLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function DailyTasksPage() {
  const [dateKey, setDateKey] = useState("");
  const [checked, setChecked] = useState<DailyTaskState>(() => createDailyTaskState());
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [settings, setSettings] = useState<StudySettings>(DEFAULT_STUDY_SETTINGS);
  const saveQueue = useRef(Promise.resolve());
  const saveVersion = useRef(0);

  useEffect(() => {
    const today = getLocalDateKey(new Date());
    setDateKey(today);
    const controller = new AbortController();

    async function loadTasks() {
      try {
        const [response, settingsResponse] = await Promise.all([
          fetch(`/api/daily-tasks?date=${today}`, { signal: controller.signal }),
          fetch("/api/study-records?kind=settings", { signal: controller.signal }),
        ]);
        const [result, settingsResult] = await Promise.all([response.json(), settingsResponse.json()]);
        if (!response.ok) throw new Error(result.error || "Unable to load today's checklist.");
        if (!settingsResponse.ok) throw new Error(settingsResult.error || "Unable to load your study plan.");
        setChecked(createDailyTaskState(result.checked));
        setSettings({ ...DEFAULT_STUDY_SETTINGS, ...settingsResult.settings, taskMinutes: { ...DEFAULT_STUDY_SETTINGS.taskMinutes, ...settingsResult.settings?.taskMinutes } });
        setReady(true);
        setLoadError("");
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Unable to load today's JLPT tasks.", error);
        setLoadError(error instanceof Error ? error.message : "Unable to load today's checklist.");
      }
    }

    void loadTasks();
    return () => controller.abort();
  }, []);

  const tasks = useMemo(
    () => dailySessions.reduce<DailyTask[]>((all, session) => {
      all.push(...session.tasks);
      return all;
    }, []),
    [],
  );
  const completed = tasks.filter((task) => checked[task.id]).length;
  const progress = Math.round((completed / tasks.length) * 100);
  const dateLabel = dateKey
    ? new Intl.DateTimeFormat("en", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }).format(new Date(`${dateKey}T12:00:00`))
    : "";

  function persistTasks(next: DailyTaskState) {
    if (!dateKey) return;
    const version = ++saveVersion.current;
    setSaveStatus("saving");
    setSaveError("");
    saveQueue.current = saveQueue.current
      .catch(() => undefined)
      .then(async () => {
        const response = await fetch("/api/daily-tasks", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date: dateKey, checked: next }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to save today's checklist.");
        if (version === saveVersion.current) setSaveStatus("saved");
      })
      .catch((error: unknown) => {
        console.error("Unable to save today's JLPT tasks.", error);
        if (version === saveVersion.current) {
          setSaveStatus("idle");
          setSaveError(error instanceof Error ? error.message : "Unable to save today's checklist.");
        }
      });
  }

  function toggleTask(id: DailyTaskId) {
    const next = { ...checked, [id]: !checked[id] };
    setChecked(next);
    persistTasks(next);
  }

  function resetTasks() {
    const next = createDailyTaskState();
    setChecked(next);
    persistTasks(next);
  }

  function retryLoad() {
    if (!dateKey) return;
    setLoadError("");
    setReady(false);
    fetch(`/api/daily-tasks?date=${dateKey}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load today's checklist.");
        setChecked(createDailyTaskState(result.checked));
        setReady(true);
      })
      .catch((error: unknown) => {
        console.error("Unable to reload today's JLPT tasks.", error);
        setLoadError(error instanceof Error ? error.message : "Unable to load today's checklist.");
      });
  }

  return (
    <main>
      <SiteNav links={[
        { href: "/", label: "Roadmap" },
        { href: "/calendar", label: "Calendar" },
        { href: "/study", label: "Study tools" },
      ]} />

      <section className="daily-hero">
        <div className="daily-hero-inner">
          <Link className="daily-back-link" href="/">← Back to your roadmap</Link>
          <div className="daily-title-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> YOUR DAILY RHYTHM</div>
              <h1>Today&apos;s study <span>plan.</span></h1>
              <p className="daily-hero-copy">A little Japanese, morning and evening. Check things off as you go.</p>
            </div>
            <div className="today-date"><strong>{dateLabel || "Your study day"}</strong>YOUR DAILY CHECKLIST</div>
          </div>
        </div>
      </section>

      <section className="daily-content">
        <div className="daily-progress-card">
          <div className="daily-progress-top">
            <div>
              <strong>{ready && completed === tasks.length ? "You did it. よくできました！" : "Your progress today"}</strong>
              <span>{loadError ? "Unable to connect to your saved checklist." : ready ? `${completed} of ${tasks.length} study tasks complete` : "Loading today's checklist..."}</span>
            </div>
            <span className="daily-progress-value">{ready ? `${progress}%` : "—"}</span>
          </div>
          <div className="daily-progress-track" role="progressbar" aria-label="Daily study progress" aria-valuenow={ready ? progress : 0} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${ready ? progress : 0}%` }} />
          </div>
        </div>

        {loadError && <div className="daily-error" role="alert"><span>{loadError} <Link href="/login?next=/daily">Sign in</Link></span><button type="button" onClick={retryLoad}>Retry loading</button></div>}
        {!loadError && saveError && <div className="daily-error" role="alert"><span>{saveError}</span><button type="button" onClick={() => persistTasks(checked)}>Retry save</button></div>}
        {!loadError && !saveError && saveStatus !== "idle" && <p className="daily-save-status" role="status">{saveStatus === "saving" ? "Saving progress…" : "Progress saved to MongoDB"}</p>}

        {dailySessions.map((session) => (
          <section className={`daily-session ${session.id}`} key={session.id}>
            <div className="daily-session-header">
              <span className="daily-session-icon">{session.icon}</span>
              <div><h2>{session.title}</h2><p>{session.subtitle}</p></div>
              <span className="daily-session-total">{session.duration}</span>
            </div>
            <div className="daily-task-list">
              {session.tasks.map((task) => (
                <div className={`daily-task ${checked[task.id] ? "is-done" : ""}`} key={task.id}>
                  <button
                    className="daily-check"
                    type="button"
                    aria-label={`${checked[task.id] ? "Mark incomplete" : "Mark complete"}: ${task.title}`}
                    aria-pressed={Boolean(checked[task.id])}
                    onClick={() => toggleTask(task.id)}
                    disabled={!ready}
                  >
                    {checked[task.id] ? "✓" : ""}
                  </button>
                  <div className="daily-task-copy"><strong>{task.id === "kanji" ? `Learn ${settings.kanjiGoal} new kanji` : task.id === "vocabulary" ? `Study ${settings.vocabularyGoal} new words` : task.id === "grammar" ? `Learn ${settings.grammarGoal} N2 grammar patterns` : task.title}</strong><span>{task.detail}</span></div>
                  <span className="daily-task-time">{settings.taskMinutes[task.id]} min</span>
                </div>
              ))}
            </div>
          </section>
        ))}

        <div className="daily-footer-note">
          <span>✦</span>
          <p><strong>Your daily study target is {settings.dailyGoalMinutes} minutes.</strong> If you have an extra 15–20 minutes, use it for listening practice or reviewing today&apos;s mistakes.</p>
        </div>
        {ready && completed > 0 && <button className="daily-reset" type="button" onClick={resetTasks}>Reset today&apos;s checklist</button>}
      </section>

      <footer className="footer">
        <Link className="brand" href="/" aria-label="Back to roadmap"><span className="brand-mark">あ</span><span>nihongo<span className="brand-dot">.</span></span></Link>
        <span>YOUR N2 JOURNEY, ONE DAY AT A TIME.</span>
        <Link href="/" className="back-top">SIX-MONTH ROADMAP ↗</Link>
      </footer>
    </main>
  );
}
