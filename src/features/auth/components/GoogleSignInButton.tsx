import { useEffect, useEffectEvent, useRef, useState } from "react";

type GoogleIdentity = {
  initialize: (options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }) => void;
  renderButton: (element: HTMLElement, options: {
    theme: "outline";
    size: "large";
    text: "signin_with";
    width: number;
  }) => void;
};

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
let scriptLoad: Promise<GoogleIdentity> | undefined;

function loadGoogleIdentity() {
  scriptLoad ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      const googleWindow = window as Window & { google?: { accounts?: { id?: GoogleIdentity } } };
      const identity = googleWindow.google?.accounts?.id;
      if (identity) resolve(identity);
      else reject(new Error("Google Identity Services is unavailable"));
    };
    script.onerror = () => reject(new Error("Could not load Google Identity Services"));
    document.head.append(script);
  });
  return scriptLoad;
}

export function GoogleSignInButton({ busy, onCredential }: {
  busy: boolean;
  onCredential: (credential: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const receive = useEffectEvent((credential: string) => {
    if (!busy) onCredential(credential);
  });

  useEffect(() => {
    const element = container.current;
    if (!clientId || !element) return;
    let active = true;
    let observer: ResizeObserver | undefined;
    void loadGoogleIdentity().then((identity) => {
      if (!active) return;
      identity.initialize({
        client_id: clientId,
        callback: ({ credential }) => {
          if (active && credential) receive(credential);
        },
      });
      let width = 0;
      function render() {
        if (!element || !active) return;
        const nextWidth = Math.min(400, Math.floor(element.clientWidth));
        if (nextWidth < 1 || nextWidth === width) return;
        width = nextWidth;
        element.replaceChildren();
        identity.renderButton(element, { theme: "outline", size: "large", text: "signin_with", width });
      }
      render();
      observer = new ResizeObserver(render);
      observer.observe(element);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
      observer?.disconnect();
      element.replaceChildren();
    };
  }, []);

  if (!clientId) return null;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center text-sm text-muted-foreground">
        hoặc
      </div>
      {failed ? (
        <p role="status" className="text-center text-sm text-muted-foreground">
          Chưa tải được nút đăng nhập Google. Hãy tải lại trang để thử lại.
        </p>
      ) : (
        <div ref={container} inert={busy} className="flex min-h-10 w-full justify-center" />
      )}
    </div>
  );
}
