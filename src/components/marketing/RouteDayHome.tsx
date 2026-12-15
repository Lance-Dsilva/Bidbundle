import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

import { RouteExplorer, RoutePlanner, RoutePricing } from "./RoutePlanner";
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

/** HOA homepage: one route per service on an example street, with the planned resident agent. */
export function RouteDayHome(props: RouteDayHomeProps) {
  return (
    <>
      <section className="route-hero" aria-labelledby="hero-title">
        <RoutePlanner>
          <div className="shell hero-grid">
            <div className="hero-copy">
              <h1 id="hero-title">{props.title}</h1>
              <p className="hero-description">{props.description}</p>
              <div className="hero-actions">
                <Link className="button primary" href={props.action.href}>{props.action.label} <Arrow /></Link>
                <Link className="quiet-link" href="#how-it-works">See how it works <Arrow diagonal /></Link>
              </div>
              <p className="hero-audience">{props.lead}</p>
            </div>
            <RouteExplorer />
          </div>
          <div className="sidewalk shell">
            <RoutePricing />
            <div className="sidewalk-side">
              <p className="planned-agent"><span className="planned-tag">Planned for the pilot</span> {props.plannedAgent}</p>
              <Link className="quiet-link" href="#services">See the services <Arrow /></Link>
            </div>
          </div>
        </RoutePlanner>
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
