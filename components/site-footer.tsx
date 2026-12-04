import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--line)] bg-[rgba(24,20,16,0.9)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <Link href="/" className="inline-flex items-baseline gap-3 text-[var(--foreground)] no-underline">
            <span className="font-serif text-[1.15rem] leading-none tracking-[-0.04em]">
              Khaḍga &amp; Chāitya
            </span>
            <span className="text-[0.6rem] uppercase tracking-[0.3em] text-[var(--muted)]">
              Kathmandu Valley
            </span>
          </Link>
        </div>

        <div className="flex flex-col gap-1.5 text-sm text-[var(--muted)] sm:items-end sm:text-right">
          <p>
            <span className="text-[0.68rem] uppercase tracking-[0.2em] text-[var(--copper)]">Author:</span>{" "}
            <span className="text-[var(--foreground)]">Anup Joshi</span>
          </p>
          <p>
            <span className="text-[0.68rem] uppercase tracking-[0.2em] text-[var(--copper)]">
              Technical Support:
            </span>{" "}
            <a href="https://suman-tandukar.vercel.app/" target="_blank" rel="noopener noreferrer"><span className="text-[var(--foreground)]">Suman Tandukar</span></a>
          </p>
        </div>
      </div>
    </footer>
  );
}
