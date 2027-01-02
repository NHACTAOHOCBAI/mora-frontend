import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Props = ComponentProps<typeof Input> & { id: string; confirmation?: boolean };

export function NewPasswordInput({ confirmation, ...props }: Props) {
  const [visible, setVisible] = useState(false);
  const help = !confirmation && !props["aria-invalid"];
  const description = [help && props.id + "-help", props["aria-describedby"]].filter(Boolean).join(" ");
  return <>
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} autoComplete="new-password"
        className="pr-10 text-base sm:text-sm" aria-describedby={description || undefined} />
      <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full w-9"
        disabled={props.disabled} aria-controls={props.id}
        aria-label={`${visible ? "Ẩn" : "Hiện"} ${confirmation ? "mật khẩu xác nhận" : "mật khẩu"}`}
        onClick={() => setVisible(value => !value)}>
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </Button>
    </div>
    {help && <p id={props.id + "-help"} className="text-xs text-muted-foreground">Dùng ít nhất 6 ký tự.</p>}
  </>;
}
