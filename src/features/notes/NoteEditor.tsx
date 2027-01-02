import type { Doc } from "yjs";
import { useEffect, useState, type FormEvent } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import { Bold, Heading2, Link2, List, ListOrdered, Pilcrow, Redo2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";


const starterKit = StarterKit.configure({
  undoRedo: false,
  blockquote: false,
  code: false,
  codeBlock: false,
  horizontalRule: false,
  italic: false,
  strike: false,
  underline: false,
  heading: { levels: [2, 3] },
  link: { openOnClick: "whenNotEditable", defaultProtocol: "https" },
});

function LinkControl({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = url.trim();
    if (!value) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setOpen(false);
      return;
    }
    try {
      const href = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
      if (!["http:", "https:", "mailto:"].includes(href.protocol)) throw new Error("Unsupported link");
      const command = editor.chain().focus();
      const applied = editor.state.selection.empty && !editor.isActive("link")
        ? command.insertContent({ type: "text", text: href.href, marks: [{ type: "link", attrs: { href: href.href } }] }).run()
        : command.extendMarkRange("link").setLink({ href: href.href }).run();
      if (!applied) {
        setError("Không thể chèn liên kết tại vị trí này.");
        return;
      }
      setOpen(false);
    } catch {
      setError("Nhập một địa chỉ web hoặc email hợp lệ.");
    }
  };

  return (
    <Popover open={open} onOpenChange={(next) => {
      if (next) {
        setUrl(editor.getAttributes("link").href ?? "");
        setError("");
      }
      setOpen(next);
    }}>
      <PopoverTrigger aria-label="Chèn liên kết" title="Chèn liên kết" render={<Button variant="ghost" size="icon" />}>
        <Link2 aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent aria-label="Liên kết" side="bottom">
        <form onSubmit={submit} className="space-y-2">
          <label htmlFor="note-link" className="text-sm font-medium">Địa chỉ liên kết</label>
          <Input id="note-link" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://…" />
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            {editor.isActive("link") && (
              <Button type="button" variant="ghost" onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                setOpen(false);
              }}>Gỡ liên kết</Button>
            )}
            <Button type="submit">Áp dụng</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const format = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      heading: current.isActive("heading"),
      bullet: current.isActive("bulletList"),
      ordered: current.isActive("orderedList"),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  });
  const controls = [
    { label: "Văn bản thường", icon: Pilcrow, action: () => editor.chain().focus().setParagraph().run() },
    { label: "Tiêu đề", icon: Heading2, active: format.heading, action: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: "Chữ đậm", icon: Bold, active: format.bold, action: () => editor.chain().focus().toggleBold().run() },
    { label: "Danh sách dấu đầu dòng", icon: List, active: format.bullet, action: () => editor.chain().focus().toggleBulletList().run() },
    { label: "Danh sách đánh số", icon: ListOrdered, active: format.ordered, action: () => editor.chain().focus().toggleOrderedList().run() },
  ];
  return (
    <div role="group" aria-label="Định dạng ghi chú" className="flex shrink-0 flex-wrap items-center gap-0.5 border-b px-2 py-1">
      {controls.map(({ label, icon: Icon, active, action }) => (
        <Button key={label} type="button" variant={active ? "secondary" : "ghost"} size="icon"
          aria-label={label} aria-pressed={active} title={label} onMouseDown={(event) => event.preventDefault()} onClick={action}>
          <Icon aria-hidden="true" />
        </Button>
      ))}
      <LinkControl editor={editor} />
      <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
      <Button type="button" variant="ghost" size="icon" aria-label="Hoàn tác" title="Hoàn tác"
        disabled={!format.canUndo} onClick={() => editor.chain().focus().undo().run()}><Undo2 aria-hidden="true" /></Button>
      <Button type="button" variant="ghost" size="icon" aria-label="Làm lại" title="Làm lại"
        disabled={!format.canRedo} onClick={() => editor.chain().focus().redo().run()}><Redo2 aria-hidden="true" /></Button>
    </div>
  );
}

export function RichNoteEditor({ doc, canWrite, autofocus = false, compact = true, offerCopy = false, onText }: {
  doc: Doc; canWrite: boolean; autofocus?: boolean; compact?: boolean; offerCopy?: boolean; onText?: (value: string) => void;
}) {
  const [invalidContent, setInvalidContent] = useState(false);
  const editable = canWrite && !invalidContent;
  const [copyResult, setCopyResult] = useState("");
  const editor = useEditor({
    extensions: [starterKit, Collaboration.configure({ document: doc })],
    editable,
    onUpdate: ({ editor }) => onText?.(editor.getText()),
    autofocus: autofocus && editable ? "start" : false,
    enableContentCheck: true,
    onContentError: ({ disableCollaboration }) => {
      disableCollaboration();
      setInvalidContent(true);
    },
    editorProps: {
      attributes: {
        "aria-label": onText ? "Nội dung ghi chú mới" : "Nội dung ghi chú",
        class: (compact ? "min-h-14 px-2 py-1.5 " : "min-h-full px-4 py-5 sm:px-7 ") + "break-words leading-relaxed outline-none [&_a]:text-primary [&_a]:underline [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_p+p]:mt-2 [&_ul]:list-disc [&_ul]:pl-6",
      },
    },
  }, [doc]);

  useEffect(() => { editor?.setEditable(editable, false); }, [editor, editable]);

  const shouldOfferCopy = invalidContent || offerCopy;

  return (
    <div className={compact ? "flex max-h-64 min-h-0 flex-col rounded-md border bg-card" : "flex min-h-32 flex-1 flex-col overflow-hidden rounded-xl border bg-card"}>
      {invalidContent && (
        <p role="alert" className="shrink-0 border-b px-3 py-2 text-sm text-destructive">
          Một phần nội dung không tương thích với trình soạn hiện tại. Hãy tải lại trang trước khi tiếp tục sửa.
        </p>
      )}
      {editor && editable && <Toolbar editor={editor} />}
      <EditorContent editor={editor} className="min-h-0 flex-1 overflow-y-auto" />
      {shouldOfferCopy && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t px-3 py-2">
          <Button type="button" variant="outline" size="sm" onClick={async () => {
            try {
              await navigator.clipboard.writeText(editor?.getText() ?? "");
              setCopyResult("Đã sao chép nội dung.");
            } catch {
              setCopyResult("Hãy chọn và sao chép trực tiếp trong ghi chú.");
            }
          }}>Sao chép nội dung</Button>
          <span role="status" className="text-xs text-muted-foreground">{copyResult}</span>
        </div>
      )}
    </div>
  );
}
