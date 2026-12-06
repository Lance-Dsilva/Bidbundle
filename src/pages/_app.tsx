import type { AppProps } from "next/app";
import Head from "next/head";
import "@/components/chatty/chatty.css";

// The public guide has a separate entry shell from the Clerk-backed App Router.
export default function PublicApp({ Component, pageProps }: AppProps) {
  return (
    <>
      <Head>
        <title>Neighborhood Guide · Bundleen</title>
        <meta
          name="viewport"
          content="width=device-width,initial-scale=1,viewport-fit=cover"
        />
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <div className="chatty">
        <Component {...pageProps} />
      </div>
    </>
  );
}
