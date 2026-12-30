import { residentTerms } from "@/content/legal/resident-terms";

/** The provider's contract and Bundleen's terms, as the resident accepts them. */
export function ResidentTerms({ seller }: { seller: string }) {
  return (
    <>
      {residentTerms(seller).map((part) => (
        <section key={part.title} className="mt-4">
          <h2 className="font-semibold">{part.title}</h2>
          {part.sections.map((section) => (
            <div key={section.heading} className="mt-3">
              <h3 className="font-semibold">{section.heading}</h3>
              {section.clauses.map((clause) => <p key={clause} className="mt-1">{clause}</p>)}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
