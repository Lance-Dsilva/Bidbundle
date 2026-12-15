import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

import { PricingExample } from "./PricingExample";
import { ServiceCatalog } from "./ServiceCatalog";

type Action = { href: string; label: string };
type Step = { title: string; body: string };

export type RouteDayHomeProps = {
  lead: string;
  title: ReactNode;
  description: string;
  plannedAgent: string;
  action: Action;
  benefitsTitle: ReactNode;
  benefits: Step[];
  story: { title: ReactNode; paragraphs: string[]; plannedTerms: string };
  steps: Step[];
  questions: { question: string; answer: string; link?: Action }[];
  start: { title: ReactNode; body: string };
  guarantee?: ReactNode;
};

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <svg aria-hidden="true" focusable="false"><use href={diagonal ? "#landing-arrow-up" : "#landing-arrow"} /></svg>;
}

/** Curb-painted house number, drawn on the map. */
function CurbPlate({ x, y, number }: { x: number; y: number; number: string }) {
  return (
    <g className="curb-plate" transform={`translate(${x} ${y})`}>
      <rect width="46" height="18" rx="1.5" />
      <text x="23" y="14" textAnchor="middle">{number}</text>
    </g>
  );
}

function Lot({ x, y, flip = false, pool = false }: { x: number; y: number; flip?: boolean; pool?: boolean }) {
  const houseY = flip ? y + 70 : y + 14;
  const driveY = flip ? y : y + 82;
  return (
    <g className="lot">
      <rect className="lawn" x={x} y={y} width="210" height="150" rx="3" />
      <rect className="roof" x={x + 22} y={houseY} width="112" height="66" rx="2" />
      <path className="ridge" d={`M${x + 22} ${houseY + 33}h112`} />
      <rect className="drive" x={x + 150} y={driveY} width="40" height={flip ? 70 : 68} />
      {pool ? <rect className="pool" x={x + 40} y={flip ? y + 16 : y + 96} width="76" height="40" rx="12" /> : <circle className="tree" cx={x + 62} cy={flip ? y + 38 : y + 116} r="20" />}
    </g>
  );
}

/** Top-down street on an example route day. Decorative: the stops are repeated as text beside it. */
function StreetMap() {
  return (
    <svg className="street-map" viewBox="0 0 720 440" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
      <rect className="concrete" x="0" y="0" width="720" height="440" />
      <Lot x={8} y={12} pool />
      <Lot x={254} y={12} />
      <Lot x={500} y={12} pool />
      <Lot x={8} y={278} flip />
      <Lot x={254} y={278} flip pool />
      <Lot x={500} y={278} flip />
      <rect className="asphalt" x="0" y="176" width="720" height="88" />
      <path className="center-line" d="M0 220H720" />
      <CurbPlate x={60} y={162} number="1418" />
      <CurbPlate x={306} y={162} number="1422" />
      <CurbPlate x={552} y={162} number="1426" />
      <CurbPlate x={60} y={262} number="1419" />
      <CurbPlate x={306} y={262} number="1423" />
      <CurbPlate x={552} y={262} number="1427" />
      <path className="route" pathLength="1" d="M0 200H164c6 0 10-4 10-10v-14 14c0 6 4 10 10 10H392c8 0 14 6 14 14v48-28c0-8 6-14 14-14H656c6 0 10-4 10-10v-14" />
      <circle className="stop stop-done" cx="174" cy="176" r="9" />
      <circle className="stop stop-next" cx="666" cy="176" r="9" />
      <circle className="stop stop-soon" cx="406" cy="262" r="9" />
    </svg>
  );
}

const stops = [
  { id: "pool", number: "1418", service: "Pool care", status: "Done 9:12", note: "Before and after photos sent", kind: "done" },
  { id: "wash", number: "1423", service: "Car wash", status: "Coming soon", note: "Taking interest now", kind: "soon" },
  { id: "garden", number: "1426", service: "Gardener", status: "Tomorrow 9–11", note: "Reply OK or RESCHEDULE", kind: "next" },
] as const;

function BeforeAfter() {
  return (
    <div className="proof-plates">
      <figure>
        <svg viewBox="0 0 120 80" aria-hidden="true" focusable="false"><rect className="water-before" width="120" height="80" rx="6" /><path className="leaf" d="M22 22c8-6 16-2 14 6-8 4-14 2-14-6ZM78 48c8-5 15-1 13 6-7 4-13 2-13-6ZM48 60c6-4 12-1 10 5-6 3-10 1-10-5Z" /></svg>
        <figcaption>Before</figcaption>
      </figure>
      <figure>
        <svg viewBox="0 0 120 80" aria-hidden="true" focusable="false"><rect className="water-after" width="120" height="80" rx="6" /><path className="ripple" d="M14 26c10-6 20 6 30 0s20 6 30 0 20 6 30 0M14 52c10-6 20 6 30 0s20 6 30 0 20 6 30 0" /></svg>
        <figcaption>After</figcaption>
      </figure>
    </div>
  );
}

/** HOA homepage: one street on route day, with the planned resident agent. */
export function RouteDayHome(props: RouteDayHomeProps) {
  return (
    <>
      <section className="route-hero" aria-labelledby="hero-title">
        <div className="road">
          <div className="shell road-inner">
            <div className="hero-copy">
              <h1 id="hero-title">{props.title}</h1>
              <p className="hero-description">{props.description}</p>
              <div className="hero-actions">
                <Link className="button primary" href={props.action.href}>{props.action.label} <Arrow /></Link>
                <Link className="quiet-link" href="#how-it-works">See how it works <Arrow diagonal /></Link>
              </div>
              <p className="hero-audience">{props.lead}</p>
            </div>
            <div className="route-figure">
              <StreetMap />
              <p className="route-caption">Example route day on one street</p>
              <ol className="route-stops" role="list">
                {stops.map((stop) => (
                  <li className={`route-stop stop-${stop.id} is-${stop.kind}`} key={stop.id}>
                    <span className="curb-number">{stop.number}</span>
                    <span className="stop-service">{stop.service}</span>
                    <span className="stop-status">{stop.status}</span>
                    <span className="stop-note">{stop.note}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
        <div className="sidewalk shell">
          <PricingExample />
          <div className="sidewalk-side">
            <p className="planned-agent"><span className="planned-tag">Planned for the pilot</span> {props.plannedAgent}</p>
            <Link className="quiet-link" href="#services">See the services <Arrow /></Link>
          </div>
        </div>
      </section>

      <section className="agent-section shell" id="agent" aria-labelledby="agent-title">
        <div className="agent-copy">
          <h2 id="agent-title">Residents text.<br />{" "}The route stays on time.</h2>
          <p>Each resident will have one number to text about their home’s services. The agent knows the route, so it only offers times when the provider is already on your street.</p>
          <p>In the pilot, credits and redos will be decided by a person on our team, never by the agent.</p>
          <figure className="agent-scene">
            <Image src="/marketing/homepage-v5/neighborhood-hero.png" width={1536} height={1024} alt="Illustrative scene of a homeowner and a service professional outside a home." sizes="(max-width: 899px) 100vw, 560px" />
          </figure>
        </div>
        <div className="thread" role="group" aria-label="Planned pilot experience: example conversation">
          <p className="thread-label" aria-hidden="true"><span className="planned-tag">Planned pilot experience</span> Example conversation</p>
          <ol className="thread-list" role="list">
            <li className="msg from-agent"><span className="msg-who">Bundleen</span>Maria can come tomorrow, 9–11, for your gardener. Reply OK or RESCHEDULE.</li>
            <li className="msg from-resident"><span className="msg-who">Resident</span>RESCHEDULE</li>
            <li className="msg from-agent"><span className="msg-who">Bundleen</span>Her next route day on your street is Thursday, 9–11. Want that one?</li>
            <li className="msg from-resident"><span className="msg-who">Resident</span>Yes. Also, did the pool guy come today?</li>
            <li className="msg from-agent"><span className="msg-who">Bundleen</span>Yes, from 9:12 to 9:41. Here are the before and after photos.<BeforeAfter /></li>
            <li className="msg from-resident"><span className="msg-who">Resident</span>The water still looks cloudy by the steps.</li>
            <li className="msg from-agent"><span className="msg-who">Bundleen</span>Thanks for telling us. I opened a ticket and sent your photo to the provider.</li>
          </ol>
        </div>
      </section>

      <ServiceCatalog />

      <section className="board-section" id="benefits" aria-labelledby="benefits-title">
        <div className="shell">
          <h2 id="benefits-title">{props.benefitsTitle}</h2>
          <ul className="board-list" role="list">
            {props.benefits.map((benefit) => <li key={benefit.title}><h3>{benefit.title}</h3><p>{benefit.body}</p></li>)}
          </ul>
        </div>
      </section>

      <section className="density-section shell" aria-labelledby="shared-title">
        <figure className="density-scene"><Image src="/marketing/homepage-v5/garden-care.png" width={1536} height={1024} alt="Illustrative scene of a service professional tending a home garden." sizes="(max-width: 760px) 100vw, 560px" /></figure>
        <div className="density-copy">
          <h2 id="shared-title">{props.story.title}</h2>
          {props.story.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          <div className="pilot-terms"><h3>Planned pilot terms</h3><p>{props.story.plannedTerms}</p></div>
        </div>
      </section>

      {props.guarantee ? <div className="shell">{props.guarantee}</div> : null}

      <section className="route-steps" id="how-it-works" aria-labelledby="process-title">
        <div className="shell">
          <h2 id="process-title">How a community gets started</h2>
          <ol className="steps-list" role="list">
            {props.steps.map((step, index) => <li key={step.title}><span className="step-plate" aria-hidden="true">{index + 1}</span><h3>{step.title}</h3><p>{step.body}</p></li>)}
          </ol>
        </div>
      </section>

      <section className="faq-section shell" aria-labelledby="faq-title">
        <h2 id="faq-title">Questions boards ask</h2>
        <div className="faq-list">{props.questions.map(({ question, answer, link }) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p>{link && <p><Link className="quiet-link" href={link.href}>{link.label} <Arrow /></Link></p>}</details>)}</div>
      </section>

      <section className="start-section" id="start" aria-labelledby="start-title">
        <div className="shell start-inner">
          <div className="start-copy"><h2 id="start-title">{props.start.title}</h2><p>{props.start.body}</p></div>
          <div className="start-actions"><Link className="button primary" href={props.action.href}>{props.action.label} <Arrow /></Link></div>
        </div>
      </section>
    </>
  );
}
