import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { recoverMissedTask } from "@/lib/planner";

const schema = z.object({ status: z.enum(["todo", "completed", "missed"]) });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { supabase, user } = await requireApiUser();
    const input = schema.parse(await request.json());
    const updates: Record<string, unknown> = {
      status: input.status,
      completed_at: null,
      missed_at: null,
    };

    if (input.status === "completed") updates.completed_at = new Date().toISOString();
    if (input.status === "missed") updates.missed_at = new Date().toISOString();

    const { data: task, error } = await supabase
      .from("study_tasks")
      .update(updates)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id,exam_id,plan_id,topic_id,title,duration_minutes,task_type,priority,revision_stage,scheduled_date")
      .single();
    if (error) throw error;

    if (input.status === "completed" && task.topic_id) {
      await supabase
        .from("topics")
        .update({ status: "completed", completed_at: new Date().toISOString() })
        .eq("id", task.topic_id)
        .eq("user_id", user.id);
    }

    let recoveryTask = null;
    if (input.status === "missed") {
      const [{ data: exam }, { data: availability }, { data: blocked }] = await Promise.all([
        supabase.from("exams").select("exam_date").eq("id", task.exam_id).eq("user_id", user.id).single(),
        supabase.from("availability_rules").select("day_of_week,available_minutes").eq("exam_id", task.exam_id).eq("user_id", user.id),
        supabase.from("blocked_dates").select("date").eq("exam_id", task.exam_id).eq("user_id", user.id),
      ]);

      if (exam) {
        const recovered = recoverMissedTask({
          task: {
            topicId: task.topic_id,
            scheduledDate: task.scheduled_date,
            durationMinutes: task.duration_minutes,
            taskType: task.task_type,
            title: `Recovery · ${task.title.replace(/^Recovery · /, "")}`,
            priority: task.priority,
            revisionStage: task.revision_stage ?? undefined,
          },
          examDate: exam.exam_date,
          availability: (availability ?? []).map((item) => ({
            dayOfWeek: item.day_of_week,
            availableMinutes: item.available_minutes,
          })),
          blockedDates: (blocked ?? []).map((item) => item.date),
        });

        if (recovered) {
          const { data: inserted, error: insertError } = await supabase
            .from("study_tasks")
            .insert({
              user_id: user.id,
              exam_id: task.exam_id,
              plan_id: task.plan_id,
              topic_id: recovered.topicId,
              scheduled_date: recovered.scheduledDate,
              duration_minutes: recovered.durationMinutes,
              task_type: recovered.taskType,
              title: recovered.title,
              priority: recovered.priority,
              status: "todo",
              revision_stage: recovered.revisionStage ?? null,
            })
            .select("id,title,scheduled_date,duration_minutes,task_type,status,priority,topic_id")
            .single();
          if (insertError) throw insertError;
          recoveryTask = inserted;
        }
      }
    }

    return NextResponse.json({ ok: true, recoveryTask });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update task." },
      { status: 400 },
    );
  }
}
