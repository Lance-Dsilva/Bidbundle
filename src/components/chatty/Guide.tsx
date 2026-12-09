export function Guide({ speaking = false }: { speaking?: boolean }) {
  return (
    <span
      className={"ct-orb" + (speaking ? " speaking" : "")}
      aria-hidden="true"
    >
      <img src="/chatty/guide.webp" alt="" />
      <i />
      <b />
    </span>
  );
}
