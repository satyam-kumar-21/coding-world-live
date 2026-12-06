import Link from "next/link";

export default function NotFound() {
  return (
    <section className="not-found">
      <span className="eyebrow">404 / Not found</span>
      <h1>This page took a different path.</h1>
      <p className="body-copy">The page you’re looking for isn’t here. Let’s find another way forward.</p>
      <Link className="button" href="/">Back to Coding World <span aria-hidden="true">↗</span></Link>
    </section>
  );
}
