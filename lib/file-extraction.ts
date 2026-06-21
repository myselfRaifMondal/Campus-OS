import mammoth from "mammoth";
import * as XLSX from "xlsx";

const plainTypes=new Set(["text/plain","text/markdown","text/csv"]);
const imageTypes=new Set(["image/png","image/jpeg","image/webp"]);

export function isGeminiInlineMime(mime:string) { return mime==="application/pdf" || imageTypes.has(mime); }
export function validateUpload(file:File) {
  if(file.size>12*1024*1024) throw new Error("Files must be 12 MB or smaller.");
  const ext=file.name.split(".").pop()?.toLowerCase();
  if(!ext || !["pdf","docx","txt","md","csv","xlsx","xls","png","jpg","jpeg","webp"].includes(ext)) {
    throw new Error("Unsupported format. Use PDF, DOCX, TXT, MD, CSV, XLSX, PNG, JPG, or WEBP.");
  }
}
export async function extractPlainText(file:File):Promise<string|null> {
  if(plainTypes.has(file.type)||/\.(txt|md|csv)$/i.test(file.name)) return file.text();
  if(file.type==="application/vnd.openxmlformats-officedocument.wordprocessingml.document" || /\.docx$/i.test(file.name)) {
    return (await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()})).value;
  }
  if(file.type.includes("spreadsheet") || /\.(xlsx|xls)$/i.test(file.name)) {
    const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
    return wb.SheetNames.map(name=>`Sheet: ${name}\n${XLSX.utils.sheet_to_csv(wb.Sheets[name])}`).join("\n\n");
  }
  return null;
}
