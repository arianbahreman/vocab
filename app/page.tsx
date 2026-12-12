import { Suspense } from "react";
import { isLocale } from "../src/features/vocabulary/shared/domain/locale.ts";
import Link from "next/link";
import { LibraryBrowser } from "./library-browser.tsx";
import { libsqlClient } from "../src/features/vocabulary/shared/infrastructure/libsql/client.ts";
import { LibsqlVocabularyRepository } from "../src/features/vocabulary/shared/infrastructure/libsql/vocabulary-repository.ts";

const repository = new LibsqlVocabularyRepository(libsqlClient);
type PageSearchParams = Promise<{ locale?: string; type?: string; q?: string }>;

export default function Home({ searchParams }: { searchParams: PageSearchParams }) {
  return (
    <main className="library-shell min-h-screen px-[17px] sm:px-7">
      <header className="topbar mx-auto flex w-full max-w-[1120px] items-center justify-between">
        <Link className="brand" href="/" aria-label="Lexicon home">
          <span className="brand-mark" aria-hidden="true">L</span>
          <span>lexicon</span>
        </Link>
        <span className="topbar-note">A quiet place for words</span>
      </header>

      <section className="library-content mx-auto w-full max-w-[760px]" aria-labelledby="page-title">
        <div className="page-intro">
          <p className="eyebrow">YOUR PERSONAL COLLECTION</p>
          <div className="title-row">
            <div>
              <h1 id="page-title">Your vocabulary</h1>
              <p className="intro-copy">Every word, phrase, and small discovery in one place.</p>
            </div>
          </div>
        </div>

        <Suspense fallback={<LibraryFallback />}>
          <LibrarySection searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}

async function LibrarySection({ searchParams }: { searchParams: PageSearchParams }) {
  const params = await searchParams;
  const locale = params.locale && isLocale(params.locale) ? params.locale : "en";
  const selectedType = ["all", "noun", "verb", "adjective", "phrase"].includes(params.type ?? "") ? params.type! : "all";
  const query = params.q?.trim().slice(0, 120) ?? "";
  const forms = await repository.browseForms({
    locale,
    query: query || undefined,
  });

  return (
    <>
      <LibraryBrowser key={`${locale}:${selectedType}:${query}`} forms={forms} locale={locale} selectedType={selectedType} query={query} />

      <footer className="page-footer">
        <span>{localeName(locale)} collection</span>
        <span>Read-only library</span>
      </footer>
    </>
  );
}

function LibraryFallback() {
  return (
    <div className="library-browser" aria-busy="true" aria-label="Loading vocabulary">
      <div className="empty-state">
        <span className="empty-mark" aria-hidden="true">⌕</span>
        <h3>Loading your vocabulary…</h3>
      </div>
    </div>
  );
}

function localeName(locale: string): string {
  return locale === "zh-Hans" ? "中文 · 简体" : locale === "fr" ? "Français" : "English";
}
