import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { consumeEntitlement,CREDIT_COSTS } from "@/lib/entitlements";
import { extractPlainText,isGeminiInlineMime,validateUpload } from "@/lib/file-extraction";
import { generateSyllabusExtraction,type GeminiPart } from "@/lib/gemini";
export const maxDuration=60;
export async function POST(request:Request){try{
 const {supabase,user}=await requireApiUser(),form=await request.formData(),file=form.get("file"),examId=form.get("examId");
 if(!(file instanceof File)||typeof examId!=="string")return NextResponse.json({error:"File and exam are required."},{status:400});
 validateUpload(file);
 const {data:exam}=await supabase.from("exams").select("id").eq("id",examId).eq("user_id",user.id).single();
 if(!exam)return NextResponse.json({error:"Exam not found."},{status:404});
 await consumeEntitlement(user.id,"syllabus_imports");await consumeEntitlement(user.id,"ai_credits",CREDIT_COSTS.syllabus_parse);
 const fileId=crypto.randomUUID(),safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_"),storagePath=`${user.id}/${examId}/${fileId}/${safe}`;
 const upload=await supabase.storage.from("syllabus-uploads").upload(storagePath,file,{contentType:file.type,upsert:false});if(upload.error)throw upload.error;
 const {error:fileError}=await supabase.from("syllabus_files").insert({id:fileId,user_id:user.id,exam_id:examId,storage_path:storagePath,original_name:file.name,mime_type:file.type||"application/octet-stream",file_size:file.size,processing_status:"processing",delete_after:new Date(Date.now()+7*86400000).toISOString()});if(fileError)throw fileError;
 const text=await extractPlainText(file);let parts:GeminiPart[];
 if(text)parts=[{text:`Extract this academic syllabus. File: ${file.name}\n\n${text.slice(0,180000)}`}];
 else if(isGeminiInlineMime(file.type))parts=[{text:`Extract this academic syllabus from the attached source. File: ${file.name}`},{inlineData:{mimeType:file.type,data:Buffer.from(await file.arrayBuffer()).toString("base64")}}];
 else throw new Error("Convert this file to PDF, DOCX, text, Excel, or an image.");
 const extraction=await generateSyllabusExtraction(parts);
 await supabase.from("syllabus_files").update({processing_status:"completed",extraction,processed_at:new Date().toISOString()}).eq("id",fileId);
 await supabase.from("ai_jobs").insert({user_id:user.id,exam_id:examId,job_type:"syllabus_parse",status:"completed",input_tokens_estimate:Math.ceil(file.size/4),output_tokens_estimate:Math.ceil(JSON.stringify(extraction).length/4)});
 return NextResponse.json({fileId,extraction});
}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Could not parse syllabus."},{status:400});}}
