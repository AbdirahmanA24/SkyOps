import type { Metadata } from "next";
import Link from "next/link";
import { BrandLink } from "@/components/brand-link";
import { DraftArt } from "./draft-content";
import { drafts } from "./drafts";

export const metadata: Metadata = { title: "Homepage concepts | SkyOps" };

export default function DesignsPage() {
  return (
    <div className="design-width">
      <header className="design-nav">
        <BrandLink />
        <Link href="/" className="design-link">Current homepage <span aria-hidden="true">↗</span></Link>
      </header>
      <main className="design-index">
        <h1>Five directions for SkyOps</h1>
        <p className="design-intro">Compare five landing pages built around the same alpine image and aviation identity.</p>
        <ul className="design-index-grid">
          {drafts.map((draft) => (
            <li key={draft.slug} data-design={draft.style}>
              <Link href={`/designs/${draft.slug}`} className="design-card">
                <div className="design-thumb">
                  <DraftArt sizes="(max-width: 720px) 100vw, (max-width: 1050px) 50vw, 380px" />
                  <span>{draft.name}</span>
                </div>
                <p>{draft.description}</p>
                <span className="design-link">Open concept <span aria-hidden="true">↗</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
