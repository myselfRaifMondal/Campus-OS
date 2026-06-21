export function formatMinutes(minutes:number) {
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes/60)}h${minutes%60 ? ` ${minutes%60}m` : ""}`;
}
export function formatDate(date:string|Date) {
  return new Intl.DateTimeFormat("en-IN",{dateStyle:"medium"}).format(new Date(date));
}
export function daysUntil(date:string) {
  const now = new Date(); now.setHours(0,0,0,0);
  return Math.max(0, Math.ceil((new Date(`${date}T00:00:00`).getTime()-now.getTime())/86400000));
}
