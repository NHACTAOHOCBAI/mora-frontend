import {useState} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useMutation} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {toast} from "sonner";
import {apiClient} from "@/services/api-client";
import {useOnboarding} from "./useOnboarding";

const labels=["Tạo hoặc tham gia Space","Mở tài liệu PDF","Đặt câu hỏi cho Mora","Xem trang trích dẫn"];
export function Guide({spaces,create}:{spaces:{id:number;name:string;currentUserRole?:string}[];create:()=>void}){
  const {data,action}=useOnboarding();
  const [choice,setChoice]=useState(0);
  if(!data || data.status!=="ACTIVE") return null;
  const count=labels.filter((_,i)=>data.steps & (1<<i)).length;
  const id=spaces.find(s=>s.id===choice)?.id ?? spaces[0]?.id;
  return <section aria-label="Bắt đầu với Mora" className="space-y-3 rounded-2xl border bg-card p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="type-section-title">{count===4?"Bạn đã hoàn thành hướng dẫn":"Bắt đầu với Mora"}</h2>
    <Button variant="ghost" onClick={()=>action.mutate(data.collapsed?"expand":"collapse")}>{count}/4 · {data.collapsed?"Mở rộng":"Thu gọn"}</Button></div>
    {!data.collapsed && <><progress className="h-2 w-full accent-primary" aria-label="Tiến độ" value={count} max={4}/>
    <ul className="space-y-1">{labels.map((label,i)=><li key={label}>{data.steps & (1<<i)?"✓":"○"} {label}</li>)}</ul>
    <div className="flex flex-wrap items-center gap-2">
    {spaces.length>1 && <select className="rounded-lg border bg-background p-2" aria-label="Chọn Space" value={id} onChange={e=>setChoice(Number(e.target.value))}>{spaces.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>}
    {id?<Button render={<Link to={`/space/${id}`}/>}>{count===4?"Khám phá Space":"Tiếp tục trong Space"}</Button>:<Button onClick={create}>Tạo Space</Button>}
    {count===4 && id && <Link to={`/space/${id}?view=study`} className="underline">Tạo bộ ôn tập</Link>}
    {count===4 && spaces.find(s=>s.id===id)?.currentUserRole==="OWNER" && <Link to={`/space/${id}/settings`} className="underline">Mời bạn học</Link>}
    {count===4 && <Link to="/library" className="underline">Mở thư viện</Link>}
    <Button variant="ghost" onClick={()=>action.mutate(count===4?"hide":"skip")}>{count===4?"Đóng":"Bỏ qua"}</Button></div></>}
  </section>
}
export function HelpGuide(){
  const {data,action}=useOnboarding();
  const navigate=useNavigate();
  if(!data)return null;
  return <Button className="my-4" variant="outline" onClick={()=>action.mutate("open",{onSuccess:()=>navigate("/app")})}>Mở lại hướng dẫn làm quen</Button>
}
export function SpaceGuide({id,canUpload,ready,open,ask,refresh}:{id:number;canUpload:boolean;ready:boolean;open:()=>void;ask:()=>void;refresh:()=>void}){
 const {data}=useOnboarding();
 const sample=useMutation({mutationFn:()=>apiClient.post("/spaces/"+id+"/documents/sample"),onSuccess:()=>{refresh();toast.success("Đã chọn tài liệu mẫu. Mở tài liệu khi sẵn sàng.")},onError:e=>toast.error(e.message)});
 if(!data || data.status!=="ACTIVE" || data.steps===15 || data.collapsed)return null;
 return <aside className="flex shrink-0 flex-wrap items-center gap-2 bg-muted px-4 py-2 text-sm">
 {!(data.steps&2)? ready?<Button variant="ghost" onClick={open}>Mở PDF để bắt đầu</Button>:<span>{canUpload?"Tải PDF ở mục Tài liệu hoặc dùng PDF mẫu.":"Chọn Space có PDF sẵn sàng hoặc nhờ chủ Space thêm tài liệu."}</span>
 :!(data.steps&4)&&ready?<Button variant="ghost" onClick={ask}>Thử câu hỏi về PDF</Button>:<span>Chọn trích dẫn trong câu trả lời của Mora để xem trang gốc.</span>}
 {canUpload && !(data.steps&2) && <Button variant="outline" disabled={sample.isPending} onClick={()=>{if(window.confirm("Thêm PDF mẫu 5 trang vào Space này? Các thành viên có thể xem tài liệu. Việc xử lý và hỏi AI có thể dùng hạn mức của chủ Space."))sample.mutate()}}>Dùng PDF mẫu</Button>}
 </aside>
}
