import { Reveal } from "@/components/Reveal";
import { SearchForm } from "@/components/SearchForm";

const NEXT = [
  { when: "In about 10 seconds", what: "your results page fills with scored roles." },
  { when: "Every morning at 7:00", what: "new matches land in your inbox." },
  { when: "Whenever a role takes email applications", what: "the email is written, ready to open in your Gmail." },
];

export function SearchSection() {
  return (
    <section
      id="search"
      aria-labelledby="search-heading"
      className="surface surface-light scroll-mt-4 px-4 py-24 sm:px-8 lg:py-40"
    >
      <Reveal className="mx-auto grid max-w-[86rem] grid-cols-1 gap-7 lg:grid-cols-[29.375rem_minmax(0,1fr)] lg:gap-24">
        <div className="contents lg:flex lg:flex-col lg:gap-10">
          <h2
            id="search-heading"
            data-reveal
            className="order-1 text-2xl leading-[1.2] font-medium tracking-[-0.02em] sm:text-[2rem]"
          >
            <span className="block text-steel-deep">Tell it what you&rsquo;re after.</span>
            <span className="block text-ink">It does the searching.</span>
          </h2>
          <div data-reveal className="order-3 flex flex-col gap-2.5 lg:gap-10">
            <p className="text-base leading-[1.55] text-ink sm:text-[17px]">
              Your CV is kept in a private store. The search gets a link to it that stops working
              after 7 days, and nothing is ever sent to an employer for you.
            </p>
            <div>
              <h3 className="mb-3.5 hidden text-[17px] font-semibold text-ink lg:block">After you press Search</h3>
              <ul className="flex flex-col gap-2.5 lg:gap-3.5">
                {NEXT.map((item) => (
                  <li key={item.when} className="rounded-xl bg-glacier-2/90 px-3.5 py-3 text-[15px] text-ink lg:px-[18px] lg:py-3.5">
                    <strong className="block font-semibold">{item.when}</strong>
                    {item.what}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <div data-reveal className="order-2">
          <SearchForm />
        </div>
      </Reveal>
    </section>
  );
}
