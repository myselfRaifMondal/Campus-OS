import assert from "node:assert/strict";
import { buildStudyPlan, recoverMissedTask } from "../lib/planner";
const now=new Date();now.setDate(now.getDate()+1);const exam=new Date();exam.setDate(exam.getDate()+30);
const fmt=(d:Date)=>d.toISOString().slice(0,10);
const availability=[0,1,2,3,4,5,6].map(dayOfWeek=>({dayOfWeek,availableMinutes:180}));
const plan=buildStudyPlan({startDate:fmt(now),examDate:fmt(exam),availability,topics:[
  {id:"1",title:"Algorithms",estimatedMinutes:180,difficulty:"hard",importance:"high"},
  {id:"2",title:"Networking",estimatedMinutes:120,difficulty:"medium",importance:"medium"}
]});
assert.ok(plan.length>5);
assert.ok(plan.some(t=>t.taskType==="revision"));
assert.ok(plan.every(t=>t.scheduledDate<fmt(exam)));
assert.ok(recoverMissedTask({task:plan[0],examDate:fmt(exam),availability,fromDate:fmt(now)}));
console.log("Planner tests passed.");
