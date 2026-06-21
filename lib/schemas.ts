import { z } from "zod";
export const topicSchema = z.object({
  unitTitle:z.string().min(1).max(160),
  chapterTitle:z.string().max(160).nullable().optional(),
  title:z.string().min(1).max(240),
  subtopics:z.array(z.string().max(240)).default([]),
  difficulty:z.enum(["easy","medium","hard"]),
  importance:z.enum(["low","medium","high"]),
  estimatedMinutes:z.number().int().min(15).max(720),
  weightageHint:z.number().min(0).max(100).nullable().optional(),
  prerequisites:z.array(z.string().max(160)).default([]),
  recommendedMethod:z.enum(["learn","practice","revision","memorise"]),
  extractionConfidence:z.number().min(0).max(1)
});
export const syllabusExtractionSchema = z.object({
  title:z.string().min(1).max(180),
  subjectName:z.string().min(1).max(180),
  sourceSummary:z.string().max(800),
  topics:z.array(topicSchema).min(1).max(300),
  warnings:z.array(z.string().max(300)).default([])
});
export type SyllabusExtraction = z.infer<typeof syllabusExtractionSchema>;
export const planGenerationSchema = z.object({
  examId:z.string().uuid(),
  availability:z.array(z.object({dayOfWeek:z.number().int().min(0).max(6),availableMinutes:z.number().int().min(0).max(960)})).min(1).optional(),
  intensity:z.enum(["balanced","focused","sprint"]).default("balanced")
});
