export type PlannerTopic={id:string;title:string;estimatedMinutes:number;difficulty:"easy"|"medium"|"hard";importance:"low"|"medium"|"high";weightageHint?:number|null;status?:string};
export type Availability={dayOfWeek:number;availableMinutes:number};
export type PlannedTask={topicId:string|null;scheduledDate:string;durationMinutes:number;taskType:"learn"|"practice"|"revision"|"mock"|"review";title:string;priority:number;revisionStage?:number};
export type PlanInput={topics:PlannerTopic[];examDate:string;availability:Availability[];blockedDates?:string[];startDate?:string;intensity?:"balanced"|"focused"|"sprint"};

const dateKey=(date:Date)=>date.toISOString().slice(0,10);
const startDay=(value:string|Date)=>{const d=typeof value==="string"?new Date(`${value}T00:00:00`):new Date(value);d.setHours(0,0,0,0);return d;};
const addDays=(date:Date,days:number)=>{const d=new Date(date);d.setDate(d.getDate()+days);return d;};
const score=(topic:PlannerTopic)=>({low:1,medium:2,high:3}[topic.importance]*8+{easy:1,medium:2,hard:3}[topic.difficulty]*4+Math.min(topic.weightageHint??0,30)/3);
const minutesFor=(topic:PlannerTopic,type:"learn"|"practice")=>Math.max(type==="learn"?30:20,Math.ceil(topic.estimatedMinutes*(type==="learn"?.72:.28)/15)*15);

export function buildStudyPlan(input:PlanInput):PlannedTask[] {
  const start=startDay(input.startDate??new Date()), exam=startDay(input.examDate);
  if(exam<=start) throw new Error("The exam date must be in the future.");
  const buffer=input.intensity==="sprint"?1:2, learningCutoff=addDays(exam,-buffer);
  const blocked=new Set(input.blockedDates??[]), weekly=new Map(input.availability.map(a=>[a.dayOfWeek,a.availableMinutes]));
  const capacity=new Map<string,number>(), tasks:PlannedTask[]=[];
  for(let d=new Date(start);d<=exam;d=addDays(d,1)) capacity.set(dateKey(d),blocked.has(dateKey(d))?0:weekly.get(d.getDay())??0);
  const allocate=(from:Date,to:Date,minutes:number,task:Omit<PlannedTask,"scheduledDate"|"durationMinutes">)=>{
    let rest=minutes;
    for(let d=new Date(from);d<=to&&rest>0;d=addDays(d,1)) {
      const key=dateKey(d), open=capacity.get(key)??0;
      if(open<20) continue;
      const chunk=Math.min(open,rest,120);
      tasks.push({...task,scheduledDate:key,durationMinutes:chunk});capacity.set(key,open-chunk);rest-=chunk;
    }
    return rest;
  };
  const topics=[...input.topics].filter(t=>t.status!=="completed").sort((a,b)=>score(b)-score(a));
  for(const topic of topics) {
    const priority=Math.round(score(topic));
    if(allocate(start,learningCutoff,minutesFor(topic,"learn"),{topicId:topic.id,taskType:"learn",title:`Learn · ${topic.title}`,priority})>0) throw new Error("Not enough available time before this exam. Add time, reduce scope, or move the exam date.");
    const first=tasks.filter(t=>t.topicId===topic.id&&t.taskType==="learn").map(t=>t.scheduledDate).sort()[0]??dateKey(start);
    const learned=startDay(first);
    allocate(addDays(learned,1),learningCutoff,minutesFor(topic,"practice"),{topicId:topic.id,taskType:"practice",title:`Practice · ${topic.title}`,priority});
    [1,7].forEach((offset,index)=>{
      const target=addDays(learned,offset);
      if(target<=exam) allocate(target,exam,Math.min(45,Math.max(20,Math.round(topic.estimatedMinutes*.04/5)*5)),{topicId:topic.id,taskType:"revision",title:`Revision ${index+1} · ${topic.title}`,priority,revisionStage:index+1});
    });
    allocate(addDays(exam,-buffer),addDays(exam,-1),20,{topicId:topic.id,taskType:"revision",title:`Final recall · ${topic.title}`,priority,revisionStage:3});
  }
  if(Math.ceil((exam.getTime()-start.getTime())/86400000)>=7) allocate(addDays(exam,-5),addDays(exam,-1),90,{topicId:null,taskType:"mock",title:"Mock test + error review",priority:99});
  return tasks.sort((a,b)=>a.scheduledDate.localeCompare(b.scheduledDate)||b.priority-a.priority);
}
export function recoverMissedTask(input:{task:PlannedTask;examDate:string;availability:Availability[];blockedDates?:string[];fromDate?:string}) {
  const from=startDay(input.fromDate??new Date()), exam=startDay(input.examDate), blocked=new Set(input.blockedDates??[]), weekly=new Map(input.availability.map(a=>[a.dayOfWeek,a.availableMinutes]));
  for(let d=from;d<exam;d=addDays(d,1)) if(!blocked.has(dateKey(d))&&(weekly.get(d.getDay())??0)>=input.task.durationMinutes) return {...input.task,scheduledDate:dateKey(d)};
  return null;
}
