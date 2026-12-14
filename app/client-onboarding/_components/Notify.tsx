"use client";

import { CheckCircle2, ExternalLink, Mail, MessageCircle, XCircle, MinusCircle } from "lucide-react";
import type { Channels, Contact, NotificationResult } from "../_lib/types";
import { Checkbox } from "./ui";

const primaryWith = (contacts: Contact[], key: "email" | "phone") =>
  contacts.find((c) => c.isPrimary && c[key]?.trim())?.[key] || contacts.find((c) => c[key]?.trim())?.[key] || "";

// Email on (when there's an address), WhatsApp off unless ticked
export function ChannelPicker({
  value,
  onChange,
  contacts,
  emailHint = "Welcome message now, then each invoice",
}: {
  value: Channels;
  onChange: (c: Channels) => void;
  contacts: Contact[];
  emailHint?: string;
}) {
  const email = primaryWith(contacts, "email");
  const phone = primaryWith(contacts, "phone");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Checkbox
        checked={value.email && !!email}
        disabled={!email}
        onChange={(v) => onChange({ ...value, email: v })}
        label={
          <span className="inline-flex items-center gap-2">
            <Mail size={15} /> Email
          </span>
        }
        hint={email ? `${emailHint} · ${email}` : "Add a contact with an email address first"}
      />
      <Checkbox
        checked={value.whatsapp && !!phone}
        disabled={!phone}
        onChange={(v) => onChange({ ...value, whatsapp: v })}
        label={
          <span className="inline-flex items-center gap-2">
            <MessageCircle size={15} /> WhatsApp
          </span>
        }
        hint={phone ? `Opens WhatsApp with the message ready to send · ${phone}` : "Add a contact with a phone number first"}
      />
    </div>
  );
}

// What happened when messages were sent, with WhatsApp links to open
export function NotificationResults({ results }: { results: NotificationResult[] }) {
  if (!results.length) return null;
  return (
    <ul className="space-y-2">
      {results.map((r, i) => (
        <li key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm">
          <span className="flex min-w-0 items-center gap-2.5">
            {r.status === "SENT" || r.status === "LINK" ? (
              <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />
            ) : r.status === "FAILED" ? (
              <XCircle size={17} className="shrink-0 text-red-600" />
            ) : (
              <MinusCircle size={17} className="shrink-0 text-gray-400" />
            )}
            <span className="min-w-0">
              <span className="font-medium">{r.channel === "EMAIL" ? "Email" : "WhatsApp"}</span>
              <span className="text-gray-500">
                {" "}
                · {r.status === "SENT" ? `sent to ${r.to}` : r.status === "LINK" ? `ready for ${r.to}` : r.detail}
              </span>
            </span>
          </span>
          {r.link && (
            <a
              href={r.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle size={15} /> Send on WhatsApp <ExternalLink size={13} />
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
