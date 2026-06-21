import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import mammoth from 'mammoth';
import type { PlannerInput, StudyPlan, StudyTask, TaskKind, Topic, TopicStatus } from './types';
import {
  addDays,
  dateFromISO,
  daysBetween,
  demoSyllabus,
  exportPlanAsMarkdown,
  formatDate,
  generatePlan,
  parseSyllabus,
  planWarnings,
  toISODate,
} from './lib/plan';

type View = 'overview' | 'schedule' | 'checklist';

const STORAGE_KEY = 'studyflow-mvp-plan-v1';
const today = toISODate(new Date());
const defaultExam = toISODate(addDays(new Date(), 21));

const kindMeta: Record<TaskKind, { label: string; icon: string }> = {
  learn: { label: 'Learn', icon: '◒' },
  recall: { label: 'Recall', icon: '↻' },
  revision: { label: 'Revise', icon: '◉' },
  practice: { label: 'Practice', icon: '✦' },
  mock: { label: 'Mock test', icon: '▣' },
};

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const paths: Record<string, ReactNode> = {
    book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/></>,
    calendar: <><rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M16 2v5M8 2v5M3 10h18"/></>,
    check: <path d="m5 12 4.2 4.2L19 6.5"/>,
    spark: <><path d="m12 3-1.4 5.5L5 10l5.6 1.4L12 17l1.4-5.6L19 10l-5.6-1.5L12 3Z"/><path d="m19 16-.7 2.3L16 19l2.3.7L19 22l.7-2.3L22 19l-2.3-.7L19 16Z"/></>,
    upload: <><path d="M12 16V3"/><path d="m7 8 5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></>,
    arrow: <><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></>,
    more: <><circle cx="12" cy="5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="19" r="1" fill="currentColor"/></>,
    target: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2M22 12h-2M12 22v-2M2 12h2"/></>,
    lightning: <path d="m13.5 2-8 12h6l-1 8 8-12h-6l1-8Z"/>,
    refresh: <><path d="M20 11a8.1 8.1 0 0 0-14.9-3L3 10"/><path d="M3 4v6h6"/><path d="M4 13a8.1 8.1 0 0 0 14.9 3L21 14"/><path d="M21 20v-6h-6"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></>,
    download: <><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></>,
    x: <><path d="m6 6 12 12M18 6 6 18"/></>,
  };
  return <svg {...common} aria-hidden="true">{paths[name] ?? paths.file}</svg>;
}

function shortDate(date: string) {
  return formatDate(date, { month: 'short', day: 'numeric' });
}

function hours(value: number) {
  return `${value.toFixed(value % 1 ? 1 : 0)}h`;
}

function statusLabel(status: TopicStatus) {
  return status === 'done' ? 'Done' : status === 'in_progress' ? 'In progress' : 'Not started';
}

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [view, setView] = useState<View>('overview');
  const [input, setInput] = useState<PlannerInput>({
    subject: '',
    startDate: today,
    examDate: defaultExam,
    dailyHours: 3,
    syllabusText: '',
    syllabusName: '',
  });
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return;
    try {
      setPlan(JSON.parse(stored) as StudyPlan);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    if (plan) localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
  }, [plan]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const detectedTopics = useMemo(() => parseSyllabus(input.syllabusText), [input.syllabusText]);
  const warnings = useMemo(() => (plan ? planWarnings(plan) : []), [plan]);

  const planStats = useMemo(() => {
    if (!plan) return null;
    const completedTopics = plan.topics.filter((topic) => topic.status === 'done').length;
    const completedTasks = plan.tasks.filter((task) => task.done).length;
    const totalMinutes = plan.tasks.reduce((sum, task) => sum + task.minutes, 0);
    const daysRemaining = Math.max(0, daysBetween(today, plan.examDate));
    return {
      completedTopics,
      completedTasks,
      totalMinutes,
      daysRemaining,
      topicProgress: plan.topics.length ? Math.round((completedTopics / plan.topics.length) * 100) : 0,
      taskProgress: plan.tasks.length ? Math.round((completedTasks / plan.tasks.length) * 100) : 0,
    };
  }, [plan]);

  const groupedTasks = useMemo(() => {
    if (!plan) return [] as Array<[string, StudyTask[]]>;
    const map = new Map<string, StudyTask[]>();
    plan.tasks.forEach((task) => map.set(task.date, [...(map.get(task.date) ?? []), task]));
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [plan]);

  const todayTasks = useMemo(() => {
    if (!plan) return [];
    const relevantDate = plan.tasks.some((task) => task.date === today) ? today : plan.tasks[0]?.date;
    return plan.tasks.filter((task) => task.date === relevantDate);
  }, [plan]);

  function updateInput<K extends keyof PlannerInput>(key: K, value: PlannerInput[K]) {
    setInput((current) => ({ ...current, [key]: value }));
    setError('');
  }

  function generate() {
    if (!input.subject.trim()) {
      setError('Give this plan a subject name first.');
      return;
    }
    if (!input.syllabusText.trim()) {
      setError('Paste your syllabus or upload a file so StudyFlow can create your checklist.');
      return;
    }
    if (daysBetween(input.startDate, input.examDate) < 1) {
      setError('Your exam date needs to be after the study start date.');
      return;
    }
    const next = generatePlan(input);
    if (!next.topics.length) {
      setError('No topics were detected. Paste the syllabus as separate lines or use a clearer document.');
      return;
    }
    setPlan(next);
    setView('overview');
    setToast(`Plan created: ${next.topics.length} topics mapped across ${Math.max(1, daysBetween(next.startDate, next.examDate))} days.`);
  }

  async function extractFile(file: File) {
    setError('');
    setIsParsing(true);
    try {
      const name = file.name.toLowerCase();
      let text = '';
      if (name.endsWith('.txt') || name.endsWith('.md') || name.endsWith('.csv')) {
        text = await file.text();
      } else if (name.endsWith('.docx')) {
        const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        text = result.value;
      } else if (name.endsWith('.pdf')) {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
        const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
        const pageCount = Math.min(pdf.numPages, 30);
        const pages: string[] = [];
        for (let pageNo = 1; pageNo <= pageCount; pageNo += 1) {
          const page = await pdf.getPage(pageNo);
          const content = await page.getTextContent();
          pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
        }
        text = pages.join('\n');
      } else {
        throw new Error('Use a PDF, DOCX, TXT, MD, or CSV syllabus file.');
      }
      if (!text.trim()) throw new Error('The file appears to have no selectable text. Try pasting the syllabus manually.');
      setInput((current) => ({ ...current, syllabusText: text.trim(), syllabusName: file.name }));
      setToast(`${file.name} imported. Review the detected topics before generating.`);
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : 'We could not read that file. Paste the syllabus text instead.');
    } finally {
      setIsParsing(false);
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void extractFile(file);
    event.target.value = '';
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void extractFile(file);
  }

  function toggleTask(taskId: string) {
    setPlan((current) => current ? {
      ...current,
      tasks: current.tasks.map((task) => task.id === taskId ? { ...task, done: !task.done } : task),
    } : current);
  }

  function cycleTopic(topicId: string) {
    const next: Record<TopicStatus, TopicStatus> = { not_started: 'in_progress', in_progress: 'done', done: 'not_started' };
    setPlan((current) => current ? {
      ...current,
      topics: current.topics.map((topic) => topic.id === topicId ? { ...topic, status: next[topic.status] } : topic),
    } : current);
  }

  function resetPlan() {
    setPlan(null);
    localStorage.removeItem(STORAGE_KEY);
    setView('overview');
    setToast('Saved plan cleared. Build a new plan whenever you are ready.');
  }

  function loadDemo() {
    setInput({
      subject: 'Data Warehousing & Data Mining',
      startDate: today,
      examDate: defaultExam,
      dailyHours: 3,
      syllabusText: demoSyllabus(),
      syllabusName: 'Sample syllabus',
    });
    setToast('Demo syllabus loaded. Adjust the dates and generate your plan.');
  }

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <button className="brand" onClick={() => setView('overview')} aria-label="StudyFlow home">
          <span className="brand-mark"><Icon name="spark" size={19} /></span>
          <span>Study<span>Flow</span></span>
        </button>
        <div className="topbar-meta">
          {plan ? <span className="save-indicator"><span className="pulse-dot" /> Saved locally</span> : <span className="save-indicator muted">Private by default</span>}
          <button className="avatar" aria-label="Profile">SR</button>
        </div>
      </header>

      <main className="main-grid">
        <aside className="sidebar">
          <div className="side-label">Workspace</div>
          <nav className="nav-list" aria-label="Planner navigation">
            <button className={view === 'overview' ? 'nav-item active' : 'nav-item'} onClick={() => setView('overview')}><Icon name="target" /><span>Plan overview</span></button>
            <button className={view === 'schedule' ? 'nav-item active' : 'nav-item'} onClick={() => setView('schedule')} disabled={!plan}><Icon name="calendar" /><span>Daily schedule</span></button>
            <button className={view === 'checklist' ? 'nav-item active' : 'nav-item'} onClick={() => setView('checklist')} disabled={!plan}><Icon name="check" /><span>Topic checklist</span></button>
          </nav>

          <div className="side-bottom-card">
            <div className="mini-icon"><Icon name="lightning" size={17} /></div>
            <strong>Study smarter, not longer.</strong>
            <p>Every plan includes learning, active recall, practice, and spaced revision.</p>
          </div>
        </aside>

        <section className="workspace">
          {view === 'overview' && !plan && (
            <div className="setup-layout">
              <section className="setup-copy">
                <div className="eyebrow"><span className="eyebrow-dot" /> Syllabus-to-study-plan generator</div>
                <h1>Turn your syllabus into a plan you’ll actually follow.</h1>
                <p className="lede">Upload a syllabus, set your exam date, and receive a daily learning schedule, built-in revision rounds, and a living topic checklist.</p>
                <div className="feature-pills">
                  <span><Icon name="calendar" size={15} /> Daily roadmap</span>
                  <span><Icon name="refresh" size={15} /> Spaced revision</span>
                  <span><Icon name="check" size={15} /> Progress tracking</span>
                </div>
              </section>

              <section className="planner-card">
                <div className="card-heading">
                  <div>
                    <span className="step-number">01</span>
                    <h2>Build your study plan</h2>
                    <p>We turn each syllabus line into a realistic study block.</p>
                  </div>
                  <button className="text-button" onClick={loadDemo}>Load sample</button>
                </div>

                <div className="form-grid">
                  <label className="field full">
                    <span>Subject or exam name</span>
                    <input value={input.subject} onChange={(event) => updateInput('subject', event.target.value)} placeholder="e.g. Computer Networks" />
                  </label>
                  <label className="field">
                    <span>Study starts</span>
                    <input type="date" value={input.startDate} onChange={(event) => updateInput('startDate', event.target.value)} />
                  </label>
                  <label className="field">
                    <span>Exam date</span>
                    <input type="date" value={input.examDate} onChange={(event) => updateInput('examDate', event.target.value)} />
                  </label>
                  <label className="field full">
                    <span>Daily study time <b>{hours(input.dailyHours)}</b></span>
                    <div className="range-wrap">
                      <input type="range" min="1" max="10" step="0.5" value={input.dailyHours} onChange={(event) => updateInput('dailyHours', Number(event.target.value))} />
                      <div className="range-legend"><span>1h</span><span>5h</span><span>10h</span></div>
                    </div>
                  </label>
                </div>

                <div
                  className={dragging ? 'upload-zone dragging' : 'upload-zone'}
                  onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                >
                  <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt,.md,.csv" onChange={onFileChange} hidden />
                  <div className="upload-icon"><Icon name="upload" size={21} /></div>
                  <div>
                    <strong>{isParsing ? 'Reading your syllabus…' : input.syllabusName || 'Drop your syllabus here'}</strong>
                    <p>{isParsing ? 'Extracting topics from the file' : 'PDF, DOCX, TXT, MD, or CSV — or choose a file'}</p>
                  </div>
                  <button type="button" className="outline-button" onClick={() => fileInputRef.current?.click()} disabled={isParsing}>{isParsing ? 'Reading' : 'Browse'}</button>
                </div>

                <label className="field syllabus-field">
                  <span>Or paste your syllabus</span>
                  <textarea value={input.syllabusText} onChange={(event) => updateInput('syllabusText', event.target.value)} placeholder={'UNIT 1 — Foundations\nTopic one\nTopic two\n\nUNIT 2 — ...'} rows={7} />
                  <small>{input.syllabusText ? `${detectedTopics.length} topic${detectedTopics.length === 1 ? '' : 's'} detected` : 'Tip: place each major topic on its own line for the cleanest plan.'}</small>
                </label>

                {error && <div className="inline-alert error"><Icon name="info" size={16} />{error}</div>}
                <button className="primary-button generate" onClick={generate} disabled={isParsing}>
                  Create my study plan <Icon name="arrow" size={18} />
                </button>
              </section>

              <section className="how-it-works">
                <span className="section-kicker">How the plan works</span>
                <div className="method-grid">
                  <article><span>01</span><h3>Map the syllabus</h3><p>Each topic becomes a clear, trackable checklist item.</p></article>
                  <article><span>02</span><h3>Balance the days</h3><p>Learning blocks are spread across the time you actually have.</p></article>
                  <article><span>03</span><h3>Protect revision time</h3><p>Revision, practice, and an exam-readiness phase are reserved automatically.</p></article>
                </div>
              </section>
            </div>
          )}

          {view === 'overview' && plan && planStats && (
            <div className="dashboard">
              <section className="dashboard-head">
                <div>
                  <div className="eyebrow"><span className="eyebrow-dot" /> Your study command center</div>
                  <h1>{plan.subject}</h1>
                  <p>Exam on <strong>{formatDate(plan.examDate, { weekday: 'long', month: 'long', day: 'numeric' })}</strong> · {plan.dailyHours} hours planned per day.</p>
                </div>
                <div className="head-actions">
                  <button className="outline-button icon-text" onClick={() => downloadText(`${plan.subject.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-study-plan.md`, exportPlanAsMarkdown(plan))}><Icon name="download" size={16} /> Export</button>
                  <button className="icon-button" onClick={resetPlan} title="Clear saved plan"><Icon name="more" size={18} /></button>
                </div>
              </section>

              <section className="stat-grid">
                <article className="stat-card"><span className="stat-icon violet"><Icon name="calendar" /></span><div><span>Days to exam</span><strong>{planStats.daysRemaining}</strong><small>Exam: {shortDate(plan.examDate)}</small></div></article>
                <article className="stat-card"><span className="stat-icon aqua"><Icon name="book" /></span><div><span>Syllabus coverage</span><strong>{planStats.topicProgress}%</strong><small>{planStats.completedTopics} of {plan.topics.length} topics done</small></div></article>
                <article className="stat-card"><span className="stat-icon orange"><Icon name="check" /></span><div><span>Plan completion</span><strong>{planStats.taskProgress}%</strong><small>{planStats.completedTasks} of {plan.tasks.length} tasks done</small></div></article>
                <article className="stat-card"><span className="stat-icon green"><Icon name="lightning" /></span><div><span>Planned focus</span><strong>{Math.round(planStats.totalMinutes / 60)}h</strong><small>Across your study schedule</small></div></article>
              </section>

              {warnings.length > 0 && <div className="warning-stack">{warnings.map((warning) => <div className="inline-alert warning" key={warning}><Icon name="info" size={16} />{warning}</div>)}</div>}

              <section className="overview-grid">
                <article className="today-card">
                  <div className="panel-topline"><div><span className="section-kicker">{todayTasks.length && todayTasks[0].date === today ? 'Today’s focus' : 'Your first focus day'}</span><h2>{todayTasks[0] ? formatDate(todayTasks[0].date, { weekday: 'long', month: 'long', day: 'numeric' }) : 'No session yet'}</h2></div><button className="text-button" onClick={() => setView('schedule')}>Full schedule <Icon name="arrow" size={15} /></button></div>
                  <div className="task-list compact">
                    {todayTasks.map((task) => <TaskRow key={task.id} task={task} onToggle={toggleTask} />)}
                  </div>
                  {todayTasks.length === 0 && <div className="empty-mini">Your schedule will appear here after the plan is generated.</div>}
                </article>

                <article className="progress-card">
                  <div className="panel-topline"><div><span className="section-kicker">Coverage by module</span><h2>Keep every unit moving</h2></div><span className="progress-total">{planStats.topicProgress}%</span></div>
                  <ModuleProgress topics={plan.topics} />
                  <button className="subtle-button" onClick={() => setView('checklist')}>Open topic checklist <Icon name="arrow" size={15} /></button>
                </article>
              </section>

              <section className="timeline-card">
                <div className="panel-topline"><div><span className="section-kicker">Revision architecture</span><h2>How StudyFlow protects your memory</h2></div><span className="quiet-label">Built around active recall</span></div>
                <div className="phase-rail">
                  <div className="phase learn-phase"><span>1</span><div><strong>Learn</strong><small>Build understanding</small></div></div>
                  <div className="phase recall-phase"><span>2</span><div><strong>Recall & practice</strong><small>Retrieve, solve, correct</small></div></div>
                  <div className="phase revise-phase"><span>3</span><div><strong>Final revision</strong><small>Consolidate confidence</small></div></div>
                </div>
              </section>
            </div>
          )}

          {view === 'schedule' && plan && (
            <div className="page-content">
              <section className="dashboard-head schedule-head"><div><div className="eyebrow"><span className="eyebrow-dot" /> Daily study schedule</div><h1>One clear job each day.</h1><p>Mark a task done when you finish it. Your plan stays saved in this browser.</p></div><button className="outline-button icon-text" onClick={() => setView('overview')}><Icon name="target" size={16} /> Overview</button></section>
              <section className="schedule-list">
                {groupedTasks.map(([date, tasks], index) => <article className={date === today ? 'day-card current' : 'day-card'} key={date}>
                  <div className="day-date"><span className="day-index">{String(index + 1).padStart(2, '0')}</span><strong>{formatDate(date, { weekday: 'long', month: 'short', day: 'numeric' })}</strong><small>{tasks.reduce((sum, task) => sum + task.minutes, 0)} minutes</small></div>
                  <div className="task-list">{tasks.map((task) => <TaskRow key={task.id} task={task} onToggle={toggleTask} />)}</div>
                </article>)}
              </section>
            </div>
          )}

          {view === 'checklist' && plan && (
            <div className="page-content">
              <section className="dashboard-head schedule-head"><div><div className="eyebrow"><span className="eyebrow-dot" /> Complete syllabus checklist</div><h1>See every topic. Miss none.</h1><p>Click a status to move it from not started → in progress → done.</p></div><button className="outline-button icon-text" onClick={() => setView('overview')}><Icon name="target" size={16} /> Overview</button></section>
              <Checklist topics={plan.topics} onCycle={cycleTopic} />
            </div>
          )}
        </section>
      </main>

      {toast && <div className="toast"><Icon name="check" size={17} /> {toast}</div>}
    </div>
  );
}

function TaskRow({ task, onToggle }: { task: StudyTask; onToggle: (id: string) => void }) {
  const meta = kindMeta[task.kind];
  return <div className={task.done ? 'task-row completed' : 'task-row'}>
    <button className="task-check" onClick={() => onToggle(task.id)} aria-label={task.done ? 'Mark task incomplete' : 'Mark task complete'}>{task.done && <Icon name="check" size={13} />}</button>
    <div className={`task-kind kind-${task.kind}`}><span>{meta.icon}</span>{meta.label}</div>
    <div className="task-main"><strong>{task.title}</strong>{task.note && <small>{task.note}</small>}</div>
    <span className="task-time">{task.minutes}m</span>
  </div>;
}

function ModuleProgress({ topics }: { topics: Topic[] }) {
  const modules = useMemo(() => {
    const map = new Map<string, Topic[]>();
    topics.forEach((topic) => map.set(topic.module, [...(map.get(topic.module) ?? []), topic]));
    return [...map.entries()];
  }, [topics]);
  return <div className="module-progress">
    {modules.slice(0, 5).map(([module, group]) => {
      const done = group.filter((topic) => topic.status === 'done').length;
      const started = group.filter((topic) => topic.status === 'in_progress').length;
      const percent = group.length ? Math.round(((done + started * 0.5) / group.length) * 100) : 0;
      return <div className="module-line" key={module}><div><strong>{module}</strong><span>{done}/{group.length}</span></div><div className="bar"><i style={{ width: `${percent}%` }} /></div></div>;
    })}
  </div>;
}

function Checklist({ topics, onCycle }: { topics: Topic[]; onCycle: (id: string) => void }) {
  const grouped = useMemo(() => {
    const map = new Map<string, Topic[]>();
    topics.forEach((topic) => map.set(topic.module, [...(map.get(topic.module) ?? []), topic]));
    return [...map.entries()];
  }, [topics]);
  return <div className="checklist-stack">
    {grouped.map(([module, moduleTopics]) => {
      const complete = moduleTopics.filter((topic) => topic.status === 'done').length;
      return <section className="checklist-module" key={module}>
        <div className="checklist-header"><div><span className="module-dot" /><h2>{module}</h2></div><span>{complete}/{moduleTopics.length} completed</span></div>
        <div className="topic-table">
          {moduleTopics.map((topic) => <div className="topic-row" key={topic.id}>
            <button className={`topic-status status-${topic.status}`} onClick={() => onCycle(topic.id)}>{topic.status === 'done' ? <Icon name="check" size={14} /> : topic.status === 'in_progress' ? <span /> : null}</button>
            <div className="topic-title"><strong>{topic.title}</strong><small>Estimated focus: {topic.estimatedMinutes} min</small></div>
            <button className={`status-pill status-${topic.status}`} onClick={() => onCycle(topic.id)}>{statusLabel(topic.status)}</button>
          </div>)}
        </div>
      </section>;
    })}
  </div>;
}
