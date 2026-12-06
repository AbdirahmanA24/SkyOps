import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BrandLink } from "@/components/brand-link";
import { DelayTimeline } from "@/components/delay-timeline";
import "./landing.css";

const siteUrl = "https://sky-ops-six.vercel.app/";
const title = "SkyOps | Aviation Operations Platform";
const description = "Simulate airline operations and see how flight disruptions affect aircraft rotations, departure schedules, and recovery.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  alternates: { canonical: siteUrl },
  openGraph: {
    type: "website",
    siteName: "SkyOps",
    url: siteUrl,
    title,
    description,
    images: [{
      url: "/images/skyops-social-v2.jpg",
      width: 1200,
      height: 630,
      type: "image/jpeg",
      alt: "The SkyOps logo and wordmark beside a passenger jet flying above snowy mountains.",
    }],
  },
};

const capabilities = [
  { label: "Flight schedule", description: "Compare planned and projected times. Make a manual adjustment and see the rotation update.", symbol: "↗" },
  { label: "Aircraft rotations", description: "Follow one aircraft across airports and check whether its next flight has enough time on the ground.", symbol: "⇄" },
  { label: "Disruption management", description: "Report or resolve a disruption and see which later flights are affected.", symbol: "◇" },
];

export default function HomePage() {
  return (
    <div className="landing">
      <header className="landing-width landing-nav">
        <BrandLink />
        <nav aria-label="Site navigation">
          <Link href="#features" className="landing-link">Capabilities</Link>
          <Link href="#demo" className="landing-link">Preview</Link>
          <Link href="/login" className="landing-button">Sign In <span aria-hidden="true">→</span></Link>
        </nav>
      </header>
      <main>
        <section className="landing-hero" aria-labelledby="hero-title">
          <div className="landing-art">
            <Image src="/images/skyops-hero.webp" alt="" fill sizes="100vw" preload />
          </div>
          <div className="landing-width landing-hero-copy">
            <p className="site-kicker">Airline operations simulation</p>
            <h1 id="hero-title">Every Flight. Every Disruption. One Platform.</h1>
            <p className="landing-intro">See how a change to one flight can affect the rest of the aircraft’s day.</p>
            <div className="landing-actions">
              <Link href="/demo" className="landing-button landing-button-primary">Try Demo <span aria-hidden="true">→</span></Link>
              <Link href="/ops" className="landing-button">Operations Console <span aria-hidden="true">→</span></Link>
            </div>
          </div>
        </section>

        <section id="features" className="landing-width landing-section" aria-labelledby="features-title">
          <h2 id="features-title">See the whole operation.</h2>
          <ul className="landing-capabilities">
            {capabilities.map(({ label, description, symbol }) => (
              <li key={label}>
                <span aria-hidden="true" className="landing-capability-icon">{symbol}</span>
                <h3>{label}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="demo" className="landing-width landing-section landing-preview" aria-labelledby="demo-title">
          <h2 id="demo-title">See the effects of a delay</h2>
          <p className="landing-intro">Follow one late departure across five flights and see where the schedule recovers.</p>
          <DelayTimeline />
        </section>
      </main>
      <footer className="landing-width landing-footer">
        <div><BrandLink /><p>Airline operations and disruption simulation.</p></div>
        <Link href="/ops" className="landing-link">Operations Console <span aria-hidden="true">→</span></Link>
      </footer>
    </div>
  );
}
