import { CitationChip } from "@/components/CitationChip";
import { useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Brain,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popconfirm } from "@/components/ui/popconfirm";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useCreateStudySet,
  useDeleteStudySet,
  useGradeQuiz,
  useStudySets,
} from "../hooks/useStudySets";
import type { QuizGrade, StudySet } from "../services/study-api";
import type { DocumentResponse } from "@/features/chat/services/document-api";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/api-error";
import { SpaceViewFrame } from "@/components/shared/SpaceViewFrame";

export function StudySetPanel({
  spaceId,
  documents,
  onCitation,
}: {
  spaceId: number;
  documents: DocumentResponse[];
  onCitation: (page: number, docId: number) => void;
}) {
  const [open, setOpen] = useState(false),
    [localSet, setActive] = useState<StudySet | null>(null),
    [selected, setSelected] = useState<number[]>([]),
    [count, setCount] = useState(10);
  const {
    data: sets = [],
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useStudySets(spaceId);
  const [params, setParams] = useSearchParams();
  const target = params.get("studySetId");
  const active = target ? sets.find(set => set.id === Number(target)) : localSet;
  useEffect(() => {
    if (target && !active && !isFetching && !isError) {
      toast.error("Bộ ôn tập không còn khả dụng.");
      setParams({ view: "study" }, { replace: true });
    }
  }, [target, active, isFetching, isError, setParams]);
  const create = useCreateStudySet(),
    remove = useDeleteStudySet();
  const ready = documents.filter((d) => d.status === "READY");
  const start = () => {
    const documentIds = selected.filter((id) =>
      ready.some((doc) => doc.id === id),
    );
    if (!documentIds.length) {
      toast.error("Chọn ít nhất một tài liệu đã sẵn sàng");
      return;
    }
    create.mutate(
      { spaceId, documentIds, cardCount: count },
      {
        onSuccess: (s) => {
          setOpen(false);
          setActive(s);
          toast.success("Đã tạo bộ ôn tập");
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };
  if (active)
    return (
      <StudySession
        key={active.id}
        set={active}
        onBack={() => {
          setActive(null);
          if (target) setParams({ view: "study" }, { replace: true });
        }}
        onCitation={onCitation}
      />
    );
  return (
    <SpaceViewFrame
      className="max-w-none @3xl:p-6"
      title="Ôn tập tài liệu"
      description="Flashcard và quiz dùng chung trong không gian học tập."
      icon={Brain}
      actions={<Button onClick={() => setOpen(true)} className="gap-2">
          <Sparkles className="w-4 h-4" />
          Tạo bộ mới
        </Button>}
    >
      {isLoading ? (
        <Loader2 className="animate-spin mx-auto mt-12 text-primary" />
      ) : isError ? (
        <div
          role="alert"
          className="rounded-xl border border-border p-8 text-center space-y-3"
        >
          <p className="text-sm text-muted-foreground">
            Không tải được bộ ôn tập. Vui lòng thử lại.
          </p>
          <Button variant="outline" onClick={() => void refetch()}>
            Thử lại
          </Button>
        </div>
      ) : sets.length === 0 ? (
        <div className="text-center border border-dashed rounded-xl p-10 text-sm text-muted-foreground">
          Chưa có bộ ôn tập. Chọn PDF đã xử lý để bắt đầu.
        </div>
      ) : (
        <div className="grid gap-3 @xl:grid-cols-2">
          {sets.map((s) => (
            <div key={s.id} className="border bg-card rounded-xl p-4 space-y-3">
              <div>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="type-meta text-muted-foreground mt-1">
                  {s.flashcards.length} thẻ · {s.quizQuestions.length} câu quiz
                  · {s.createdByName || "Thành viên"}
                </p>
              </div>
              <div className="flex justify-between">
                <Button size="sm" onClick={() => setActive(s)}>
                  <BookOpen className="w-3.5 h-3.5 mr-1" />
                  Ôn tập
                </Button>
                <Popconfirm
                  title="Xóa bộ ôn tập?"
                  description="Flashcard và câu hỏi quiz trong bộ này sẽ bị xóa vĩnh viễn."
                  confirmLabel="Xóa bộ"
                  onConfirm={async () => {
                    await remove.mutateAsync(s.id);
                    toast.success("Đã xóa bộ ôn tập");
                  }}
                  trigger={<Button size="icon" variant="ghost" aria-label={`Xóa ${s.title}`}><Trash2 className="w-4 h-4 text-destructive" /></Button>}
                />
              </div>
            </div>
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tạo bộ ôn tập bằng AI</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Chọn tài liệu đã sẵn sàng. AI sẽ tạo flashcard có nguồn và 5 câu
              trắc nghiệm.
            </p>
            <div className="space-y-2 max-h-48 overflow-auto">
              {ready.map((d) => (
                <label key={d.id} className="flex gap-2 items-center text-sm">
                  <Checkbox
                    checked={selected.includes(d.id)}
                    onCheckedChange={() =>
                      setSelected((x) =>
                        x.includes(d.id)
                          ? x.filter((i) => i !== d.id)
                          : [...x, d.id],
                      )
                    }
                  />
                  {d.name}
                </label>
              ))}
              {!ready.length && (
                <p className="text-sm text-destructive">
                  Chưa có PDF nào ở trạng thái sẵn sàng.
                </p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium mb-2">Số flashcard</p>
              <div className="flex flex-wrap gap-2">
                {[5, 10, 15].map((n) => (
                  <Button
                    key={n}
                    variant={count === n ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCount(n)}
                  >
                    {n}
                  </Button>
                ))}
              </div>
            </div>
            <Button
              className="w-full"
              disabled={create.isPending || !ready.length}
              onClick={start}
            >
              {create.isPending && (
                <Loader2 className="animate-spin w-4 h-4 mr-2" />
              )}
              {create.isPending ? "Đang tạo..." : "Tạo bộ ôn tập"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </SpaceViewFrame>
  );
}

function shuffleQuizOptions(questions: StudySet["quizQuestions"]) {
  return questions.map((question) => {
    const options = question.options.map((label, originalIndex) => ({ label, originalIndex }));
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    return { ...question, options };
  });
}

function StudySession({
  set,
  onBack,
  onCitation,
}: {
  set: StudySet;
  onBack: () => void;
  onCitation: (p: number, d: number) => void;
}) {
  const [tab, setTab] = useState<"cards" | "quiz">("cards"),
    [i, setI] = useState(0),
    [flipped, setFlipped] = useState(false),
    [answers, setAnswers] = useState<Record<number, number>>({}),
    [grade, setGrade] = useState<QuizGrade | null>(null);
  const grading = useGradeQuiz();
  const [quizQuestions, setQuizQuestions] = useState(() => shuffleQuizOptions(set.quizQuestions));
  const card = set.flashcards[i];
  const submit = () =>
    grading.mutate(
      {
        id: set.id,
        answers: Object.entries(answers).map(
          ([questionId, selectedOptionIndex]) => ({
            questionId: Number(questionId),
            selectedOptionIndex,
          }),
        ),
      },
      { onSuccess: setGrade, onError: (e) => toast.error(getErrorMessage(e)) },
    );
  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-5 py-6 md:px-10 md:py-10">
      <div className="w-full space-y-6">
        <Button
          variant="ghost"
          className="text-muted-foreground -ml-3"
          onClick={onBack}
        >
          <ChevronLeft className="size-4" />
          Tất cả bộ học
        </Button>
        <h2 className="type-page-title break-words">{set.title}</h2>
        <div className="flex flex-wrap gap-2" aria-label="Hình thức ôn tập">
          <Button
            variant={tab === "cards" ? "default" : "outline"}
            aria-pressed={tab === "cards"}
            onClick={() => setTab("cards")}
          >
            Flashcard
          </Button>
          <Button
            variant={tab === "quiz" ? "default" : "outline"}
            aria-pressed={tab === "quiz"}
            onClick={() => setTab("quiz")}
          >
            Quiz · {set.quizQuestions.length} câu
          </Button>
        </div>
        {tab === "cards" ? (
          card ? (
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-sm text-muted-foreground mb-4">
                  <span>{flipped ? "Đáp án" : "Câu hỏi"}</span>
                  <span>
                    {i + 1} / {set.flashcards.length}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Tiến độ flashcard"
                  aria-valuenow={i + 1}
                  aria-valuemin={0}
                  aria-valuemax={set.flashcards.length}
                  className="h-1 bg-muted overflow-hidden"
                >
                  <div
                    className="h-full bg-primary transition-all"
                    style={{
                      width: `${((i + 1) / set.flashcards.length) * 100}%`,
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                aria-label="Lật thẻ"
                aria-describedby="active-flashcard-content"
                aria-pressed={flipped}
                className="w-full overflow-x-clip rounded-3xl [perspective:1200px] focus-visible:outline-2 focus-visible:outline-ring"
                onClick={() => setFlipped((previous) => !previous)}
              >
                <span
                  key={card.id}
                  className={`grid [transform-style:preserve-3d] transition-transform duration-[350ms] ease-in-out motion-reduce:transition-none ${flipped ? "[transform:rotateY(180deg)]" : ""}`}
                >
                  {[false, true].map((isAnswer) => (
                    <span
                      key={String(isAnswer)}
                      aria-hidden={flipped !== isAnswer}
                      className={`[grid-area:1/1] [backface-visibility:hidden] min-w-0 min-h-56 @xl:min-h-80 p-4 @xl:p-10 rounded-3xl border flex flex-col items-center justify-center gap-9 text-center ${isAnswer
                        ? "[transform:rotateY(180deg)] border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-50"
                        : "border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-50"}`}
                    >
                      <span
                        id={flipped === isAnswer ? "active-flashcard-content" : undefined}
                        className="w-full text-xl md:text-2xl whitespace-pre-wrap [overflow-wrap:anywhere]"
                      >
                        {isAnswer ? card.back : card.front}
                      </span>
                      <span className="text-xs opacity-80">Nhấn để lật thẻ</span>
                    </span>
                  ))}
                </span>
              </button>
              <div className="flex flex-wrap justify-between items-center gap-2 -mt-2">
                <Button
                  variant="outline"
                  disabled={i === 0}
                  onClick={() => {
                    setI(i - 1);
                    setFlipped(false);
                  }}
                >
                  <ChevronLeft className="size-4" />
                  Trước
                </Button>
                <Button variant="ghost" onClick={() => setFlipped(!flipped)}>
                  <RotateCcw className="size-4" />
                  Lật thẻ
                </Button>
                <Button
                  variant="outline"
                  disabled={i === set.flashcards.length - 1}
                  onClick={() => {
                    setI(i + 1);
                    setFlipped(false);
                  }}
                >
                  Sau
                  <ChevronRight className="size-4" />
                </Button>
              </div>
              <CitationChip
                    {...card.citation}
                    onClick={() => onCitation(card.citation.pageNumber, card.citation.documentId)}
                  />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-10">
              Bộ học này chưa có flashcard.
            </p>
          )
        ) : (
          <div className="space-y-5">
            {!set.quizQuestions.length && (
              <p className="text-sm text-muted-foreground">
                Bộ học này chưa có câu quiz.
              </p>
            )}
            {quizQuestions.map((q, idx) => {
              const r = grade?.results.find((x) => x.questionId === q.id);
              return (
                <div
                  key={q.id}
                  className="border rounded-xl bg-card p-4 space-y-3"
                >
                  <p className="font-medium">
                    {idx + 1}. {q.question}
                  </p>
                  {q.options.map(({ label, originalIndex }, position) => (
                    <button
                      key={originalIndex}
                      disabled={!!grade || grading.isPending}
                      onClick={() => setAnswers((a) => ({ ...a, [q.id]: originalIndex }))}
                      className={`block w-full text-left text-sm border rounded-lg p-3 ${answers[q.id] === originalIndex ? "border-primary bg-primary/5" : ""} ${r?.correctOptionIndex === originalIndex ? "border-green-500 bg-green-50 dark:bg-green-950/20" : ""}`}
                    >
                      {String.fromCharCode(65 + position)}. {label}
                    </button>
                  ))}
                  {r && (
                    <div className="text-sm">
                      <p
                        className={
                          r.correct ? "text-green-600" : "text-destructive"
                        }
                      >
                        {r.correct ? (
                          <>
                            <CheckCircle2 className="inline w-4 h-4" /> Chính
                            xác
                          </>
                        ) : (
                          "Chưa đúng"
                        )}
                      </p>
                      <p className="text-muted-foreground mt-1">
                        {r.explanation}
                      </p>
                    </div>
                  )}
                  <CitationChip
                    {...q.citation}
                    onClick={() => onCitation(q.citation.pageNumber, q.citation.documentId)}
                  />
                </div>
              );
            })}
            {grade ? (
              <div className="rounded-xl bg-primary/10 p-4 font-semibold">
                Kết quả: {grade.score}/{grade.total}
                <Button
                  className="ml-3"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setGrade(null);
                    setAnswers({});
                    setQuizQuestions(shuffleQuizOptions(set.quizQuestions));
                  }}
                >
                  <RotateCcw className="w-3 h-3 mr-1" />
                  Làm lại
                </Button>
              </div>
            ) : (
              <Button
                className="w-full"
                disabled={
                  grading.isPending ||
                  !set.quizQuestions.length ||
                  Object.keys(answers).length !== set.quizQuestions.length
                }
                onClick={submit}
              >
                {grading.isPending ? "Đang chấm..." : "Nộp bài"}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
