import { createContext, useContext, type RefObject, type Dispatch, type SetStateAction } from "react";
import type { NoteSourceRequest } from "./notes-api";
export type GuardState = "dirty" | "saving" | "clean";

export interface OpenSource {
  source?: NoteSourceRequest;
  key: string;
  editing: boolean;
  noteId?: number;

}

export const SourceNoteContext = createContext<{
  opened?: OpenSource;
  setOpened: Dispatch<SetStateAction<OpenSource | undefined>>;
  guard: RefObject<GuardState>;
  canLeave: () => boolean;
} | null>(null);

export function useNoteGuard() {
  const context = useContext(SourceNoteContext);
  if (!context) throw new Error("Missing note workspace");
  return context.guard;
}

export function useLeavePdfNote() {
  const context = useContext(SourceNoteContext);
  return (nextId?: number) => {
    const source = context?.opened?.source;
    if (!context || !source || !("documentId" in source) || nextId === source.documentId) return true;
    if (!context.canLeave()) return false;
    context.setOpened(undefined);
    return true;
  };
}
