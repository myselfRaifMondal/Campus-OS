import type { PlannerInput, StudyPlan, StudyTask, TaskKind, Topic } from '../types';

const DAY = 86_400_000;
const id = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;

export function toISODate(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function dateFromISO(value: string) {
  return new Date(`${value}T12:00:00`);
}

export function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function daysBetween(start: string, end: string) {
  return Math.max(0, Math.round((dateFromISO(end).getTime() - dateFromISO(start).getTime()) / DAY));
}

export function formatDate(value: string, options: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Intl.DateTimeFormat('en-IN', options).format(dateFromISO(value));
}

function cleanTitle(line: string) {
  return line
    .replace(/^\s*(?:\d+(?:\.\d+)*[\).:-]?|[A-Za-z][\).:-]|[-–—•*])\s*/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function looksLikeHeader(line: string) {
  return /^(unit|module|chapter|section|part)\s*(?:\d+|[ivx]+)?\b/i.test(line.trim()) || /^[A-Z][A-Z\s&/-]{5,}$/.test(line.trim());
}

export function parseSyllabus(syllabusText: string): Topic[] {
  const lines = syllabusText
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const topics: Topic[] = [];
  let module = 'Core topics';
  let serial = 1;

  for (const rawLine of lines) {
    const line = cleanTitle(rawLine);
    if (!line || /^syllabus\b/i.test(line)) continue;

    if (looksLikeHeader(line) && line.length < 90) {
      module = line.replace(/:$/, '');
      continue;
    }

    const fragments = line
      .split(/(?:;|\s*•\s*|\s+\|\s+|,(?=\s*[A-Z][A-Za-z]))/)
      .map(cleanTitle)
      .filter((item) => item.length >= 3 && item.length <= 150);

    const candidates = fragments.length > 1 ? fragments : [line];
    for (const candidate of candidates) {
      if (candidate.length < 3 || candidate.length > 180) continue;
      if (/^(credits?|marks?|lectures?|hours?)\b/i.test(candidate)) continue;
      topics.push({
        id: `topic_${serial++}`,
        title: candidate.replace(/[.]+$/, ''),
        module,
        estimatedMinutes: 75,
        status: 'not_started',
      });
    }
  }

  const deDuplicated = topics.filter((topic, index, array) =>
    index === array.findIndex((other) => other.title.toLowerCase() === topic.title.toLowerCase()),
  );

  return deDuplicated.slice(0, 80);
}

function task(date: string, title: string, kind: TaskKind, topicIds: string[], minutes: number, note?: string): StudyTask {
  return { id: id('task'), date, title, kind, topicIds, minutes, done: false, note };
}

function bucketTopics<T>(items: T[], bucketCount: number) {
  const buckets: T[][] = Array.from({ length: Math.max(1, bucketCount) }, () => []);
  items.forEach((item, index) => buckets[index % buckets.length].push(item));
  return buckets.filter((bucket) => bucket.length);
}

export function generatePlan(input: PlannerInput): StudyPlan {
  const topics = parseSyllabus(input.syllabusText);
  const start = dateFromISO(input.startDate);
  const exam = dateFromISO(input.examDate);
  const totalDays = Math.max(1, Math.round((exam.getTime() - start.getTime()) / DAY));
  const studyDays = Math.max(1, totalDays);
  const dailyMinutes = Math.max(60, Math.round(input.dailyHours * 60));

  // Preserve three final days for consolidation whenever possible.
  const finalRevisionDays = Math.min(3, Math.max(1, Math.floor(studyDays * 0.24)));
  const revisionDays = Math.min(4, Math.max(1, Math.floor(studyDays * 0.22)));
  const learningDays = Math.max(1, studyDays - finalRevisionDays - revisionDays);
  const learningBuckets = bucketTopics(topics, learningDays);
  const tasks: StudyTask[] = [];

  // First pass: learn every topic and add immediate active recall.
  learningBuckets.forEach((bucket, index) => {
    const date = toISODate(addDays(start, index));
    const topicTitles = bucket.map((topic) => topic.title).join(' · ');
    const learningMinutes = Math.max(35, Math.round(dailyMinutes * 0.7));
    const recallMinutes = Math.max(20, dailyMinutes - learningMinutes);
    tasks.push(task(date, `Learn: ${topicTitles}`, 'learn', bucket.map((topic) => topic.id), learningMinutes, 'Read actively, build short notes, and solve one worked example per topic.'));
    tasks.push(task(date, 'Closed-book recall + quick quiz', 'recall', bucket.map((topic) => topic.id), recallMinutes, 'Put notes away. Write what you remember, then correct the gaps.'));
  });

  // Spaced revision of the course in rotating chunks.
  const revisionTopics = bucketTopics(topics, revisionDays);
  revisionTopics.forEach((bucket, index) => {
    const date = toISODate(addDays(start, learningDays + index));
    tasks.push(task(date, `Revision round ${index + 1}: ${bucket.map((topic) => topic.title).join(' · ')}`, 'revision', bucket.map((topic) => topic.id), Math.round(dailyMinutes * 0.56), 'Use flashcards, formula sheet, or a one-page summary.'));
    tasks.push(task(date, 'Practice questions from revised topics', 'practice', bucket.map((topic) => topic.id), Math.round(dailyMinutes * 0.44), 'Do timed questions. Log mistakes and uncertainty.'));
  });

  // Final confidence-building stages.
  const allIds = topics.map((topic) => topic.id);
  for (let index = 0; index < finalRevisionDays; index += 1) {
    const date = toISODate(addDays(start, learningDays + revisionDays + index));
    const phase = index === 0 ? 'Full-syllabus consolidation' : index === finalRevisionDays - 1 ? 'Light final review + exam readiness' : 'Timed mock + mistake review';
    const kind: TaskKind = index === 1 && finalRevisionDays > 2 ? 'mock' : 'revision';
    tasks.push(task(date, phase, kind, allIds, Math.round(dailyMinutes * (index === finalRevisionDays - 1 ? 0.65 : 1)), index === finalRevisionDays - 1 ? 'Focus on weak spots, sleep, materials, and confidence. Do not start new content.' : 'Prioritise the error log and topics that still feel hard.'));
  }

  return {
    id: id('plan'),
    subject: input.subject.trim() || 'Untitled subject',
    syllabusName: input.syllabusName,
    startDate: input.startDate,
    examDate: input.examDate,
    dailyHours: input.dailyHours,
    createdAt: new Date().toISOString(),
    topics,
    tasks,
  };
}

export function demoSyllabus() {
  return `UNIT 1 — Foundations of Data Warehousing\nIntroduction to Data Warehousing\nData warehouse architecture\nOLTP versus OLAP\nData cubes and multidimensional data models\n\nUNIT 2 — Data Preprocessing\nData cleaning\nData integration\nData transformation\nData reduction\n\nUNIT 3 — Pattern Mining\nFrequent pattern mining\nAssociation rules\nCorrelation analysis\nSequential pattern mining\n\nUNIT 4 — Classification and Clustering\nClassification basics\nDecision trees\nBayesian classification\nCluster analysis\nOutlier detection`;
}

export function planWarnings(plan: StudyPlan) {
  const days = daysBetween(plan.startDate, plan.examDate);
  const messages: string[] = [];
  if (days <= 2) messages.push('Very little time remains. This plan uses compressed sessions—prioritise high-yield past questions.');
  if (plan.topics.length > days * 4) messages.push('The syllabus is dense for the available days. Treat each task as a focus block and mark low-priority topics for selective study.');
  if (plan.dailyHours < 2) messages.push('At under 2 hours daily, use strict active recall and practice instead of only reading.');
  return messages;
}

export function exportPlanAsMarkdown(plan: StudyPlan) {
  const lines = [
    `# ${plan.subject} — Study Plan`,
    '',
    `Exam date: ${formatDate(plan.examDate, { year: 'numeric', month: 'long', day: 'numeric' })}`,
    `Daily study time: ${plan.dailyHours} hour${plan.dailyHours === 1 ? '' : 's'}`,
    '',
    '## Daily schedule',
  ];
  const byDate = new Map<string, StudyTask[]>();
  plan.tasks.forEach((entry) => byDate.set(entry.date, [...(byDate.get(entry.date) ?? []), entry]));
  [...byDate.entries()].forEach(([date, entries]) => {
    lines.push('', `### ${formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}`);
    entries.forEach((entry) => lines.push(`- [${entry.done ? 'x' : ' '}] ${entry.title} (${entry.minutes} min)`));
  });
  lines.push('', '## Topic checklist');
  plan.topics.forEach((topic) => lines.push(`- [${topic.status === 'done' ? 'x' : ' '}] ${topic.module}: ${topic.title}`));
  return lines.join('\n');
}
