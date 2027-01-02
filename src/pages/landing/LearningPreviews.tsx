import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Bookmark, BookOpen, FileText, Folder, Layers, LibraryBig, NotebookPen, Star, Users } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { tabs as libraryTabs } from "@/features/library/library";
import { billingApi } from "@/features/billing/services/billing-api";

const planDetails = {
  FREE: { icon: BookOpen, description: "Bắt đầu với một vài môn học và thử hỏi đáp trên tài liệu của bạn." },
  PRO: { icon: Layers, description: "Học nhiều môn song song, thường xuyên tạo flashcard và luyện quiz." },
  TEAM: { icon: Users, description: "Chia tài liệu theo từng nhóm và cùng ôn tập trong suốt học kỳ." },
};

export function LandingPlans({ signedIn }: { signedIn: boolean }) {
  const reduced = useReducedMotion();
  const plans = useQuery({ queryKey: ["billing-plans"], queryFn: billingApi.plans, retry: false });
  return <section id="plans" className="landing-panel scroll-mt-20 border-t px-5 py-24 sm:px-8 sm:py-32 lg:py-40"><div className="mx-auto w-full max-w-7xl">
    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Gói sử dụng</p>
    <h2 className="mt-4 max-w-2xl text-balance text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Chọn gói phù hợp với cách bạn học.</h2>
    <p className="mt-5 max-w-xl text-sm leading-6 text-muted-foreground">Các không gian bạn sở hữu dùng chung hạn mức AI mỗi tháng, bao gồm cả lượt dùng của thành viên trong nhóm.</p>
    <p className="mt-3 text-sm text-muted-foreground">Gói Pro và Team có hiệu lực sau khi quản trị viên duyệt yêu cầu nâng gói.</p>
    {plans.isPending ? <p role="status" className="mt-6">Đang tải các gói…</p> : plans.isError ? (
      <div className="mt-6 flex flex-wrap items-center gap-3">Chưa tải được các gói.
        <Button variant="outline" onClick={() => void plans.refetch()}>Thử lại</Button>
      </div>
    ) : <>
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {plans.data.map((plan, index) => {
          const { icon: Icon, description } = planDetails[plan.code];
          return (
            <motion.article key={plan.code} initial={reduced ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              transition={{ duration: reduced ? 0 : 0.45, delay: reduced ? 0 : index * 0.1 }}
              className="flex flex-col rounded-2xl border bg-card p-5 text-card-foreground transition-[border-color,box-shadow] hover:border-foreground/25 hover:shadow-sm motion-reduce:transition-none lg:p-7 xl:p-9">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl border bg-card"><Icon className="size-5" /></span>
                <h3 className="text-xl font-semibold tracking-tight">{plan.name}</h3>
              </div>
              <p className="mt-5 flex-1 text-sm leading-6 text-muted-foreground">{description}</p>
              <div className="mt-8 border-t pt-6">
                <p className="text-3xl font-semibold tabular-nums tracking-[-0.035em] lg:text-4xl">{plan.tokenLimit.toLocaleString("vi-VN")}</p>
                <p className="mt-1 text-sm text-muted-foreground">token AI mỗi tháng</p>
                <p className="mt-6 flex items-center gap-2 text-sm"><Folder className="size-4 shrink-0" />{plan.maxOwnedSpaces} không gian học tập</p>
                <p className="mt-2 text-sm">{plan.maxDocumentsPerSpace} PDF mỗi Space · {plan.maxDocumentSizeBytes / 1048576} MB/tệp</p>
              </div>
            </motion.article>
          );
        })}
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button size="lg" className="h-11 px-5" nativeButton={false} render={<Link to={signedIn ? "/plans" : "/register?redirect=%2Fapp"} />}>
          {signedIn ? "Quản lý gói sử dụng" : "Bắt đầu miễn phí"}<ArrowRight />
        </Button>
        {!signedIn && <Button size="lg" variant="outline" className="h-11 px-5" nativeButton={false}
          render={<Link to="/register?redirect=%2Fplans" />}>Khám phá Pro và Team</Button>}
      </div>
    </>}
  </div></section>;
}


export function NotesPreview() {
  return <div className="grid gap-3 bg-muted/30 p-3 text-[10px] sm:grid-cols-2">
    <div className="rounded-lg border bg-card p-3">
      <p className="flex items-center gap-2"><FileText size={13} />CHƯƠNG 1.pdf · Trang 84</p>
      <div className="mt-3 space-y-2 border bg-background p-4 leading-5">
        <h4 className="font-semibold">Thực tiễn và nhận thức</h4>
        <p>Nhận thức bắt nguồn từ những nhu cầu của đời sống.</p>
        <p className="bg-primary/10">Thực tiễn là tiêu chuẩn để kiểm nghiệm chân lý.</p>
      </div>
    </div>
    <div className="flex flex-col rounded-lg border bg-card p-3">
      <p className="flex items-center gap-2 font-semibold"><NotebookPen size={13} />Ghi chú nhóm</p>
      <textarea aria-label="Viết thử ghi chú" className="mt-3 min-h-32 flex-1 resize-none rounded-lg border p-3 leading-5"
        defaultValue={"Ôn thi chương 1\n\n• Vai trò của thực tiễn\n• Ví dụ về thực nghiệm khoa học"} />
      <p className="mt-2 text-muted-foreground">Bản thử chỉ lưu đến khi tải lại trang.</p>
    </div>
  </div>;
}

export function LibraryPreview() {
  const [tab, setTab] = useState("ALL");
  const files = [
    { name: "Kinh tế học.pdf", favorite: true, uploaded: false },
    { name: "Triết học.pdf", favorite: false, uploaded: true },
  ];
  const visible = files.filter(file => tab === "ALL" || (tab === "FAVORITES" ? file.favorite : file.uploaded));
  return <div className="p-4 text-[10px] sm:p-5"><h4 className="flex items-center gap-2 text-sm font-semibold"><LibraryBig size={16} />Thư viện</h4>
          <div className="my-5 flex flex-wrap gap-4 text-muted-foreground">
            {Object.entries(libraryTabs).map(([id, label]) => (
              <button key={id} aria-pressed={id === tab} className="border-b-2 border-transparent pb-1 aria-pressed:border-foreground aria-pressed:text-foreground" onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>
          {tab === "ALL" && <>
            <p className="mt-5 font-medium">Đọc gần đây</p>
            <div className="my-3 flex items-center gap-3 rounded-xl border bg-muted/40 p-4">
              <FileText /><div className="flex-1"><strong>Kinh tế học.pdf</strong><p className="mt-1 text-muted-foreground">Đọc tiếp trang 24</p></div><Star size={16} fill="currentColor" />
            </div>
          </>}
          {tab === "BOOKMARKS" ? ["Chi phí cơ hội", "Ví dụ về lựa chọn", "Quy luật lượng và chất"].map((title, i) =>
            <div key={title} className="flex items-center gap-3 border-t py-3"><Bookmark size={15} />
              <div><strong>{title}</strong><p className="mt-1 text-muted-foreground">{i === 2 ? "Triết học.pdf" : "Kinh tế học.pdf"} · Trang {24 + i}</p></div>
            </div>) : visible.map(file => (
            <div key={file.name} className="flex items-center gap-3 border-t py-4">
              <FileText size={16} />{file.name}{file.favorite && <Star className="ml-auto" size={14} fill="currentColor" />}
            </div>
          ))}
        </div>;
}
