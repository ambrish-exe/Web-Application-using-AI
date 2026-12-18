import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <Card className="p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
          <Compass className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          Page or Report Not Found
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          The item report or page you requested could not be found or may have been removed.
        </p>
        <div className="flex justify-center gap-2">
          <Link href="/">
            <Button variant="outline" size="sm">
              Home
            </Button>
          </Link>
          <Link href="/browse">
            <Button variant="primary" size="sm">
              Browse Reports
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
