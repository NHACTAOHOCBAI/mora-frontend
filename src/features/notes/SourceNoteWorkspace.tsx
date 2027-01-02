import { useRef, useState, type ReactNode } from "react";
import { useBlocker, useBeforeUnload, useParams } from "react-router-dom";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { SourceNoteContext, type OpenSource } from "./source-note-context";
import type { GuardState } from "./source-note-context";

function Session({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState<OpenSource>();
  const guard = useRef<GuardState>("clean");
  function canLeave() {
    if (guard.current === "saving") return false;
    return guard.current === "clean" || window.confirm("Bỏ thay đổi chưa lưu trong ghi chú?");
  }
  useBlocker(() => !canLeave());
  useBeforeUnload(event => {
    if (guard.current !== "clean") {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  return <SourceNoteContext.Provider value={{ opened, setOpened, guard, canLeave }}>{children}</SourceNoteContext.Provider>;
}

export function SourceNoteWorkspace({ children }: { children: ReactNode }) {
  const { spaceId } = useParams();
  const { user } = useAuth();
  return <Session key={`${user?.id}:${spaceId}`}>{children}</Session>;
}
