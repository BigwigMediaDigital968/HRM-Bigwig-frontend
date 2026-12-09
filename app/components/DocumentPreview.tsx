"use client";

import { useEffect, useState } from "react";
import { Download, ExternalLink, FileText, ImageOff, Upload } from "lucide-react";
import { toast } from "react-toastify";

// PDFs are stored on Cloudinary as "raw" files: no extension, served as a
// download, and an <img> can't show them. So they are fetched and shown from a
// local copy typed as a PDF.
export const isPdfUrl = (url?: string) => !!url && (/\/raw\/upload\//.test(url) || /\.pdf($|\?)/i.test(url));

const extensionOf = (url: string) => (isPdfUrl(url) ? "pdf" : url.match(/\.(jpe?g|png|webp)($|\?)/i)?.[1] || "jpg");

const fetchBlob = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  const buf = await res.arrayBuffer();
  return new Blob([buf], { type: isPdfUrl(url) ? "application/pdf" : res.headers.get("content-type") || "image/jpeg" });
};

// Open a PDF in a new tab. The tab is opened first so popup blockers allow it.
export async function openPdf(url: string) {
  const tab = window.open("", "_blank");
  try {
    const objectUrl = URL.createObjectURL(await fetchBlob(url));
    if (tab) tab.location.href = objectUrl;
    else window.location.href = objectUrl;
  } catch {
    tab?.close();
    toast.error("Couldn't open the document");
  }
}

// Save with a readable name and the right extension
export async function downloadDocument(url: string, name: string) {
  try {
    const objectUrl = URL.createObjectURL(await fetchBlob(url));
    const a = Object.assign(document.createElement("a"), { href: objectUrl, download: `${name}.${extensionOf(url)}` });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
  } catch {
    toast.error("Couldn't download the document");
  }
}

// A local copy of a PDF the browser can show inline
function usePdfPreview(url: string) {
  const [state, setState] = useState<{ src?: string; failed?: boolean }>({});
  useEffect(() => {
    let objectUrl: string | undefined;
    let cancelled = false;
    fetchBlob(url)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setState({ src: objectUrl });
      })
      .catch(() => !cancelled && setState({ failed: true }));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);
  return state;
}

function PdfPreview({ url, label }: { url: string; label: string }) {
  const { src, failed } = usePdfPreview(url);
  if (failed) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1.5 text-gray-400">
        <FileText className="h-7 w-7" />
        <span className="text-xs">Preview unavailable</span>
      </div>
    );
  }
  if (!src) {
    return (
      <div className="flex h-full animate-pulse flex-col items-center justify-center gap-1.5 text-gray-300">
        <FileText className="h-7 w-7" />
        <span className="text-xs">Loading PDF…</span>
      </div>
    );
  }
  return (
    <iframe
      src={`${src}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
      title={`${label} preview`}
      tabIndex={-1}
      className="pointer-events-none h-full w-full bg-white"
    />
  );
}

function ImagePreview({ url, label }: { url: string; label: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-1.5 text-gray-400">
        <ImageOff className="h-7 w-7" />
        <span className="text-xs">Preview unavailable</span>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- remote upload of unknown size; shown as-is
  return <img src={url} alt={label} onError={() => setFailed(true)} className="h-full w-full object-cover" />;
}

const iconBtn =
  "grid h-8 w-8 place-items-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900";

/**
 * One uploaded document: a preview (image or the PDF's first page), its type,
 * and Open / Download. Without a url it shows that nothing was uploaded.
 * fileName: name for downloads, without extension.
 */
export default function DocumentCard({ url, label, fileName }: { url?: string; label: string; fileName: string }) {
  if (!url) {
    return (
      <div className="overflow-hidden rounded-xl border border-dashed border-gray-300 bg-white/60">
        <div className="flex h-40 flex-col items-center justify-center gap-1.5 text-gray-300">
          <Upload className="h-6 w-6" />
          <span className="text-xs text-gray-400">Not uploaded</span>
        </div>
        <div className="border-t border-dashed border-gray-200 px-3 py-2.5">
          <p className="text-sm font-medium text-gray-500">{label}</p>
          <p className="text-[11px] text-gray-400">Missing</p>
        </div>
      </div>
    );
  }

  const pdf = isPdfUrl(url);
  const open = () => (pdf ? openPdf(url) : window.open(url, "_blank", "noopener,noreferrer"));

  return (
    <div className="group overflow-hidden rounded-xl border border-gray-200 bg-white transition-shadow hover:shadow-sm">
      <button
        type="button"
        onClick={open}
        aria-label={`Open ${label}`}
        className="relative block h-40 w-full overflow-hidden bg-gray-100"
      >
        {pdf ? <PdfPreview url={url} label={label} /> : <ImagePreview url={url} label={label} />}
        <span className="absolute inset-0 flex items-center justify-center bg-gray-900/0 opacity-0 transition group-hover:bg-gray-900/30 group-hover:opacity-100">
          <span className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-gray-900 shadow">
            <ExternalLink className="h-3.5 w-3.5" /> Open
          </span>
        </span>
      </button>
      <div className="flex items-center justify-between gap-2 border-t border-gray-100 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-gray-900">{label}</p>
          <p className="flex items-center gap-1 text-[11px] text-gray-500">
            <span
              className={`rounded px-1 py-px font-semibold ${pdf ? "bg-red-50 text-red-600" : "bg-blue-50 text-blue-600"}`}
            >
              {pdf ? "PDF" : extensionOf(url).toUpperCase()}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 items-center">
          <button type="button" onClick={open} aria-label={`Open ${label}`} title="Open" className={iconBtn}>
            <ExternalLink className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => downloadDocument(url, fileName)}
            aria-label={`Download ${label}`}
            title="Download"
            className={iconBtn}
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
