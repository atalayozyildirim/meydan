"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        element: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback": () => void;
          "error-callback": (code?: string) => void;
        },
      ) => string;
      reset: (widgetId?: string) => void;
    };
    __meydanTurnstileReady?: () => void;
  }
}

const TURNSTILE_SCRIPT_ID = "meydan-turnstile-script";
const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";

type CaptchaConfigResponse = {
  configured?: boolean;
  siteKey?: string;
};

function getEmbeddedTurnstileSiteKey() {
  const configuredSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const forceRealDevKey = process.env.NEXT_PUBLIC_TURNSTILE_USE_REAL_DEV_KEY === "1";
  const localHostnames = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);
  const isLocalHost =
    typeof window !== "undefined" && localHostnames.has(window.location.hostname);
  if ((process.env.NODE_ENV !== "production" || isLocalHost) && !forceRealDevKey) {
    return TURNSTILE_TEST_SITE_KEY;
  }
  return configuredSiteKey;
}

export default function AuthCaptcha({ onToken }: { onToken: (token: string) => void }) {
  const [siteKey, setSiteKey] = useState(() => getEmbeddedTurnstileSiteKey());
  const [configLoaded, setConfigLoaded] = useState(Boolean(siteKey));
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetRef = useRef<string | undefined>(undefined);
  const [ready, setReady] = useState(!siteKey);
  const [errorCode, setErrorCode] = useState("");

  useEffect(() => {
    if (siteKey) return;
    let cancelled = false;
    async function loadRuntimeConfig() {
      try {
        const response = await fetch("/api/auth/captcha", { cache: "no-store" });
        const data = (await response.json().catch(() => null)) as
          | CaptchaConfigResponse
          | null;
        const runtimeSiteKey = data?.siteKey?.trim();
        if (!cancelled && runtimeSiteKey) {
          setSiteKey(runtimeSiteKey);
          setReady(false);
        }
      } finally {
        if (!cancelled) setConfigLoaded(true);
      }
    }
    loadRuntimeConfig();
    return () => {
      cancelled = true;
    };
  }, [siteKey]);

  useEffect(() => {
    if (!siteKey) {
      if (process.env.NODE_ENV !== "production") onToken("dev-captcha-disabled");
      return;
    }
    const activeSiteKey = siteKey;

    function renderWidget() {
      if (!containerRef.current || !window.turnstile || widgetRef.current) return;
      widgetRef.current = window.turnstile.render(containerRef.current, {
        sitekey: activeSiteKey,
        callback: (token) => {
          setErrorCode("");
          setReady(true);
          onToken(token);
        },
        "expired-callback": () => {
          setErrorCode("");
          setReady(false);
          onToken("");
        },
        "error-callback": (code?: string) => {
          setErrorCode(code ?? "turnstile");
          setReady(false);
          onToken("");
        },
      });
    }

    if (window.turnstile) {
      renderWidget();
      return;
    }

    window.__meydanTurnstileReady = renderWidget;
    if (!document.getElementById(TURNSTILE_SCRIPT_ID)) {
      const script = document.createElement("script");
      script.id = TURNSTILE_SCRIPT_ID;
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=__meydanTurnstileReady&render=explicit";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }, [onToken, siteKey]);

  if (!siteKey && !configLoaded) {
    return (
      <div className="auth-captcha">
        <span>Waiting for security verification.</span>
      </div>
    );
  }

  if (!siteKey) {
    return (
      <div className="auth-captcha auth-captcha-error">
        <span>Captcha site key is missing. Set NEXT_PUBLIC_TURNSTILE_SITE_KEY.</span>
      </div>
    );
  }

  return (
    <div className="auth-captcha">
      <div ref={containerRef} />
      {!ready && (
        <span>
          {errorCode === "110200"
            ? "Captcha domain authorization is missing. Check the Cloudflare hostname setting."
            : "Waiting for security verification."}
        </span>
      )}
    </div>
  );
}
