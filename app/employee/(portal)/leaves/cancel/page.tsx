import { redirect } from "next/navigation";

// Cancelling now lives on the My Leaves page; keep old links working.
export default function CancelLeaveRedirect() {
  redirect("/employee/leaves");
}
