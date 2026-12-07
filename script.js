"use strict";
// Static website: no GitHub API, no API key, no token, no Actions.
// Keep the original PDF filename in lectures.json and its path relative to this project.

const SUBJECTS = [
 {id:"human-rights",name:"حقوق الإنسان",description:"محاضرات حقوق الإنسان",icon:"⚖"},
 {id:"information-systems",name:"نظم المعلومات",description:"محاضرات نظم المعلومات",icon:"▦"},
 {id:"programming",name:"برمجة",description:"محاضرات البرمجة",icon:"</>"},
 {id:"mathematics",name:"رياضيات",description:"محاضرات الرياضيات",icon:"∑"},
 {id:"electrical-fundamentals",name:"أسس كهرباء",description:"محاضرات أسس الكهرباء",icon:"ϟ"},
 {id:"drawing",name:"رسم",description:"محاضرات الرسم",icon:"✎"}
];
const $=id=>document.getElementById(id);
let indexData=null,currentFiles=[],toastTimer=null;

document.addEventListener("DOMContentLoaded",init);
async function init(){
 $("subjectsCount").textContent=SUBJECTS.length;
 $("browseButton").onclick=()=>$("subjectsSection").scrollIntoView({behavior:"smooth"});
 $("homeLink").onclick=e=>{e.preventDefault();backToSubjects();window.scrollTo({top:0,behavior:"smooth"});};
 $("backButton").onclick=backToSubjects;
 $("subjectSearch").oninput=renderSubjects;
 $("lectureSearch").oninput=filterLectures;
 $("closePreview").onclick=closePreview;
 $("previewModal").onclick=e=>{if(e.target===$("previewModal"))closePreview();};
 document.addEventListener("keydown",e=>{if(e.key==="Escape")closePreview();});
 try{
  const response=await fetch("lectures.json",{cache:"no-store"});
  if(!response.ok)throw new Error("lectures.json غير موجود");
  indexData=await response.json();
  if(!Array.isArray(indexData.subjects))throw new Error("صيغة ملف الفهرس غير صحيحة");
  $("connectionText").textContent="المكتبة جاهزة";
  renderSubjects();updateTotal();
 }catch(error){
  console.error(error);$("connectionText").textContent="تعذر تحميل الفهرس";
  $("subjectsGrid").innerHTML='<div class="empty">تعذر تحميل lectures.json. تأكد أنه بجانب index.html.</div>';
 }
}
function filesFor(id){const s=indexData?.subjects?.find(x=>x.id===id);return Array.isArray(s?.files)?s.files:[];}
function renderSubjects(){
 if(!indexData)return;
 const q=$("subjectSearch").value.trim().toLocaleLowerCase("ar");
 const list=SUBJECTS.filter(s=>s.name.toLocaleLowerCase("ar").includes(q));
 $("subjectsGrid").innerHTML="";
 if(!list.length){$("subjectsGrid").innerHTML='<div class="empty">لا توجد مواد مطابقة للبحث.</div>';return;}
 list.forEach(s=>{
  const card=document.createElement("article");card.className="card";
  card.innerHTML=`<div class="card-icon">${s.icon}</div><h3>${esc(s.name)}</h3><p>${esc(s.description)}</p><div class="card-foot"><span>${filesFor(s.id).length} محاضرة</span><span>←</span></div>`;
  card.onclick=()=>openSubject(s);$("subjectsGrid").appendChild(card);
 });
}
function openSubject(s){
 currentFiles=filesFor(s.id);
 $("subjectsSection").classList.add("hidden");$("hero").classList.add("hidden");document.querySelector(".stats").classList.add("hidden");
 $("lecturesSection").classList.remove("hidden");$("currentSubjectIcon").textContent=s.icon;$("currentSubjectName").textContent=s.name;$("currentSubjectDescription").textContent=s.description;
 $("lectureSearch").value="";renderLectures(currentFiles);window.scrollTo({top:0,behavior:"smooth"});
}
function renderLectures(files){
 $("lecturesList").innerHTML="";$("lectureCount").textContent=files.length+" محاضرة";
 if(!files.length){$("lecturesList").innerHTML='<div class="empty">لا توجد محاضرات حالياً. أضف ملف PDF إلى مجلد المادة ثم سجّله في lectures.json.</div>';return;}
 files.forEach(file=>{
  const path=encodePath(file.path);const row=document.createElement("article");row.className="lecture";
  const info=document.createElement("div");info.className="file-info";info.innerHTML='<span class="pdf">PDF</span><div><h3></h3><p></p></div>';
  info.querySelector("h3").textContent=file.name;info.querySelector("p").textContent=typeof file.size==="number"?formatSize(file.size):(file.size||"ملف PDF");
  const actions=document.createElement("div");actions.className="actions";
  const preview=document.createElement("button");preview.textContent="◉ معاينة";preview.onclick=()=>showPreview(file,path);
  const download=document.createElement("a");download.className="download";download.textContent="⇩ تحميل";download.href=path;download.download=file.name;
  actions.append(preview,download);row.append(info,actions);$("lecturesList").appendChild(row);
 });
}
function showPreview(file,path){
 if(!path){toast("مسار الملف غير صحيح");return;}
 $("previewTitle").textContent=file.name;$("pdfFrame").src=path;$("previewDownload").href=path;$("previewDownload").download=file.name;
 $("previewModal").classList.remove("hidden");document.body.style.overflow="hidden";
}
function closePreview(){$("previewModal").classList.add("hidden");$("pdfFrame").src="about:blank";document.body.style.overflow="";}
function filterLectures(){const q=$("lectureSearch").value.trim().toLocaleLowerCase("ar");renderLectures(currentFiles.filter(f=>String(f.name).toLocaleLowerCase("ar").includes(q)));}
function backToSubjects(){closePreview();$("lecturesSection").classList.add("hidden");$("subjectsSection").classList.remove("hidden");$("hero").classList.remove("hidden");document.querySelector(".stats").classList.remove("hidden");}
function updateTotal(){$("filesCount").textContent=SUBJECTS.reduce((n,s)=>n+filesFor(s.id).length,0);}
function encodePath(path){
 if(typeof path!=="string" || !path.trim()) return "";
 // Keep leading slash (GitHub Pages project-site base path) and encode each path segment.
 return path.split("/").map((part,index)=>{
  if(index===0 && part==="") return "";
  try{return encodeURIComponent(decodeURIComponent(part));}
  catch(_){return encodeURIComponent(part);}
 }).join("/");
}
function formatSize(bytes){if(!Number.isFinite(Number(bytes))||Number(bytes)<=0)return "ملف PDF";const units=["B","KB","MB","GB"];let size=Number(bytes),i=0;while(size>=1024&&i<units.length-1){size/=1024;i++;}return size.toFixed(1)+" "+units[i];}
function esc(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));}
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),2800);}
