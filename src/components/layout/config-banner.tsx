import { AlertTriangle, Database } from "lucide-react";

export function ConfigBanner({ configured }: { configured: boolean }) {
  if (configured) return null;

  return (
    <div className="border-b border-amber-200 dark:border-amber-900/50 bg-amber-50/90 dark:bg-amber-950/30">
      <div className="mx-auto flex max-w-7xl flex-col gap-1.5 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Supabase configuration required:</strong> Copy{" "}
            <code className="rounded bg-amber-100 dark:bg-amber-900/60 px-1.5 py-0.5 font-mono">
              .env.example
            </code>{" "}
            to{" "}
            <code className="rounded bg-amber-100 dark:bg-amber-900/60 px-1.5 py-0.5 font-mono">
              .env.local
            </code>{" "}
            with your project URL &amp; keys and apply{" "}
            <code className="rounded bg-amber-100 dark:bg-amber-900/60 px-1.5 py-0.5 font-mono">
              supabase/migrations/0001_initial_schema.sql
            </code>
            .
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-amber-300 shrink-0">
          <Database className="h-3.5 w-3.5" />
          Live DB mode inactive
        </span>
      </div>
    </div>
  );
}
