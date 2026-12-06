import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DraftLanding } from "../draft-content";
import { drafts } from "../drafts";

type Props = { params: Promise<{ draft: string }> };

export function generateStaticParams() {
  return drafts.map(({ slug }) => ({ draft: slug }));
}

async function resolveDraft({ params }: Props) {
  const { draft } = await params;
  const concept = drafts.find(({ slug }) => slug === draft);
  if (!concept) notFound();
  return concept;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const draft = await resolveDraft(props);
  return { title: `${draft.name} | SkyOps concept` };
}

export default async function DraftPage(props: Props) {
  return <DraftLanding draft={await resolveDraft(props)} />;
}
