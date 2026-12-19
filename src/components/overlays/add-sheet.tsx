"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addMemory, familyStatus } from "@/app/actions";
import { CLOUD_NAME, FOLDER } from "@/lib/cloudinary";
import type { Memory } from "@/lib/types";
import s from "./overlays.module.css";

const MAX_IMAGE = 10 * 1024 * 1024; // Cloudinary free plan: 10 MB per image
const MAX_VIDEO = 100 * 1024 * 1024;

type Step = "loading" | "off" | "passcode" | "form" | "uploading";

type Props = {
  open: boolean;
  afterId: string | null | undefined;
  onClose: () => void;
  onAdded: (memory: Memory, afterId: string | null | undefined) => void;
};

/** Reads a picked file's pixel size (image or first video frame) without uploading it. */
function measure(file: File): Promise<{ w: number; h: number; url: string }> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    if (file.type.startsWith("video/")) {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => resolve({ w: v.videoWidth || 1080, h: v.videoHeight || 1920, url });
      v.onerror = reject;
      v.src = url;
    } else {
      const i = new Image();
      i.onload = () => resolve({ w: i.naturalWidth, h: i.naturalHeight, url });
      i.onerror = reject;
      i.src = url;
    }
  });
}

/**
 * Add a memory (BRIEF.md §5, §8): family word once per device → pick a photo or video, caption,
 * who it's from, optional year → signed upload to Cloudinary with progress → saved and carved
 * into the next niche ahead of the ball.
 */
export function AddSheet({ open, afterId, onClose, onAdded }: Props) {
  const [step, setStep] = useState<Step>("loading");
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ w: number; h: number; url: string } | null>(null);
  const [progress, setProgress] = useState(0);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    let live = true;
    familyStatus()
      .then((st) => live && setStep(!st.uploads ? "off" : st.family ? "form" : "passcode"))
      .catch(() => live && setStep("off"));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", esc);
    return () => {
      live = false;
      window.removeEventListener("keydown", esc);
    };
    // close() is stable enough for an Escape listener
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (step === "passcode" || step === "form") window.setTimeout(() => firstField.current?.focus(), 250);
  }, [step]);

  function reset() {
    if (preview) URL.revokeObjectURL(preview.url);
    setFile(null);
    setPreview(null);
    setProgress(0);
    setError(null);
  }

  function close() {
    xhr.current?.abort();
    reset();
    setStep("loading");
    onClose();
  }

  async function submitPasscode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const passcode = String(new FormData(e.currentTarget).get("passcode") ?? "");
    const res = await fetch("/api/passcode", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ passcode }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (res?.ok && data?.ok) setStep("form");
    else setError(data?.error ?? "Couldn't check that just now. Try again.");
  }

  async function pick(f: File | undefined) {
    setError(null);
    if (!f) return;
    const isVideo = f.type.startsWith("video/");
    if (!isVideo && !f.type.startsWith("image/")) return setError("Pick a photo or a video.");
    if (f.size > (isVideo ? MAX_VIDEO : MAX_IMAGE)) return setError(isVideo ? "Videos can be up to 100 MB." : "Photos can be up to 10 MB.");
    try {
      if (preview) URL.revokeObjectURL(preview.url);
      setPreview(await measure(f));
      setFile(f);
    } catch {
      setError("That file couldn't be read. Try another one.");
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file || !preview) return setError("Pick a photo or a video first.");
    const form = new FormData(e.currentTarget);
    const caption = String(form.get("caption") ?? "").trim();
    const from = String(form.get("from") ?? "").trim();
    const yearRaw = String(form.get("year") ?? "").trim();
    const year = yearRaw ? Number(yearRaw) : undefined;
    if (year !== undefined && (!Number.isInteger(year) || year < 1900 || year > 2100)) return setError("The year should look like 1998.");

    setStep("uploading");
    setError(null);
    try {
      const type = file.type.startsWith("video/") ? "video" : "image";
      const timestamp = Math.round(Date.now() / 1000);
      const paramsToSign = { timestamp: String(timestamp), folder: FOLDER.memories };
      const sig = await fetch("/api/sign-cloudinary-params", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ paramsToSign }),
      });
      if (!sig.ok) throw new Error(sig.status === 401 ? "Enter the family word first." : "Uploads aren't available right now.");
      const { signature } = (await sig.json()) as { signature: string };

      const body = new FormData();
      body.append("file", file);
      body.append("api_key", process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY ?? "");
      body.append("timestamp", String(timestamp));
      body.append("folder", FOLDER.memories);
      body.append("signature", signature);

      const uploaded = await new Promise<{ public_id: string; width?: number; height?: number }>((resolve, reject) => {
        const x = new XMLHttpRequest();
        xhr.current = x;
        x.open("POST", `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${type}/upload`);
        x.upload.onprogress = (ev) => ev.lengthComputable && setProgress(ev.loaded / ev.total);
        x.onload = () => (x.status < 300 ? resolve(JSON.parse(x.responseText)) : reject(new Error("The upload didn't go through. Try again.")));
        x.onerror = () => reject(new Error("The connection dropped. Try again."));
        x.onabort = () => reject(new Error("aborted"));
        x.send(body);
      });

      const res = await addMemory({
        type,
        publicId: uploaded.public_id,
        width: uploaded.width ?? preview.w,
        height: uploaded.height ?? preview.h,
        caption,
        from,
        year,
        afterId,
      });
      if (!res.ok) throw new Error(res.error);
      reset();
      setStep("loading");
      onAdded(res.memory, afterId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      if (msg === "aborted") return;
      setError(msg);
      setStep("form");
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="backdrop"
            className={s.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            onClick={() => step !== "uploading" && close()}
          />
          <motion.div
            key="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-title`}
            className={s.sheet}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%", transition: { duration: 0.24, ease: [0.32, 0.72, 0, 1] } }}
            transition={{ duration: 0.42, ease: [0.32, 0.72, 0, 1] }}
            data-lenis-prevent
          >
            <div className={s.grabber} aria-hidden />
            <h2 id={`${id}-title`}>Add a memory</h2>

            {step === "loading" && <p className={s.lede}>One moment…</p>}

            {step === "off" && (
              <>
                <p className={s.lede}>Adding memories isn&apos;t switched on yet. Ask Ian to finish setting it up.</p>
                <div className={s.actions}>
                  <button type="button" className={s.btn} onClick={close}>
                    Close
                  </button>
                </div>
              </>
            )}

            {step === "passcode" && (
              <form onSubmit={submitPasscode}>
                <p className={s.lede}>Type the family word. This phone will remember it.</p>
                <div className={s.field}>
                  <label htmlFor={`${id}-pass`}>Family word</label>
                  <input ref={firstField} id={`${id}-pass`} name="passcode" autoComplete="off" autoCapitalize="none" required maxLength={64} />
                </div>
                {error && (
                  <p className={s.error} role="alert">
                    {error}
                  </p>
                )}
                <div className={s.actions}>
                  <button type="button" className={s.btn} onClick={close}>
                    Cancel
                  </button>
                  <button type="submit" className={s.go}>
                    Continue
                  </button>
                </div>
              </form>
            )}

            {(step === "form" || step === "uploading") && (
              <form onSubmit={submit}>
                <p className={s.lede}>It goes on the wall in the next niche, for everyone to see.</p>
                <label className={s.picker}>
                  <input
                    ref={firstField}
                    type="file"
                    accept="image/*,video/*"
                    aria-label="Choose a photo or video"
                    onChange={(e) => pick(e.target.files?.[0])}
                    disabled={step === "uploading"}
                  />
                  {preview && file?.type.startsWith("video/") && <video className={s.preview} src={preview.url} muted playsInline />}
                  {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                  {preview && !file?.type.startsWith("video/") && <img className={s.preview} src={preview.url} alt="" />}
                  {!preview && <span>Choose a photo or video</span>}
                </label>
                <div className={s.field}>
                  <label htmlFor={`${id}-cap`}>Caption</label>
                  <input id={`${id}-cap`} name="caption" maxLength={80} placeholder="A few words" disabled={step === "uploading"} />
                </div>
                <div className={s.row}>
                  <div className={s.field}>
                    <label htmlFor={`${id}-from`}>From</label>
                    <input id={`${id}-from`} name="from" maxLength={40} autoComplete="given-name" placeholder="Your name" disabled={step === "uploading"} />
                  </div>
                  <div className={s.field}>
                    <label htmlFor={`${id}-year`}>Year</label>
                    <input id={`${id}-year`} name="year" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder="2008" disabled={step === "uploading"} />
                  </div>
                </div>
                {step === "uploading" && (
                  <div className={s.progress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Uploading">
                    <span style={{ transform: `scaleX(${progress})` }} />
                  </div>
                )}
                {error && (
                  <p className={s.error} role="alert">
                    {error}
                  </p>
                )}
                <div className={s.actions}>
                  <button type="button" className={s.btn} onClick={close}>
                    Cancel
                  </button>
                  <button type="submit" className={s.go} disabled={step === "uploading" || !file}>
                    {step === "uploading" ? (progress < 1 ? `Uploading ${Math.round(progress * 100)}%` : "Carving it in…") : "Add to the wall"}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
