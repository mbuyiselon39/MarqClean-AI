import { useState } from "react";
import { BookmarkPlus } from "lucide-react";
import { api, ApiError, errorMessage } from "../lib/api";
import { Link } from "../lib/router";
import { useSession } from "../lib/session";
import { ErrorNotice, Notice } from "../ui/kit";

export type FileMeta = { name: string; size: number; kind: string; rows: number; columns: number };

export type RunPayload = {
  tool: "cleaning" | "reconciliation";
  name: string;
  file: FileMeta;
  targetFile?: FileMeta;
  summary: Record<string, unknown>;
  reconciliation?: Record<string, unknown>;
};

/** Save the summary of a run (never the file) to the workspace history. */
export default function SaveRun({ payload, note = "Stores the file name, counts and column summary. The file itself stays on your device." }: { payload: () => RunPayload; note?: string }) {
  const { user, backend, canWrite, refresh } = useSession();
  const [state, setState] = useState<{ busy?: boolean; reportId?: string; error?: ApiError | string }>({});

  if (!backend) return null;
  if (!user) {
    return (
      <Notice tone="info" action={<Link to="/signup?next=/app" className="btn btn-secondary btn-sm">Create a free account</Link>}>
        Create a free account to keep run history and reports.
      </Notice>
    );
  }
  if (!canWrite) return null;
  if (state.reportId !== undefined) {
    return (
      <Notice tone="success" action={state.reportId ? <Link to={`/app/reports/${state.reportId}`} className="btn btn-secondary btn-sm">Open report</Link> : undefined}>
        Saved to your workspace.
      </Notice>
    );
  }
  const save = async () => {
    setState({ busy: true });
    try {
      const data = await api<{ reportId: string | null }>("/runs", { method: "POST", body: payload() });
      setState({ reportId: data.reportId ?? "" });
      void refresh();
    } catch (e) {
      setState({ error: e instanceof ApiError ? e : errorMessage(e) });
    }
  };
  return (
    <div className="space-y-2">
      <button type="button" className="btn btn-secondary" onClick={save} disabled={state.busy}>
        <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
        {state.busy ? "Saving" : "Save run and report"}
      </button>
      <p className="field-help">{note}</p>
      <ErrorNotice error={state.error} />
    </div>
  );
}
