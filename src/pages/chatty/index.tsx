import Link from "next/link";
import { Guide } from "@/components/chatty/Guide";
export default function ChattyHome() {
  return (
    <main className="ct-landing">
      <header className="ct-nav">
        <Link className="ct-brand" href="/chatty">
          <img src="/bundleen/brand/bundleen-company-icon.svg" alt="" />
          Bundleen
        </Link>
        <nav>
          <Link href="/residents">Residents</Link>
          <Link href="/providers">Providers</Link>
        </nav>
        <Link className="ct-pill" href="/chatty/chat">
          Open chat ↗
        </Link>
      </header>
      <section className="ct-panorama">
        <span className="ct-pin">Cedar Grove · Pool care</span>
        <div>
          <p className="ct-eyebrow">Neighborhood group buying</p>
          <h1>
            One neighborhood.
            <br />
            <em>More buying power.</em>
          </h1>
          <p className="ct-lede">
            See how neighbors turn one pool-care request into competing local
            bids.
          </p>
          <Link className="ct-pill" href="/chatty/chat">
            Explore a group bid →
          </Link>
        </div>
        <aside className="ct-brief">
          <div>
            <Guide />
            <section>
              <small>Bundleen guide</small>
              <strong>Follow a sample request</strong>
            </section>
          </div>
          <footer>
            <span>Cedar Grove HOA</span>
            <b>Pool care</b>
          </footer>
        </aside>
      </section>
      <nav className="ct-steps">
        <span>Inside a group bid</span>
        <Link href="/chatty/chat?topic=group">01　The group ↗</Link>
        <Link href="/chatty/chat?topic=bids">02　The bids ↗</Link>
        <Link href="/chatty/chat?topic=cost">03　The cost ↗</Link>
      </nav>
    </main>
  );
}
