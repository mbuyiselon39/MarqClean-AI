import { useCallback, useState } from "react";
import { ArrowRight } from "lucide-react";
import { profileTable, type Profile } from "../../shared/quality";
import { ACCEPT_TABLES, fileSize, readTable, type Table } from "../lib/files";
import { handOff } from "../lib/handoff";
import { navigate } from "../lib/router";
import { useSession } from "../lib/session";
import { Dropzone, Notice } from "../ui/kit";
import HealthReport from "./HealthReport";
import { SAMPLE_CUSTOMERS } from "./samples";

export default function HealthCheck({ compact }: { compact?: boolean }) {
  const { user } = useSession();
  const [result, setResult] = useState<{ table: Table; profile: Profile } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const inspect = useCallback((table: Table) => setResult({ table, profile: profileTable(table.headers, table.rows) }), []);

  const onFile = useCallback(
    async (file: File) => {
      setBusy(true);
      setError("");
      try {
        inspect(await readTable(file));
      } catch (e) {
        setResult(null);
        setError(e instanceof Error ? e.message : "That file could not be read.");
      } finally {
        setBusy(false);
      }
    },
    [inspect],
  );

  const clean = () => {
    if (!result) return;
    handOff(result.table);
    navigate(user ? "/app/cleaning" : "/data-cleaner#tool=clean");
  };

  return (
    <div className="space-y-4">
      <Dropzone
        accept={ACCEPT_TABLES}
        onFile={onFile}
        busy={busy}
        title="Drop a CSV or Excel file"
        hint="Checked on your device. Nothing is uploaded."
        fileName={result ? `${result.table.name} (${fileSize(result.table.size)})` : undefined}
      >
        <button type="button" className="btn btn-secondary" onClick={() => { setError(""); inspect(SAMPLE_CUSTOMERS); }}>Try sample data</button>
      </Dropzone>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {result ? (
        <>
          <HealthReport profile={result.profile} compact={compact} />
          <button type="button" className="btn btn-primary btn-lg" onClick={clean}>
            Clean this data
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </>
      ) : null}
    </div>
  );
}
