export type TopicStatus = 'not_started' | 'in_progress' | 'done';
export type TaskKind = 'learn' | 'recall' | 'revision' | 'practice' | 'mock';

export interface Topic {
  id: string;
  title: string;
  module: string;
  estimatedMinutes: number;
  status: TopicStatus;
}

export interface StudyTask {
  id: string;
  date: string;
  title: string;
  kind: TaskKind;
  topicIds: string[];
  minutes: number;
  done: boolean;
  note?: string;
}

export interface StudyPlan {
  id: string;
  subject: string;
  syllabusName?: string;
  startDate: string;
  examDate: string;
  dailyHours: number;
  createdAt: string;
  topics: Topic[];
  tasks: StudyTask[];
}

export interface PlannerInput {
  subject: string;
  startDate: string;
  examDate: string;
  dailyHours: number;
  syllabusName?: string;
  syllabusText: string;
}
