import { env } from "@/lib/env";
import { syllabusExtractionSchema, type SyllabusExtraction } from "@/lib/schemas";
import { z } from "zod";

const responseSchema = {
  type:"OBJECT",
  properties:{
    title:{type:"STRING"},
    subjectName:{type:"STRING"},
    sourceSummary:{type:"STRING"},
    topics:{type:"ARRAY",items:{type:"OBJECT",properties:{
      unitTitle:{type:"STRING"}, chapterTitle:{type:"STRING",nullable:true}, title:{type:"STRING"},
      subtopics:{type:"ARRAY",items:{type:"STRING"}},
      difficulty:{type:"STRING",enum:["easy","medium","hard"]},
      importance:{type:"STRING",enum:["low","medium","high"]},
      estimatedMinutes:{type:"INTEGER"},weightageHint:{type:"NUMBER",nullable:true},
      prerequisites:{type:"ARRAY",items:{type:"STRING"}},
      recommendedMethod:{type:"STRING",enum:["learn","practice","revision","memorise"]},
      extractionConfidence:{type:"NUMBER"}
    },required:["unitTitle","title","subtopics","difficulty","importance","estimatedMinutes","prerequisites","recommendedMethod","extractionConfidence"]}},
    warnings:{type:"ARRAY",items:{type:"STRING"}}
  },
  required:["title","subjectName","sourceSummary","topics","warnings"]
} as const;
export type GeminiPart={text:string}|{inlineData:{mimeType:string;data:string}};

async function generate(parts:GeminiPart[], config:Record<string,unknown>) {
  if(!env.GOOGLE_AI_API_KEY) throw new Error("Gemini is not configured.");
  const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_FAST_MODEL}:generateContent?key=${env.GOOGLE_AI_API_KEY}`,{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({contents:[{role:"user",parts}],generationConfig:config})
  });
  if(!response.ok) throw new Error(`Gemini request failed: ${response.status} ${(await response.text()).slice(0,300)}`);
  const body=await response.json();
  return body.candidates?.[0]?.content?.parts?.map((part:{text?:string})=>part.text??"").join("") as string;
}
export async function generateSyllabusExtraction(parts:GeminiPart[]):Promise<SyllabusExtraction> {
  const instruction={text:"You are Campus OS syllabus intelligence. Extract only facts in this academic syllabus. Never invent topics. Split meaningful units and topics. Estimate study time in 15-minute increments. Put ambiguity or unreadable content into warnings. Return JSON only."};
  const text=await generate([instruction,...parts],{temperature:0.15,responseMimeType:"application/json",responseSchema});
  if(!text) throw new Error("Gemini returned no structured syllabus.");
  return syllabusExtractionSchema.parse(JSON.parse(text));
}
export async function generateStudyExplanation(topic:string, level:string, context?:string) {
  const text=await generate([{text:`Explain "${topic}" for a ${level} student. Use easy words, one concrete example, a mental model, 5 active-recall questions, and a 3-line revision note. Context: ${context??"none"}`}],{temperature:0.35});
  return text||"";
}


const flashcardsSchema=z.array(z.object({front:z.string().min(1).max(260),back:z.string().min(1).max(900)})).min(4).max(15);
const quizSchema=z.array(z.object({question:z.string().min(1).max(500),options:z.array(z.string().min(1).max(260)).length(4),answerIndex:z.number().int().min(0).max(3),explanation:z.string().min(1).max(900)})).min(4).max(12);
export type Flashcard=z.infer<typeof flashcardsSchema>;
export type QuizQuestion=z.infer<typeof quizSchema>[number];
export async function generateFlashcards(topic:string,context?:string):Promise<Flashcard>{
 const schema={type:"ARRAY",items:{type:"OBJECT",properties:{front:{type:"STRING"},back:{type:"STRING"}},required:["front","back"]}} as const;
 const raw=await generate([{text:`Create 8 to 12 concise active-recall flashcards for the academic topic "${topic}". Make each front a question and each back precise, easy to revise, and factual. Context: ${context??"none"}. Return JSON only.`}],{temperature:0.25,responseMimeType:"application/json",responseSchema:schema});
 return flashcardsSchema.parse(JSON.parse(raw));
}
export async function generateQuiz(topic:string,context?:string):Promise<QuizQuestion[]>{
 const schema={type:"ARRAY",items:{type:"OBJECT",properties:{question:{type:"STRING"},options:{type:"ARRAY",items:{type:"STRING"}},answerIndex:{type:"INTEGER"},explanation:{type:"STRING"}},required:["question","options","answerIndex","explanation"]}} as const;
 const raw=await generate([{text:`Create 5 exam-style multiple-choice questions for the academic topic "${topic}". Each question needs exactly four plausible options, one correct answerIndex from 0 to 3, and a brief explanation. Avoid invented claims. Context: ${context??"none"}. Return JSON only.`}],{temperature:0.25,responseMimeType:"application/json",responseSchema:schema});
 return quizSchema.parse(JSON.parse(raw));
}
