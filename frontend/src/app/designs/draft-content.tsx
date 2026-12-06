import Image from "next/image";
import Link from "next/link";
import { BrandLink } from "@/components/brand-link";
import { drafts, type Draft } from "./drafts";

const capabilities = [
  { label: "Flight schedule", description: "Compare planned and projected times. Make a manual adjustment and see the rotation update.", symbol: "↗" },
  { label: "Aircraft rotations", description: "Follow one aircraft across airports and check whether its next flight has enough time on the ground.", symbol: "⇄" },
  { label: "Disruption management", description: "Report or resolve a disruption and see which later flights are affected.", symbol: "◇" },
];

const scenario = [
  { flight: "SK 152", from: "MSP", to: "ORD", scheduled: "08:00", projected: "09:00", status: "Direct delay", delay: "+60 min" },
  { flight: "SK 418", from: "ORD", to: "DTW", scheduled: "10:25", projected: "11:10", status: "Downstream", delay: "+45 min" },
  { flight: "SK 263", from: "DTW", to: "MSP", scheduled: "12:45", projected: "13:05", status: "Downstream", delay: "+20 min" },
  { flight: "SK 341", from: "MSP", to: "DEN", scheduled: "15:50", projected: "15:50", status: "Recovered", delay: "On time" },
];

export function DraftArt({ sizes = "100vw", preload = false }: { sizes?: string; preload?: boolean }) {
  return <Image src="/images/skyops-hero.webp" alt="" fill sizes={sizes} preload={preload} className="design-art" />;
}

function Actions() {
  return (
    <div className="design-actions">
      <Link href="/demo" className="design-button design-button-primary">Try Demo <span aria-hidden="true">→</span></Link>
      <Link href="/ops" className="design-button">Operations Console <span aria-hidden="true">→</span></Link>
    </div>
  );
}

function Capabilities({ title }: { title: string }) {
  return (
    <section className="design-width design-section" aria-labelledby="design-capabilities">
      <h2 id="design-capabilities">{title}</h2>
      <ul className="design-capabilities">
        {capabilities.map(({ label, description, symbol }) => (
          <li key={label}>
            <span aria-hidden="true" className="design-capability-icon">{symbol}</span>
            <div><h3>{label}</h3><p>{description}</p></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RouteNodes() {
  return (
    <ol className="design-route-nodes" aria-label="Sample aircraft route">
      {[scenario[0].from, ...scenario.map(({ to }) => to)].map((code, index) => (
        <li key={`${code}-${index}`}>{code}</li>
      ))}
    </ol>
  );
}

function ScenarioBoard() {
  return (
    <div className="design-board">
      <header className="design-board-header">
        <h3>Aircraft rotation</h3>
        <span className="design-mono">Illustrative scenario · UTC</span>
      </header>
      <RouteNodes />
      <ol className="design-flight-list" aria-label="Illustrative delay by flight">
        {scenario.map(({ flight, from, to, scheduled, projected, status, delay }) => (
          <li key={flight} data-recovered={status === "Recovered"}>
            <div><strong>{flight}</strong><span>{from} → {to}</span></div>
            <div><span>Scheduled</span><strong>{scheduled}</strong></div>
            <div><span>Projected</span><strong>{projected}</strong></div>
            <div className="design-flight-impact"><span>{status}</span><strong>{delay}</strong></div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Scenario({ title, children }: { title: string; children: string }) {
  return (
    <section className="design-width design-section design-scenario" aria-labelledby="design-scenario">
      <div>
        <h2 id="design-scenario">{title}</h2>
        <p className="design-intro">{children}</p>
        <Link href="/demo" className="design-link">Launch Full Simulation <span aria-hidden="true">→</span></Link>
      </div>
      <ScenarioBoard />
    </section>
  );
}

function Altitude() {
  return (
    <>
      <section className="design-hero altitude-hero">
        <div className="design-image"><DraftArt preload /></div>
        <div className="design-width altitude-copy">
          <p className="design-kicker">Airline operations simulation</p>
          <h1>Clarity at altitude.</h1>
          <p className="design-intro">See how a change to one flight can affect the rest of the aircraft’s day.</p>
          <Actions />
        </div>
      </section>
      <Capabilities title="See the whole operation." />
      <Scenario title="A delay has a route, too.">Follow one late departure across four flights and see where the schedule recovers.</Scenario>
    </>
  );
}

function OperationsBrief() {
  return (
    <>
      <section className="design-width design-hero briefing-hero">
        <div className="briefing-copy">
          <p className="design-kicker">Airline operations and disruption management</p>
          <h1>Know what a delay changes.</h1>
          <p className="design-intro">SkyOps connects flight schedules, aircraft assignments, and delays so you can see where a rotation is under pressure.</p>
          <Actions />
        </div>
        <div className="briefing-visual">
          <div className="design-image"><DraftArt sizes="(max-width: 850px) 100vw, 52vw" preload /></div>
          <aside className="briefing-note">
            <p className="design-mono">Sample dispatch brief</p>
            <strong>SK 152 <span>MSP → ORD</span></strong>
            <p>An initial 60-minute delay clears by the fourth departure as later flights absorb it.</p>
          </aside>
        </div>
      </section>
      <Capabilities title="Run through a disruption from report to recovery." />
      <Scenario title="Compare the before and after.">Check scheduled and projected departures side by side. The full simulation lets you change the scenario.</Scenario>
    </>
  );
}

function AboveTheSchedule() {
  return (
    <>
      <section className="design-width design-hero editorial-hero">
        <div className="editorial-mast">
          <p className="design-kicker">SkyOps · Airline operations simulation</p>
          <h1>Above the schedule.</h1>
        </div>
        <div className="editorial-spread">
          <figure className="editorial-photo">
            <DraftArt sizes="(max-width: 800px) 100vw, 70vw" preload />
          </figure>
          <div className="editorial-caption">
            <p className="design-intro">The time between flights can make or break an aircraft’s day. SkyOps lets you explore how that time shapes a simulated schedule.</p>
            <Actions />
          </div>
        </div>
      </section>
      <Scenario title="What happens on the ground.">An aircraft needs time between flights. When the schedule has spare time beyond that minimum, it can absorb part of an incoming delay.</Scenario>
      <Capabilities title="Three ways to read the operation." />
    </>
  );
}

function FlightDeck() {
  return (
    <>
      <section className="design-hero deck-hero">
        <div className="design-image"><DraftArt preload /></div>
        <div className="design-width deck-copy">
          <p className="design-kicker">Flight operations simulator</p>
          <h1>Read the rotation.</h1>
          <p className="design-intro">Trace the flight sequence, check ground time, and see how one disruption changes the next departure.</p>
          <Actions />
          <aside className="deck-route">
            <p className="design-mono">Sample aircraft route</p>
            <RouteNodes />
          </aside>
        </div>
      </section>
      <Scenario title="Trace the departure sequence.">The first flight is directly disrupted. Compare the departures to see how much delay reaches each later flight.</Scenario>
      <Capabilities title="From flight schedule to disruption recovery." />
    </>
  );
}

function RippleEffect() {
  return (
    <>
      <section className="design-hero ripple-hero">
        <div className="design-image"><DraftArt preload /></div>
        <div className="design-width ripple-copy">
          <p className="design-kicker">Airline disruption simulation</p>
          <h1>One delay.<br />Follow it downstream.</h1>
          <p className="design-intro">See a late departure move through the next legs, then open the simulator to test your own changes.</p>
          <Actions />
        </div>
      </section>
      <section className="design-width ripple-scenario" aria-labelledby="design-scenario">
        <div className="ripple-scenario-copy">
          <h2 id="design-scenario">From disruption to recovery</h2>
          <p>One aircraft starts 60 minutes late. The time between flights reduces the delay until the fourth flight can depart as scheduled.</p>
          <Link href="/demo" className="design-link">Launch Full Simulation <span aria-hidden="true">→</span></Link>
        </div>
        <ScenarioBoard />
      </section>
      <Capabilities title="See what carries forward." />
    </>
  );
}

const layouts = {
  altitude: Altitude,
  briefing: OperationsBrief,
  editorial: AboveTheSchedule,
  "flight-deck": FlightDeck,
  ripple: RippleEffect,
};

export function DraftLanding({ draft }: { draft: Draft }) {
  const Layout = layouts[draft.style];
  const current = drafts.indexOf(draft);
  const next = drafts[(current + 1) % drafts.length];
  return (
    <div data-design={draft.style}>
      <header className="design-width design-nav">
        <BrandLink />
        <nav aria-label="Concept navigation">
          <Link href="/designs" className="design-link">Compare drafts</Link>
          <Link href="/login" className="design-button">Sign In <span aria-hidden="true">→</span></Link>
        </nav>
      </header>
      <main><Layout /></main>
      <footer className="design-width design-footer">
        <div><BrandLink /><p>Airline operations and disruption simulation.</p></div>
        <nav aria-label="More SkyOps pages">
          <Link href="/designs" className="design-link">All drafts</Link>
          <Link href={`/designs/${next.slug}`} className="design-link">Next · {next.name} <span aria-hidden="true">→</span></Link>
        </nav>
      </footer>
    </div>
  );
}
