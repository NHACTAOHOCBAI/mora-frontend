import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { LandingPlans, LibraryPreview, NotesPreview } from "./LearningPreviews";
import { Bookmark, LibraryBig, NotebookPen, Star, Trash2, ZoomIn, ZoomOut, ArrowRight, ArrowUp, BookOpen, BookOpenCheck, Brain, Check, ChevronDown, ChevronLeft, ChevronRight, FileSearch, FileText, Folder, ListChecks, MapPin, MessageSquare, MoreHorizontal, PanelLeft, Pin, RotateCcw, Settings, Upload, Users, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const features = [
  { icon: BookOpen, title: "Đọc PDF", description: "Tìm chương qua mục lục, xem tóm tắt và đánh dấu những trang cần đọc kỹ." },
  { icon: Brain, title: "Flashcard và quiz", description: "Tạo bộ ôn tập từ tài liệu, lật thẻ và làm quiz để tự kiểm tra." },
  { icon: NotebookPen, title: "Ghi chú cộng tác", description: "Vừa đọc PDF vừa ghi lại ý chính cùng bạn học theo thời gian thực." },
  { icon: FileText, title: "Hỏi ngay trên tài liệu", description: "Đặt câu hỏi trên PDF đã chọn và mở trích dẫn để kiểm tra câu trả lời." },
  { icon: LibraryBig, title: "Thư viện cá nhân", description: "Tìm tài liệu các môn, xem lại mục yêu thích và tiếp tục từ trang đang đọc." },
  { icon: UsersRound, title: "Học cùng một chỗ", description: "Mời bạn học vào Space chung để cùng xem tài liệu và trao đổi theo thời gian thực." },
];

const steps = [
  ["Tạo không gian học tập", "Đặt tên theo môn học hoặc đề tài. Bạn có thể học một mình hoặc mời thêm bạn."],
  ["Tải PDF lên", "Chọn giáo trình, slide hoặc đề cương. Khi tài liệu sẵn sàng, chọn nguồn bạn muốn hỏi."],
  ["Đọc, hỏi và ôn lại", "Mở trích dẫn để đối chiếu, ghi lại điều vừa hiểu rồi tạo flashcard hoặc quiz."],
].map(([title, text], i) => [String(i + 1).padStart(2, "0"), title, text]);

const useCases = [
  { number: "01", icon: ListChecks, preview: "study", eyebrow: "Trước kỳ thi", title: "Ôn lại cả học phần từ những gì bạn đã có", description: "Gom slide, giáo trình và đề cương vào một Space. Hỏi lại khái niệm, so sánh các chương và mở nguồn khi cần đọc kỹ hơn." },
  { number: "02", icon: UsersRound, preview: "spaces", eyebrow: "Khi làm nhóm", title: "Để cả nhóm cùng bám vào một bộ tài liệu", description: "Chia sẻ không gian học chung để mọi người cùng nhìn thấy tài liệu, câu hỏi và những nguồn đã được đối chiếu." },
  { number: "03", icon: BookOpenCheck, preview: "pdf", eyebrow: "Khi đọc dài", title: "Tìm đúng đoạn cần hiểu, không chỉ một câu trả lời", description: "Dùng citation như điểm quay lại tài liệu gốc, giúp bạn nối câu trả lời với ngữ cảnh đầy đủ của nó." },
  { number: "04", icon: NotebookPen, preview: "notes", eyebrow: "Khi cùng đọc", title: "Viết ghi chú ngay cạnh trang đang học", description: "Mở PDF và ghi chú song song. Cả nhóm có thể cùng bổ sung ví dụ, sửa cách giải thích và lưu lại ý chính." },
  { number: "05", icon: LibraryBig, preview: "library", eyebrow: "Khi cần xem lại", title: "Trở lại đúng trang đã đánh dấu", description: "Mở Thư viện để tìm tài liệu yêu thích, xem các tệp đọc gần đây hoặc chọn một dấu trang để đọc tiếp." },
] as const;

const faqs = [
  ["Mora có miễn phí không?", "Có. Bạn có thể đăng ký gói Free và bắt đầu với tài liệu của mình. Hạn mức từng gói được hiển thị ở phía trên."],
  ["Mỗi không gian có thể chứa bao nhiêu tài liệu?", "Hạn mức dùng chung theo gói của chủ không gian. Free cho phép 10 PDF, Pro 15 PDF và Team 20 PDF mỗi không gian."],
  ["Làm thế nào để nâng gói?", "Trong Gói sử dụng, chọn gói và gửi yêu cầu. Bạn vẫn dùng gói hiện tại cho đến khi quản trị viên phê duyệt. Chu kỳ mới bắt đầu vào ngày duyệt."],
  ["Điều gì xảy ra với tài liệu khi tôi hạ gói?", "Tài liệu hiện có được giữ nguyên. Nếu không gian đã đầy hoặc vượt hạn mức mới, bạn cần xóa bớt tài liệu hoặc nâng gói trước khi tải thêm."],
  ["Tôi có thể tải tài liệu nào lên?", "Mora hỗ trợ tệp PDF tối đa 15 MB mỗi tệp. Sau khi tải lên, bạn có thể xem trạng thái xử lý bên cạnh tên tài liệu."],
  ["Tôi có thể học một mình hoặc cùng bạn bè không?", "Bạn có thể tạo không gian riêng để tự học hoặc mời bạn bè vào cùng đọc tài liệu, trao đổi và ghi chú."],
  ["Ai có thể xem tài liệu và ghi chú của tôi?", "Tài liệu và ghi chú trong một không gian được chia sẻ với các thành viên có quyền truy cập. Quyền chỉnh sửa phụ thuộc vào vai trò của từng người."],
  ["Làm sao để kiểm tra câu trả lời của AI?", "Mora dựa vào các tài liệu bạn chọn. AI có thể trả lời sai, nên khi có trích dẫn, hãy bấm vào đó để mở đúng trang PDF và đối chiếu với bản gốc."],
  ["Token là gì và được tính cho ai?", "Token là đơn vị đo lượng nội dung AI xử lý và tạo ra. Lượt dùng AI của nhóm được tính vào hạn mức của chủ không gian."],
  ["Hết token thì tôi có thể tiếp tục học không?", "Bạn vẫn có thể đọc tài liệu, ghi chú và ôn các bộ đã tạo. Để tiếp tục dùng AI, chủ không gian có thể chờ kỳ mới hoặc nâng gói."],
];

const reveal = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0 } };

const useMotionAllowed = () => {
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(() => document.visibilityState === "visible");
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return !reduced && visible;
};

/** Trang giới thiệu công khai; mockup có thể được thay bằng ảnh chụp demo đã làm sạch. */
export const LandingPage = () => {
  const { user } = useAuth();
  const startPath = user ? "/app" : "/register?redirect=%2Fapp";
  const startLabel = user ? "Vào không gian học tập" : "Đăng ký miễn phí";
  const shouldReduceMotion = useReducedMotion();
  const transition = shouldReduceMotion ? { duration: 0 } : { duration: 0.65, ease: "easeOut" as const };
  return <div className="min-w-0 overflow-x-clip">
    <section className="landing-panel relative isolate border-b border-border bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,color-mix(in_oklch,var(--primary)_10%,transparent),transparent)] px-5 pb-24 pt-16 sm:px-8 sm:pb-32 sm:pt-24 lg:pb-40 lg:pt-32">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-[34rem] max-w-5xl bg-[radial-gradient(circle_at_50%_30%,color-mix(in_oklch,var(--primary)_9%,transparent),transparent_67%)]" />
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 sm:gap-14 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-16">
        <motion.div initial={shouldReduceMotion ? false : "hidden"} animate="visible" variants={{ visible: { transition: { staggerChildren: shouldReduceMotion ? 0 : 0.12 } } }} className="max-w-2xl">
          <motion.h1 variants={reveal} transition={transition} className="mt-6 text-4xl font-semibold tracking-[-0.045em] text-foreground sm:text-5xl sm:leading-[1.08] lg:text-6xl">Hiểu sâu tài liệu.<br /><span className="text-muted-foreground">Học cùng nhau.</span></motion.h1>
          <motion.p variants={reveal} transition={transition} className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">Hỏi AI về tài liệu PDF, kiểm tra trích dẫn, cùng ghi chú và tạo flashcard hay quiz cho buổi ôn tập.</motion.p>
          <motion.div variants={reveal} transition={transition} className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap"><Button size="lg" className="h-11 px-5" nativeButton={false} role="link" render={<Link to={startPath} />}><span>{startLabel}</span><ArrowRight className="size-4" /></Button><Button size="lg" variant="outline" className="h-11 px-5" nativeButton={false} role="link" render={<a href="#how-it-works" />}>Xem cách hoạt động</Button></motion.div>
          <motion.p variants={reveal} transition={transition} className="mt-4 text-xs leading-5 text-muted-foreground">Không cần thẻ thanh toán · Bắt đầu với tài liệu của chính bạn</motion.p>
        </motion.div>
        <motion.div initial={shouldReduceMotion ? false : { opacity: 0, y: 30, rotate: 1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ ...transition, delay: shouldReduceMotion ? 0 : 0.25 }}><ProductPreview /></motion.div>
      </div>
    </section>

    <section id="features" className="landing-panel scroll-mt-20 px-5 py-24 sm:px-8 sm:py-32 lg:py-40"><div className="mx-auto w-full max-w-7xl"><Reveal><div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Tập trung vào việc học</p><h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Ít tìm kiếm lại. Nhiều thời gian để hiểu hơn.</h2><p className="mt-5 max-w-xl text-sm leading-6 text-muted-foreground">Mora đưa tài liệu, cuộc trao đổi và đường dẫn quay lại nguồn vào cùng một không gian học tập.</p></div></Reveal><motion.div initial={shouldReduceMotion ? false : "hidden"} whileInView="visible" viewport={{ once: true, amount: 0.2 }} variants={{ visible: { transition: { staggerChildren: shouldReduceMotion ? 0 : 0.12 } } }} className="mt-12 grid overflow-hidden rounded-2xl border border-border bg-background md:grid-cols-3">{features.map(({ icon: Icon, title, description }) => <motion.article variants={reveal} transition={transition} key={title} className="border-b border-border bg-background p-7 last:border-b-0 md:[&:nth-last-child(-n+3)]:border-b-0 md:border-r md:[&:nth-child(3n)]:border-r-0 sm:p-9"><span className="flex size-11 items-center justify-center rounded-xl border border-border bg-card"><Icon className="size-5" /></span><h3 className="mt-7 text-lg font-semibold tracking-tight">{title}</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">{description}</p></motion.article>)}</motion.div></div></section>

    <section className="landing-panel border-y border-border bg-muted/35 px-5 py-24 sm:px-8 sm:py-32 lg:py-40"><div className="mx-auto grid w-full max-w-7xl gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20"><Reveal><div className="max-w-md"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Một vòng lặp quen thuộc</p><h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Tài liệu nhiều không có nghĩa là phải học một mình.</h2><p className="mt-5 text-sm leading-6 text-muted-foreground">Khi kiến thức nằm rải rác trong slide, giáo trình và tin nhắn nhóm, việc đầu tiên cần làm là đưa mọi người về cùng một căn cứ.</p></div></Reveal><div className="grid gap-4">{["Mất thời gian tìm lại đoạn đã đọc trong một PDF dài.", "Câu trả lời từ AI nghe hợp lý nhưng chưa biết kiểm tra ở đâu.", "Nhóm trao đổi nhiều nơi, mỗi người hiểu một phiên bản khác nhau."].map((problem, index) => <Reveal key={problem} delay={index * 0.08}><div className="flex gap-4 rounded-2xl border border-border bg-background p-5 sm:p-6"><span className="text-sm font-semibold text-muted-foreground">0{index + 1}</span><p className="text-sm leading-6 text-foreground">{problem}</p></div></Reveal>)}</div></div></section>

    <section id="use-cases" className="landing-panel scroll-mt-20 px-5 py-24 sm:px-8 sm:py-32 lg:py-40"><div className="mx-auto w-full max-w-7xl"><Reveal><div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Dành cho nhịp học thật</p><h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Mora đồng hành ở những lúc nhóm cần rõ ràng nhất.</h2></div></Reveal><div className="mt-14 space-y-16 lg:mt-20 lg:space-y-28">{useCases.map((item, index) => <UseCase key={item.number} item={item} reverse={index % 2 === 1} />)}</div></div></section>

    <section id="how-it-works" className="landing-panel scroll-mt-20 border-y border-border bg-muted/35 px-5 py-24 sm:px-8 sm:py-32 lg:py-40"><div className="mx-auto grid w-full max-w-7xl gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20"><Reveal><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Cách hoạt động</p><h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Từ tài liệu đến buổi học có định hướng.</h2><p className="mt-5 max-w-md text-sm leading-6 text-muted-foreground">Mora được thiết kế xoay quanh tài liệu mà nhóm đang học, thay vì một cuộc trò chuyện AI rời rạc.</p></div></Reveal><ol className="grid gap-4">{steps.map(([number, title, description], index) => <Reveal key={number} delay={index * 0.1}><li className="grid grid-cols-[3rem_1fr] gap-4 rounded-2xl border border-border bg-background p-6 sm:grid-cols-[4.5rem_1fr] sm:p-7"><span className="text-sm font-semibold text-muted-foreground">{number}</span><div><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p></div></li></Reveal>)}</ol></div></section>

    <section id="proof" className="landing-panel scroll-mt-20 px-5 py-24 sm:px-8 sm:py-32 lg:py-40"><div className="mx-auto grid w-full max-w-7xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20"><Reveal><CitationPreview /></Reveal><Reveal delay={0.1}><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Học có kiểm chứng</p><h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Đừng chỉ nhận câu trả lời. Hãy xem nó dựa vào đâu.</h2><p className="mt-5 text-sm leading-6 text-muted-foreground">Khi AI trả lời từ tài liệu đã chọn, Mora hiển thị citation để bạn quay lại đoạn nguồn liên quan. Đây là bước giúp nhóm trao đổi với cùng một căn cứ.</p><ul className="mt-7 space-y-3 text-sm">{["Chọn phạm vi tài liệu trước khi hỏi", "Mở nguồn trích dẫn để đối chiếu", "Khi thiếu căn cứ, cần tiếp tục kiểm tra tài liệu"].map(item => <li key={item} className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0" /><span>{item}</span></li>)}</ul></div></Reveal></div></section>

    <LandingPlans signedIn={!!user} />

    <section id="faq" className="landing-panel scroll-mt-20 border-t border-border bg-muted/35 px-5 py-24 sm:px-8 sm:py-32 lg:py-40"><div className="mx-auto grid w-full max-w-7xl gap-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20"><Reveal><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Câu hỏi thường gặp</p><h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Bắt đầu với những điều quan trọng.</h2><p className="mt-5 max-w-sm text-sm leading-6 text-muted-foreground">Mora hỗ trợ bạn học từ tài liệu tốt hơn, nhưng việc đọc và đánh giá nguồn vẫn luôn là phần của người học.</p></div></Reveal><FaqList /></div></section>

    <section className="border-t border-border bg-foreground px-5 py-20 text-background sm:px-8 sm:py-24"><div className="mx-auto w-full max-w-4xl"><Reveal><div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-background/55">Bắt đầu ngay hôm nay</p><h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Bắt đầu với môn học bạn đang cần giải quyết.</h2><p className="mt-5 text-sm leading-6 text-background/70">Tạo Space, mời nhóm và đưa tài liệu vào đúng một nơi. Mỗi câu hỏi là một cơ hội để quay lại nguồn và hiểu sâu hơn.</p><ul className="mt-7 grid gap-3 text-sm text-background/80 sm:grid-cols-3">{["Tạo Space trong vài giây", "Tải PDF của chính bạn", "Mời nhóm học cùng"].map(item => <li key={item} className="flex items-center gap-2"><span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-background/10"><Check className="size-3" /></span>{item}</li>)}</ul><Button size="lg" className="mt-9 h-11 bg-background px-5 text-foreground hover:bg-background/85" nativeButton={false} role="link" render={<Link to={startPath} />}>{startLabel} <ArrowRight className="size-4" /></Button></div></Reveal></div></section>
  </div>;
};

const Reveal = ({ children, delay = 0 }: { children: ReactNode; delay?: number }) => {
  const shouldReduceMotion = useReducedMotion();
  return <motion.div initial={shouldReduceMotion ? false : "hidden"} whileInView="visible" viewport={{ once: true, amount: 0.18 }} variants={reveal} transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.65, delay, ease: "easeOut" }}>{children}</motion.div>;
};

const UseCase = ({ item, reverse }: { item: typeof useCases[number]; reverse: boolean }) => <div className={`grid items-center gap-8 lg:grid-cols-2 lg:gap-20 ${reverse ? "lg:[&>*:first-child]:order-2" : ""}`}><Reveal><div><div className="flex items-center gap-3"><span className="text-sm font-semibold text-muted-foreground">{item.number}</span><span className="h-px w-10 bg-border" /><span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{item.eyebrow}</span></div><h3 className="mt-6 max-w-lg text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">{item.title}</h3><p className="mt-5 max-w-lg text-sm leading-6 text-muted-foreground">{item.description}</p></div></Reveal><Reveal delay={0.1}><UseCasePreview type={item.preview} /></Reveal></div>;

const UseCasePreview = ({ type }: { type: typeof useCases[number]["preview"] }) => {
  if (type === "notes") return <PreviewFrame label="Ghi chú cạnh PDF"><NotesPreview /></PreviewFrame>;
  if (type === "library") return <PreviewFrame label="Thư viện cá nhân"><LibraryPreview /></PreviewFrame>;
  return type === "study" ? <StudyPreview /> : type === "spaces" ? <SpacesPreview /> : <PdfPreview />;
};

const PreviewFrame = ({ children, label }: { children: ReactNode; label: string }) => <div aria-label={label} className="overflow-hidden rounded-2xl border border-border bg-muted/50 p-2 shadow-sm sm:p-3"><div className="overflow-hidden rounded-xl border border-border bg-card">{children}</div></div>;

const StudyPreview = () => {
  const [flipped, setFlipped] = useState(false);
  const [quiz, setQuiz] = useState(false);
  const [choice, setChoice] = useState<number>();
  const [index, setIndex] = useState(0);
  const cards = [
    ["Vai trò của thực tiễn trong nhận thức là gì?", "Thực tiễn là cơ sở, động lực, mục đích và tiêu chuẩn của nhận thức."],
    ["Thực tiễn có những hình thức cơ bản nào?", "Sản xuất vật chất, hoạt động chính trị – xã hội và thực nghiệm khoa học."],
  ];
  const shouldReduceMotion = useReducedMotion();
  return <PreviewFrame label="Minh hoạ trang ôn tập"><div className="flex items-center justify-between border-b border-border px-3 py-2 text-[10px]"><div className="flex items-center gap-2"><Brain className="size-3.5" /><span className="font-semibold">Ôn tập tài liệu</span></div><span className="rounded-md bg-muted px-2 py-1 text-[9px]">Tạo bộ mới</span></div><div className="p-4 sm:p-5"><p className="text-[10px] text-muted-foreground">← Tất cả bộ học · Triết học Mác–Lênin</p><div className="mt-3 flex items-center gap-2 text-[10px]"><button aria-pressed={!quiz} onClick={() => setQuiz(false)} className="rounded-md border px-2 py-1 aria-pressed:bg-foreground aria-pressed:text-background">Flashcard</button>
    <button aria-pressed={quiz} onClick={() => setQuiz(true)} className="rounded-md border px-2 py-1 aria-pressed:bg-foreground aria-pressed:text-background">Quiz · 1 câu</button>
    <span className="ml-auto text-muted-foreground">{quiz ? "1 / 1" : `${index + 1} / 2`}</span></div><div className="mt-3 h-1 overflow-hidden rounded-full bg-muted"><motion.div initial={shouldReduceMotion ? false : { width: 0 }} whileInView={{ width: quiz || index ? "100%" : "50%" }} viewport={{ once: true }} transition={{ duration: shouldReduceMotion ? 0 : 0.6 }} className="h-full bg-foreground" /></div>{quiz ? <div className="mt-5 grid gap-2 text-xs">
    <p className="font-semibold">Tiêu chuẩn kiểm nghiệm chân lý là gì?</p>
    {["Ý kiến số đông", "Thực tiễn", "Trực giác"].map((answer, i) =>
      <button key={answer} className="rounded-lg border p-2 text-left hover:bg-muted aria-pressed:border-primary" aria-pressed={choice === i} onClick={() => setChoice(i)}>{answer}</button>)}
    <p role="status">{choice == null ? "" : choice === 1 ? "Chính xác!" : "Hãy thử lại nhé."}</p>
  </div> : <><motion.button onClick={() => setFlipped(!flipped)} initial={shouldReduceMotion ? false : { opacity: 0, rotateX: -8, y: 8 }} whileInView={{ opacity: 1, rotateX: 0, y: 0 }} viewport={{ once: true }} transition={{ duration: shouldReduceMotion ? 0 : 0.45, delay: shouldReduceMotion ? 0 : 0.15 }} className="mt-5 flex w-full min-h-36 flex-col items-center justify-center rounded-xl border border-border bg-background p-5 text-center"><p className="text-sm font-medium">{cards[index][flipped ? 1 : 0]}</p><p className="mt-4 text-[10px] text-muted-foreground">Nhấn để lật thẻ</p></motion.button><div className="mt-4 flex items-center justify-between text-[10px]"><button className="inline-flex items-center gap-1 disabled:opacity-40" disabled={!index} onClick={() => { setIndex(0); setFlipped(false); }}><ChevronLeft className="size-3.5" />Trước</button>
    <button className="inline-flex items-center gap-1" onClick={() => setFlipped(!flipped)}><RotateCcw className="size-3.5" />Lật thẻ</button>
    <button className="inline-flex items-center gap-1 disabled:opacity-40" disabled={index === 1} onClick={() => { setIndex(1); setFlipped(false); }}>Sau<ChevronRight className="size-3.5" /></button>
  </div></>}</div></PreviewFrame>;
};

const SpacesPreview = () => <PreviewFrame label="Minh hoạ trang Không gian học tập"><div className="flex items-center justify-between border-b border-border px-3 py-2"><div><p className="text-xs font-semibold">Không gian học tập</p><p className="mt-0.5 text-[9px] text-muted-foreground">Quản lý tài liệu, hỏi Mora và ôn tập cùng nhóm.</p></div><span className="ml-auto mr-2 hidden text-[10px] sm:block">Thư viện</span><span className="rounded-md bg-foreground px-2 py-1 text-[9px] text-background">+ Tạo không gian</span></div><div className="p-3"><div className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5 text-[10px] text-muted-foreground"><FileSearch className="size-3" />Tìm không gian theo tên...<span className="ml-auto">↕ Mới nhất</span></div><div className="mt-3 grid gap-2 sm:grid-cols-2"><SpaceCard name="Triết học" documents="3 tài liệu" members="4 thành viên" featured /><SpaceCard name="Kinh tế vi mô" documents="2 tài liệu" members="3 thành viên" /></div></div></PreviewFrame>;

const SpaceCard = ({ name, documents, members, featured = false }: { name: string; documents: string; members: string; featured?: boolean }) => <motion.div initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.35 }} className={`rounded-xl border border-border p-3 ${featured ? "bg-primary/5" : "bg-background"}`}><div className="flex items-start justify-between"><span className="flex size-7 items-center justify-center rounded-lg bg-muted"><Folder className="size-3.5" /></span>{featured && <span className="text-[9px] font-medium">Tiếp tục học →</span>}</div><p className="mt-3 text-[11px] font-semibold">{name} <span className="font-normal text-muted-foreground">· {featured ? "Chủ nhóm" : "Thành viên"}</span></p><div className="mt-2 flex flex-wrap gap-3 text-[9px] text-muted-foreground"><span className="inline-flex items-center gap-1"><FileText className="size-3" />{documents}</span><span className="inline-flex items-center gap-1"><Users className="size-3" />{members}</span></div></motion.div>;

const PdfPreview = ({ page = "84" }: { page?: string }) => {
  const shouldReduceMotion = useReducedMotion();
  return <PreviewFrame label="Minh hoạ PDF viewer và citation"><div className="flex items-center justify-between border-b border-border px-3 py-2 text-[10px]"><span className="inline-flex items-center gap-1.5 font-medium"><FileText className="size-3.5" />CHƯƠNG 1.pdf</span><span className="text-muted-foreground">Trang {page} / 120</span></div><div className="flex flex-wrap items-center gap-2 border-b px-3 py-2 text-[10px]">Mục lục · Tóm tắt <Star className="ml-auto size-3" /><Bookmark className="size-3" /><ZoomOut className="size-3" />100%<ZoomIn className="size-3" /><RotateCcw className="size-3" /></div><div className="bg-muted/35 p-4 sm:p-5"><div className="mx-auto max-w-[20rem] border border-border bg-background p-4 shadow-sm"><div className="mx-auto h-1.5 w-20 rounded-full bg-muted" /><div className="mt-5 space-y-2"><div className="h-2 rounded-full bg-muted" /><div className="h-2 w-11/12 rounded-full bg-muted" /><motion.div initial={shouldReduceMotion ? false : { opacity: 0, scaleX: 0.85 }} whileInView={{ opacity: 1, scaleX: 1 }} viewport={{ once: true }} transition={{ duration: shouldReduceMotion ? 0 : 0.45 }} className="rounded-sm bg-primary/15 px-1 py-1.5 text-[10px] leading-4 text-foreground">{Number(page) < 20 ? "Chi phí cơ hội là giá trị của phương án tốt nhất bị từ bỏ khi đưa ra lựa chọn." : "Thực tiễn là cơ sở, động lực, mục đích và tiêu chuẩn của nhận thức."}</motion.div><div className="h-2 w-4/5 rounded-full bg-muted" /><div className="h-2 w-10/12 rounded-full bg-muted" /></div><p className="mt-6 text-right text-[9px] text-muted-foreground">{page}</p></div></div><div className="flex items-center justify-between border-t border-border bg-card px-3 py-2 text-[10px]"><span className="inline-flex items-center gap-1 text-muted-foreground"><ChevronLeft className="size-3" />Trang trước</span><span>Trang {page}</span><span className="inline-flex items-center gap-1 text-muted-foreground">Trang sau<ChevronRight className="size-3" /></span></div></PreviewFrame>;
};

const ProductPreview = () => <SpacePreview />;

const SpacePreview = ({ compact = false, prompt = "Vai trò của thực tiễn trong nhận thức là gì?" }: { compact?: boolean; prompt?: string }) => {
  const motionAllowed = useMotionAllowed();
  const container = compact ? "rounded-2xl shadow-sm" : "mx-auto max-w-2xl rounded-2xl shadow-2xl shadow-foreground/10";
  return <div aria-label="Minh hoạ giao diện Space của Mora" className={`@container min-w-0 overflow-hidden border border-border bg-background ${container}`}>
    <div className="flex h-11 items-center border-b border-border bg-card px-3 text-xs">
      <PanelLeft className="mr-2 size-4 text-muted-foreground" />
      <span className="hidden text-muted-foreground sm:inline">Không gian học tập /&nbsp;</span><span className="font-semibold">Triết học</span><Settings className="ml-2 size-3.5 text-muted-foreground" />
      <div className="ml-auto flex h-full items-center gap-2 text-muted-foreground"><span className="hidden items-center gap-1 sm:flex"><MessageSquare className="size-3.5" />Hỏi đáp</span><span className="hidden items-center gap-1 sm:flex"><BookOpen className="size-3.5" />Ôn tập</span><span className="inline-flex items-center gap-1"><NotebookPen className="size-3.5" />Ghi chú <span className="rounded-full bg-muted px-1">1</span></span></div>
    </div>
    <div className={`grid grid-cols-1 bg-muted/50 ${compact ? "min-h-64 @lg:grid-cols-[7.5rem_minmax(0,1fr)]" : "min-h-80 @lg:grid-cols-[10rem_minmax(0,1fr)]"}`}>
      <aside className="hidden border-r border-border bg-card p-2.5 @lg:block"><div className="flex items-center justify-between text-[10px] font-medium"><span>Tài liệu</span><span className="text-muted-foreground">1/10</span></div><div className="mt-3 flex items-center justify-center gap-1 rounded-lg border border-border bg-muted/40 px-1 py-2 text-[10px] font-medium"><Upload className="size-3" />Tải PDF lên</div><p className="mt-2 text-[9px] text-muted-foreground">PDF · tối đa 15 MB</p><div className="mt-5 flex items-start gap-2 rounded-lg p-1.5"><span className="flex size-5 shrink-0 items-center justify-center self-start rounded-md bg-primary/5 text-primary"><FileText className="size-3" /></span><span className="min-w-0 text-[10px]"><span className="block truncate font-medium">CHƯƠNG 1.pdf</span><span className="mt-0.5 block text-muted-foreground">Minh Anh</span></span></div></aside>
      <div className="min-w-0 p-2.5 sm:p-3"><div className="flex h-full flex-col rounded-xl border border-border bg-card"><div className="flex items-center justify-end border-b border-border px-3 py-2 text-[11px] font-semibold"><Pin className="mr-1 size-3" />Đã ghim 0<Trash2 className="ml-2 size-3" /></div><div className="flex-1 space-y-2 overflow-hidden p-3"><div className="flex gap-2"><span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[8px] font-semibold">AN</span><div className="rounded-2xl border border-border bg-muted/60 px-2.5 py-1.5 text-[10px] leading-4">{prompt}</div></div><motion.div initial={motionAllowed ? { opacity: 0, y: 8 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: motionAllowed ? 0.45 : 0, delay: motionAllowed ? (compact ? 0.3 : 0.9) : 0 }} className="ml-3 min-w-0 @lg:ml-7"><p className="mb-1 text-[9px] text-muted-foreground">Trợ lý AI Mora</p><div className="rounded-2xl border border-border px-2.5 py-2 text-[10px] leading-4">Thực tiễn là cơ sở, động lực, mục đích và tiêu chuẩn để kiểm nghiệm tính đúng đắn của nhận thức.<div className="mt-2 flex w-fit flex-wrap gap-1 rounded-md"><CitationChip /><CitationChip page="86" /></div></div></motion.div></div><div className="border-t border-border p-2"><div className="flex items-end gap-2 rounded-lg border border-border px-2 py-1.5"><div className="min-w-0 flex-1"><span className="rounded-md bg-primary/10 px-1.5 py-1 text-[9px] font-medium text-primary">Hỏi Mora</span><span className="ml-2 text-[9px] text-muted-foreground">Trao đổi nhóm · Nguồn: Tất cả tài liệu</span><p className="mt-1 text-[10px] text-muted-foreground">Hỏi về tài liệu triết học...</p></div><ArrowUp className="size-5 rounded-md bg-muted p-1 text-muted-foreground" /></div></div></div></div>
    </div>
  </div>;
};

const CitationChip = ({ page = "84" }: { page?: string }) => {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <button onClick={() => setOpen(true)} className="inline-flex hover:bg-muted max-w-full items-center gap-1 rounded-lg border border-border bg-card px-1.5 py-1 text-[8px] font-semibold"><MapPin className="size-2.5 shrink-0 text-primary" /><span className="truncate">CHƯƠNG 1.pdf · Trang {page}</span></button>
    <DialogContent><DialogTitle>Trích dẫn mẫu · Trang {page}</DialogTitle><PdfPreview page={page} /></DialogContent>
  </Dialog>;
};

const CitationPreview = () => <div aria-label="Minh hoạ citation mở nguồn PDF" className="rounded-2xl border border-border bg-muted/50 p-3 shadow-sm sm:p-5"><div className="rounded-xl border border-border bg-card"><div className="flex items-center justify-end gap-3 border-b border-border px-4 py-3 text-[11px] font-semibold"><span className="inline-flex items-center gap-1"><Pin className="size-3" />Đã ghim 0</span><MoreHorizontal className="size-4" /></div><div className="p-4"><p className="text-[10px] text-muted-foreground">Trợ lý AI Mora</p><div className="mt-1 rounded-2xl border border-border p-3 text-sm leading-6">“Chi phí cơ hội là giá trị của phương án tốt nhất bị từ bỏ khi đưa ra lựa chọn.”</div><div className="mt-2 flex flex-wrap gap-1.5"><CitationChip page="18" /><CitationChip page="19" /></div></div><div className="border-t border-border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-1"><span className="rounded-lg bg-primary/10 px-2 py-1.5 text-[10px] font-medium text-primary">Hỏi Mora</span><span className="rounded-lg px-2 py-1.5 text-[10px] text-muted-foreground">Trao đổi nhóm</span></div><span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"><FileText className="size-3" />Nguồn: Tất cả tài liệu <ChevronDown className="size-3" /></span></div><div className="mt-2 flex items-end gap-2"><p className="min-h-8 flex-1 px-2 text-[11px] leading-8 text-muted-foreground">Bạn muốn hiểu điều gì từ tài liệu?</p><span className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground"><ArrowUp className="size-3.5" /></span></div></div></div></div>;

const FaqList = () => {
  const [open, setOpen] = useState(0);
  const shouldReduceMotion = useReducedMotion();
  return <div className="divide-y divide-border border-y border-border">{faqs.map(([question, answer], index) => { const expanded = index === open; const id = `landing-faq-${index}`; return <div key={question}><button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setOpen(expanded ? -1 : index)} className="flex w-full items-center justify-between gap-5 py-5 text-left text-sm font-semibold sm:py-6"><span>{question}</span><ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} /></button><AnimatePresence initial={false}>{expanded && <motion.div id={id} role="region" aria-label={question} initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }} transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: "easeOut" }} className="overflow-hidden"><p className="max-w-2xl pb-6 text-sm leading-6 text-muted-foreground">{answer}</p></motion.div>}</AnimatePresence></div>; })}</div>;
};
