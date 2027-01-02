import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { DotPattern } from "@/components/ui/dot-pattern";
import { BorderBeam } from "@/components/ui/border-beam";

type AuthPageCardProps = {
  title: string;
  description: string;
  children: ReactNode;
};

export function AuthPageCard({ title, description, children }: AuthPageCardProps) {
  return (
    <div className="relative flex-1 flex items-center justify-center overflow-hidden px-4 py-6 sm:p-6">
      <DotPattern
        width={24}
        height={24}
        cx={1}
        cy={1}
        cr={1.5}
        className="fill-neutral-300 text-neutral-300 dark:fill-neutral-600/50 dark:text-neutral-600/50 [mask-image:radial-gradient(800px_circle_at_center,white,transparent)]"
        glow={true}
      />

      <Card className="relative z-10 overflow-hidden w-full min-w-0 max-w-md border p-5 sm:p-8 border-border bg-card/90 rounded-2xl">
        <BorderBeam size={300} duration={8} />
        <div className="space-y-2 text-center">
          <h1 className="type-page-title">{title}</h1>
          <p className="type-body text-muted-foreground">
            {description}
          </p>
        </div>
        {children}
      </Card>
    </div>
  );
}
