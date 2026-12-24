import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

type PortalPageProps = {
  title: string;
  route: string;
  description: string;
  items: string[];
  note?: string;
};

export function PortalPage({ title, route, description, items, note }: PortalPageProps) {
  return (
    <div className="space-y-4">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-hh-link hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to portal launcher
      </Link>

      <section className="rounded-xl border border-hh-line bg-hh-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold text-hh-ink">{title}</h1>
          <code className="rounded-md bg-hh-tint px-2 py-0.5 text-xs font-semibold text-hh-link">
            {route}
          </code>
        </div>
        <p className="mt-1.5 text-sm text-hh-sub">{description}</p>

        {note && (
          <div className="mt-4 rounded-lg border border-hh-highlight/50 bg-hh-amber-tint px-3.5 py-2.5 text-xs font-medium text-hh-amber">
            {note}
          </div>
        )}

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          {items.map(item => (
            <div
              key={item}
              className="rounded-lg border border-hh-line bg-hh-bg px-3.5 py-2.5 text-sm text-hh-ink"
            >
              {item}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
