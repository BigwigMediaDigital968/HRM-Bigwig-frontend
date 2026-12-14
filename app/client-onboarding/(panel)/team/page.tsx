"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { UserMinus, UserPlus } from "lucide-react";
import { useOb, useObApi, useObInvalidate, useObQuery } from "../../_lib/ob";
import { errorMessage } from "../../_lib/format";
import { Button, Card, PageHeader, Skeleton, inputCls } from "../../_components/ui";

type Person = { _id: string; employeeId: string; email: string; name: string | null; role: string; isActive: boolean };

export default function TeamPage() {
  const { user } = useOb();
  const q = useObQuery<Person[]>("/access");
  const api = useObApi();
  const invalidate = useObInvalidate();
  const [loginId, setLoginId] = useState("");
  const [busy, setBusy] = useState(false);

  const grant = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api("/access", { method: "POST", body: { loginId } });
      toast.success(res.message);
      setLoginId("");
      invalidate("/access", "/activity");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (p: Person) => {
    if (!confirm(`Remove ${p.name || p.employeeId}'s access? They are signed out at once.`)) return;
    try {
      const res = await api(`/access/${encodeURIComponent(p.employeeId)}`, { method: "DELETE" });
      toast.success(res.message);
      invalidate("/access", "/activity");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      <PageHeader title="Team access" sub="Who can sign in here. They use their staff ID or email and staff password." />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card title="People with access">
          {!q.data ? (
            <Skeleton />
          ) : (
            <ul className="-my-2 divide-y">
              {q.data.map((p) => (
                <li key={p._id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {p.name || p.employeeId}
                      {p.employeeId === user?.employeeId && <span className="font-normal text-gray-400"> (you)</span>}
                    </span>
                    <span className="block truncate text-xs text-gray-500">
                      {p.employeeId} · {p.email}
                      {!p.isActive && " · deactivated"}
                    </span>
                  </span>
                  {p.employeeId !== user?.employeeId && (
                    <Button tone="ghost" onClick={() => revoke(p)} className="h-8 px-2.5 text-xs text-red-600 hover:bg-red-50 hover:text-red-700">
                      <UserMinus size={14} /> Remove
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Give someone access">
          <form onSubmit={grant} className="space-y-3">
            <input value={loginId} onChange={(e) => setLoginId(e.target.value)} placeholder="Staff ID or email" className={inputCls} aria-label="Staff ID or email" required />
            <Button type="submit" tone="primary" disabled={busy || !loginId.trim()} className="w-full">
              <UserPlus size={16} /> {busy ? "Adding…" : "Give access"}
            </Button>
          </form>
          <p className="mt-3 text-xs text-gray-500">
            Everyone with access can do everything here for now. Roles with narrower permissions come later.
          </p>
        </Card>
      </div>
    </>
  );
}
