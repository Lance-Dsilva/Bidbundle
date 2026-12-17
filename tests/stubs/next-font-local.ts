// `next/font/local` is replaced by Next's compiler at build time and has no
// runtime implementation outside it. Component tests only need the shape a
// loaded font returns, so this stub hands back a stable class and variable.
type LocalFontOptions = { variable?: string };

export default function localFont(options: LocalFontOptions = {}) {
  const name = (options.variable ?? "--font-local").replace(/^--/, "");
  return {
    className: `font-${name}`,
    variable: `font-variable-${name}`,
    style: { fontFamily: name },
  };
}
