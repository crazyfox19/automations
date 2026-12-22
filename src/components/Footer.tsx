import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto bg-navy text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-12 sm:px-8 md:flex-row md:items-end md:justify-between">
        <div>
          <Link
            href="/"
            className="rounded text-2xl font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lemon"
          >
            Job Search
          </Link>
          <p className="mt-2 max-w-sm text-steel">
            Remote front-end and storytelling design roles, scored against your CV.
          </p>
        </div>
        <p className="text-sm text-steel">
          Your CV is stored privately and only used to match jobs.
        </p>
      </div>
    </footer>
  );
}
