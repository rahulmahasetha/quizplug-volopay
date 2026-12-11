"use client";

import { useFormStatus } from "react-dom";

// Disables itself while the answers are being sent, so one click = one submission.
export function SubmitButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? "Submitting…" : "Submit answers"}</button>;
}
