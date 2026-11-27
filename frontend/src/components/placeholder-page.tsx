import { PageHeader } from "@/components/page-header";

export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader title={title} />
      <p className="rounded-lg border border-slate-800 bg-[#101c2e] px-5 py-6 text-sm text-slate-300">
        {description}
      </p>
    </>
  );
}
