export function Brand({ href = "/" }: { href?: string }) {
  return (
    <a className="en-brand" href={href} aria-label="Eshiet Network home">
      <span className="en-brand-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M4 3h18l-3 4H4zm0 7h14l-3 4H4zm0 7h10l-3 4H4z" />
        </svg>
      </span>
      <b>
        Eshiet <span>Network</span>
      </b>
    </a>
  );
}
