import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { syllabusExtractionSchema } from "@/lib/schemas";

const schema = z.object({
  examId: z.string().uuid(),
  fileId: z.string().uuid(),
  extraction: syllabusExtractionSchema,
});

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireApiUser();
    const input = schema.parse(await request.json());
    const { data: file } = await supabase
      .from("syllabus_files")
      .select("id")
      .eq("id", input.fileId)
      .eq("exam_id", input.examId)
      .eq("user_id", user.id)
      .single();
    if (!file) {
      return NextResponse.json({ error: "Syllabus source not found." }, { status: 404 });
    }

    const { data: subject, error: subjectError } = await supabase
      .from("subjects")
      .insert({
        user_id: user.id,
        exam_id: input.examId,
        name: input.extraction.subjectName,
        priority: "high",
      })
      .select()
      .single();
    if (subjectError || !subject) throw subjectError ?? new Error("Could not create subject.");

    const modules = new Map<string, string>();
    for (const topic of input.extraction.topics) {
      let moduleId = modules.get(topic.unitTitle);
      if (!moduleId) {
        const { data: module, error: moduleError } = await supabase
          .from("modules")
          .insert({
            user_id: user.id,
            exam_id: input.examId,
            subject_id: subject.id,
            title: topic.unitTitle,
            sequence: modules.size + 1,
          })
          .select()
          .single();
        const insertedModuleId = module?.id;
        if (moduleError || !insertedModuleId) throw moduleError ?? new Error("Could not create module.");
        moduleId = insertedModuleId;
        modules.set(topic.unitTitle, insertedModuleId);
      }

      const { error } = await supabase.from("topics").insert({
        user_id: user.id,
        exam_id: input.examId,
        subject_id: subject.id,
        module_id: moduleId,
        title: topic.title,
        chapter_title: topic.chapterTitle ?? null,
        subtopics: topic.subtopics,
        difficulty: topic.difficulty,
        importance: topic.importance,
        estimated_minutes: topic.estimatedMinutes,
        weightage_hint: topic.weightageHint ?? null,
        prerequisites: topic.prerequisites,
        recommended_method: topic.recommendedMethod,
        confidence_score: topic.extractionConfidence,
        status: "todo",
        source_file_id: input.fileId,
      });
      if (error) throw error;
    }

    await supabase.from("syllabus_files").update({ processing_status: "committed" }).eq("id", input.fileId);
    return NextResponse.json({ ok: true, count: input.extraction.topics.length });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save syllabus." },
      { status: 400 },
    );
  }
}
