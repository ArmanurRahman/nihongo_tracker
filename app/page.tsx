"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/site-nav";

const months = [
  {
    number: "01",
    title: "Build your foundation",
    focus: "Vocabulary, kanji & core grammar",
    goal: "Establish a consistent study habit.",
    tasks: [
      "Learn 15–20 new vocabulary words each day",
      "Study 10 new kanji each day",
      "Cover 2–3 N2 grammar patterns daily",
      "Review difficult N3 grammar",
      "Start listening for 15 minutes each day",
    ],
  },
  {
    number: "02",
    title: "Expand your toolkit",
    focus: "Grammar & vocabulary expansion",
    goal: "Understand most common N2 grammar patterns.",
    tasks: [
      "Continue learning 15–20 vocabulary words daily",
      "Keep up with your kanji lessons",
      "Study 3 grammar patterns each day",
      "Practice grammar multiple-choice questions",
      "Start reading short N2 passages",
    ],
  },
  {
    number: "03",
    title: "Grow your reading skills",
    focus: "Reading development",
    goal: "Improve reading speed and comprehension.",
    tasks: [
      "Complete your first major pass of kanji and grammar",
      "Read 1–2 N2 passages each day",
      "Practice sentence ordering",
      "Learn vocabulary in context",
      "Listen for 20–25 minutes each day",
    ],
  },
  {
    number: "04",
    title: "Put it into practice",
    focus: "Application & problem solving",
    goal: "Apply what you know under time pressure.",
    tasks: [
      "Review all learned grammar",
      "Practice longer reading passages",
      "Listen to N2 conversations",
      "Complete timed grammar and vocabulary exercises",
      "Start taking weekly mini mock exams",
    ],
  },
  {
    number: "05",
    title: "Make mocks count",
    focus: "Mock examination month",
    goal: "Identify and fix your weak spots.",
    tasks: [
      "Take 1–2 full mock tests each week",
      "Analyze every incorrect answer",
      "Review weak grammar and vocabulary",
      "Practice reading within time limits",
      "Make listening practice part of every day",
    ],
  },
  {
    number: "06",
    title: "Get exam-ready",
    focus: "Final preparation",
    goal: "Be consistently ready for exam day.",
    tasks: [
      "Take full mock exams under exam conditions",
      "Review all your grammar notes",
      "Revise difficult kanji and vocabulary",
      "Practice listening every day",
      "Focus on accuracy and time management",
    ],
  },
];

const morningSessions = [
  { duration: "20 min", subject: "New kanji", icon: "漢", tone: "rose" },
  { duration: "20 min", subject: "Vocabulary", icon: "語", tone: "amber" },
  { duration: "10 min", subject: "Anki review", icon: "↻", tone: "blue" },
  { duration: "10 min", subject: "Kanji MCQ", icon: "✓", tone: "green" },
];

const eveningSessions = [
  { duration: "30 min", subject: "N2 grammar", icon: "文", tone: "rose" },
  { duration: "20 min", subject: "Grammar exercises", icon: "✳", tone: "amber" },
  { duration: "15 min", subject: "Reading", icon: "本", tone: "blue" },
  { duration: "10 min", subject: "Listening", icon: "♫", tone: "green" },
];

const weeklyGoals = [
  { subject: "New vocabulary", target: "100–120 words", progress: 0.72, icon: "語" },
  { subject: "Kanji", target: "50–60", progress: 0.64, icon: "漢" },
  { subject: "Grammar patterns", target: "15–20", progress: 0.5, icon: "文" },
  { subject: "Reading passages", target: "7–10", progress: 0.8, icon: "本" },
  { subject: "Listening practice", target: "2–3 hours", progress: 0.58, icon: "♫" },
  { subject: "Dedicated revision", target: "1 session", progress: 0.35, icon: "↻" },
];

type ChecklistState = Record<string, boolean>;

export default function Home() {
  const [checked, setChecked] = useState<ChecklistState>({});
  const [ready, setReady] = useState(false);
  const [storageKey, setStorageKey] = useState("jlpt-n2-roadmap-progress:anonymous");

  useEffect(() => {
    async function restoreProgress() {
      let key = "jlpt-n2-roadmap-progress:anonymous";
      try {
        const response = await fetch("/api/auth/session");
        if (response.ok) {
          const result = await response.json();
          if (result.account?.userId) key = `jlpt-n2-roadmap-progress:${result.account.userId}`;
        }
        const saved = window.localStorage.getItem(key);
        const legacy = window.localStorage.getItem("jlpt-n2-roadmap-progress");
        if (!saved && legacy) {
          window.localStorage.setItem(key, legacy);
          window.localStorage.removeItem("jlpt-n2-roadmap-progress");
        }
        const progress = saved || legacy;
        if (progress) setChecked(JSON.parse(progress) as ChecklistState);
      } catch (error) {
        console.error("Unable to restore JLPT roadmap progress.", error);
      } finally {
        setStorageKey(key);
        setReady(true);
      }
    }
    void restoreProgress();
  }, []);

  const completed = useMemo(
    () => Object.values(checked).filter(Boolean).length,
    [checked],
  );
  const total = months.reduce((count, month) => count + month.tasks.length, 0);
  const progress = Math.round((completed / total) * 100);

  function toggleTask(id: string) {
    setChecked((current) => {
      const next = { ...current, [id]: !current[id] };
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  }

  return (
    <main>
      <SiteNav links={[
        { href: "/daily", label: "Daily tasks" },
        { href: "/calendar", label: "Calendar" },
        { href: "/study", label: "Study tools" },
      ]} />

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR NEXT BIG GOAL</div>
          <h1>Six months to<br /><span>N2 confidence.</span></h1>
          <p className="hero-description">
            A thoughtful, steady roadmap to take you from where you are to exam day.
            One study session at a time.
          </p>
          <a className="primary-button" href="#roadmap">Explore your roadmap <span>↓</span></a>
        </div>
        <div className="hero-art" aria-label="Japanese study illustration">
          <div className="sun" />
          <div className="kanji kanji-one">学</div>
          <div className="kanji kanji-two">道</div>
          <div className="hero-note">
            <span className="note-icon">✦</span>
            <span><strong>Small steps,</strong><br />big progress.</span>
          </div>
          <div className="art-caption">日本語 · YOUR JOURNEY STARTS HERE</div>
        </div>
      </section>

      <section className="stats-strip" aria-label="Your study targets">
        <div className="stat">
          <span className="stat-icon">◷</span>
          <div><strong>6 <small>months</small></strong><span>YOUR STUDY WINDOW</span></div>
        </div>
        <div className="stat">
          <span className="stat-icon">⌁</span>
          <div><strong>2–2.5 <small>hrs / day</small></strong><span>DAILY STUDY TARGET</span></div>
        </div>
        <div className="stat">
          <span className="stat-icon">▦</span>
          <div><strong>6 <small>days / week</small></strong><span>STEADY & SUSTAINABLE</span></div>
        </div>
        <div className="stat">
          <span className="stat-icon">✳</span>
          <div><strong>600<small>+</small></strong><span>STUDY HOURS AHEAD</span></div>
        </div>
      </section>

      <section className="section study-tools-promo">
        <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR STUDY WORKSPACE</div><h2>One place for your progress<span className="heading-period">.</span></h2><p>Review your week, build a vocabulary list, track mock exams, and save tricky questions.</p></div>
        <Link className="primary-button" href="/study">Open study tools <span>→</span></Link>
      </section>

      <section className="section roadmap-section" id="roadmap">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" /> THE BIG PICTURE</div>
            <h2>Your six-month roadmap<span className="heading-period">.</span></h2>
            <p>Every month has a focus. Every small win gets you closer.</p>
          </div>
          <div className="progress-card">
            <div className="progress-card-top">
              <span>YOUR OVERALL PROGRESS</span>
              <strong>{ready ? progress : 0}%</strong>
            </div>
            <div className="progress-track"><span style={{ width: `${ready ? progress : 0}%` }} /></div>
            <div className="progress-caption">{completed} of {total} milestones complete</div>
          </div>
        </div>
        <div className="roadmap-grid">
          {months.map((month) => {
            const monthDone = month.tasks.filter((_, index) => checked[`${month.number}-${index}`]).length;
            return (
              <article className="month-card" key={month.number}>
                <div className="month-top">
                  <span className="month-number">MONTH {month.number}</span>
                  <span className="month-count">{monthDone}/{month.tasks.length}</span>
                </div>
                <h3>{month.title}</h3>
                <p className="month-focus">{month.focus}</p>
                <div className="month-divider" />
                <ul className="task-list">
                  {month.tasks.map((task, index) => {
                    const id = `${month.number}-${index}`;
                    return (
                      <li key={id} className={checked[id] ? "task-done" : ""}>
                        <button
                          className="task-check"
                          type="button"
                          aria-label={`${checked[id] ? "Mark incomplete" : "Mark complete"}: ${task}`}
                          aria-pressed={Boolean(checked[id])}
                          onClick={() => toggleTask(id)}
                          disabled={!ready}
                        >
                          {checked[id] ? "✓" : ""}
                        </button>
                        <span>{task}</span>
                      </li>
                    );
                  })}
                </ul>
                <div className="goal-note"><span>✦</span><p><strong>MONTHLY GOAL</strong>{month.goal}</p></div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="routine-section">
        <div className="section routine-intro">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR DAILY RHYTHM</div>
          <h2>Make it a ritual<span className="heading-period">.</span></h2>
          <p>Kanji in the morning, grammar in the evening.<br />A routine that works with your day.</p>
          <div className="routine-tip"><span>✦</span><p><strong>Keep it flexible</strong>Miss a session? Pick it back up tomorrow. Consistency beats perfection.</p></div>
        </div>
        <div className="routine-content">
          <div className="session-card">
            <div className="session-heading"><span className="session-symbol morning">☼</span><div><h3>Morning study</h3><span>START THE DAY STRONG</span></div><span className="session-total">60 min</span></div>
            <div className="session-list">{morningSessions.map((session) => <Session key={session.subject} {...session} />)}</div>
          </div>
          <div className="session-card">
            <div className="session-heading"><span className="session-symbol evening">☾</span><div><h3>Evening study</h3><span>WIND DOWN WITH JAPANESE</span></div><span className="session-total">75 min</span></div>
            <div className="session-list">{eveningSessions.map((session) => <Session key={session.subject} {...session} />)}</div>
          </div>
          <div className="extra-practice"><span className="extra-icon">＋</span><p><strong>A little extra goes a long way</strong>Fit in 15–20 minutes of listening or mistake review whenever you can.</p><span className="extra-time">+ 15–20 MIN</span></div>
        </div>
      </section>

      <section className="section weekly-section">
        <div className="section-heading weekly-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" /> THE WEEKLY CHECK-IN</div>
            <h2>Little by little, <span className="serif-accent">a little becomes a lot.</span></h2>
            <p>Use these targets as a guide, not a rulebook.</p>
          </div>
          <span className="weekly-badge">6 STUDY DAYS / WEEK</span>
        </div>
        <div className="weekly-grid">
          {weeklyGoals.map((goal) => (
            <div className="weekly-card" key={goal.subject}>
              <span className="weekly-icon">{goal.icon}</span>
              <div className="weekly-info"><span>{goal.subject}</span><strong>{goal.target}<small> / week</small></strong><div className="mini-track"><i style={{ width: `${goal.progress * 100}%` }} /></div></div>
            </div>
          ))}
        </div>
        <div className="revision-note"><span>↻</span><p><strong>Don&apos;t skip your review day.</strong> Give yourself one dedicated session each week to revisit tricky grammar, kanji, and mistakes.</p></div>
      </section>

      <footer className="footer">
        <a className="brand" href="#" aria-label="Back to top"><span className="brand-mark">あ</span><span>nihongo<span className="brand-dot">.</span></span></a>
        <span>YOUR N2 JOURNEY, ONE DAY AT A TIME.</span>
        <a href="#roadmap" className="back-top">BACK TO TOP ↑</a>
      </footer>
    </main>
  );
}

function Session({
  duration,
  subject,
  icon,
  tone,
}: {
  duration: string;
  subject: string;
  icon: string;
  tone: string;
}) {
  return (
    <div className="session-row">
      <span className={`subject-icon ${tone}`}>{icon}</span>
      <span className="session-subject">{subject}</span>
      <span className="session-duration">{duration}</span>
    </div>
  );
}
