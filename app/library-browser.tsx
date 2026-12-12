"use client";

import { useState } from "react";
import type { LexicalForm, Locale, PartOfSpeech } from "../src/features/vocabulary/shared/domain/form.ts";
import { SUPPORTED_LOCALES } from "../src/features/vocabulary/shared/domain/locale.ts";
import { Badge } from "../src/components/ui/badge.tsx";
import { Button } from "../src/components/ui/button.tsx";
import {
  Select,
  SelectContent,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from "../src/components/ui/select.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../src/components/ui/tabs.tsx";

const categories: { value: "all" | PartOfSpeech; label: string }[] = [
  { value: "all", label: "All entries" },
  { value: "noun", label: "Nouns" },
  { value: "verb", label: "Verbs" },
  { value: "adjective", label: "Adjectives" },
  { value: "phrase", label: "Phrases" },
];

export function LibraryBrowser({
  forms,
  locale,
  selectedType,
  query,
}: {
  forms: LexicalForm[];
  locale: Locale;
  selectedType: string;
  query: string;
}) {
  const [activeType, setActiveType] = useState(selectedType);
  const visibleForms = filterForms(forms, activeType);

  return (
    <Tabs className="library-browser" value={activeType} onValueChange={setActiveType}>
      <form className="filters-panel" action="/" method="get">
        <input type="hidden" name="type" value={activeType} />
        <div className="search-field">
          <label className="sr-only" htmlFor="vocab-search">Search vocabulary</label>
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input
            id="vocab-search"
            name="q"
            type="search"
            placeholder="Search a word or phrase…"
            defaultValue={query}
            maxLength={120}
          />
          <Button type="submit">Search</Button>
        </div>
        <div className="locale-field">
          <label id="locale-label">Language</label>
          <Select name="locale" defaultValue={locale}>
            <SelectTrigger aria-labelledby="locale-label">
              <SelectValue />
              <SelectIcon aria-hidden="true">⌄</SelectIcon>
            </SelectTrigger>
            <SelectPortal>
              <SelectContent position="popper" sideOffset={7}>
                <SelectViewport>
                  {SUPPORTED_LOCALES.map((supportedLocale) => (
                    <SelectItem key={supportedLocale} value={supportedLocale}>
                      <SelectItemText>{localeName(supportedLocale)}</SelectItemText>
                      <SelectItemIndicator aria-hidden="true">✓</SelectItemIndicator>
                    </SelectItem>
                  ))}
                </SelectViewport>
              </SelectContent>
            </SelectPortal>
          </Select>
        </div>
      </form>

      <TabsList className="category-nav" aria-label="Filter by part of speech">
        {categories.map((category) => (
          <TabsTrigger className="category-link" key={category.value} value={category.value}>
            {category.label}
          </TabsTrigger>
        ))}
      </TabsList>

      <div className="list-heading">
        <h2>{activeType === "all" ? "All entries" : categoryLabel(activeType)}</h2>
        <span>{visibleForms.length} {visibleForms.length === 1 ? "entry" : "entries"} · Sorted alphabetically</span>
      </div>

      {categories.map((category) => {
        const categoryForms = filterForms(forms, category.value);
        return (
          <TabsContent className="entry-panel" key={category.value} value={category.value}>
            {categoryForms.length ? (
              <ul className="entry-list">
                {categoryForms.map((form) => <EntryRow key={form.id} form={form} />)}
              </ul>
            ) : (
              <div className="empty-state">
                <span className="empty-mark" aria-hidden="true">⌕</span>
                <h3>{query || forms.length > 0 || activeType !== "all"
                  ? "No matches found"
                  : `No ${localeEnglishName(locale)} entries yet`}</h3>
                <p>{query || forms.length > 0 || activeType !== "all"
                  ? "Try another search or choose a different category."
                  : `There are no vocabulary entries stored for ${localeEnglishName(locale)} yet.`}</p>
                {query && <a href={`/?locale=${encodeURIComponent(locale)}`}>Clear search</a>}
              </div>
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}

function EntryRow({ form }: { form: LexicalForm }) {
  const preferredLocalization = form.localizations.find((item) => item.locale === form.locale)
    ?? form.localizations[0];
  const otherHeadwords = form.localizations
    .filter((item) => item.locale !== form.locale)
    .map((item) => item.headword)
    .filter((headword) => headword && headword !== form.lemma);
  const detailLabels = getDetailLabels(form);

  return (
    <li className="entry-card">
      <div className="entry-main">
        <div className="entry-title-line">
          <h3 lang={form.locale}>{form.lemma}</h3>
          <Badge className={`part-badge ${form.partOfSpeech}`}>{categoryLabel(form.partOfSpeech)}</Badge>
          <Badge className={`status-badge ${form.status}`}>{form.status}</Badge>
        </div>
        {preferredLocalization?.definition && <p className="entry-definition">{preferredLocalization.definition}</p>}
        {otherHeadwords.length > 0 && (
          <p className="translations"><span>Also</span> {otherHeadwords.join(" · ")}</p>
        )}
        {detailLabels.length > 0 && (
          <ul className="detail-list" aria-label={`${categoryLabel(form.partOfSpeech)} details`}>
            {detailLabels.map((label) => <li key={label}>{label}</li>)}
          </ul>
        )}
        {(preferredLocalization?.usageNote || preferredLocalization?.exampleText) && (
          <p className="entry-example">
            {preferredLocalization.usageNote && <span>{preferredLocalization.usageNote}</span>}
            {preferredLocalization.exampleText && <em lang={form.locale}>{preferredLocalization.exampleText}</em>}
          </p>
        )}
      </div>
    </li>
  );
}

function getDetailLabels(form: LexicalForm): string[] {
  if (!form.details) return [];
  switch (form.partOfSpeech) {
    case "noun":
      return [form.details.gender, form.details.pluralLemma ? `plural: ${form.details.pluralLemma}` : undefined]
        .filter((value): value is string => Boolean(value));
    case "verb": {
      const principalParts = Object.entries(form.details.principalParts ?? {})
        .filter(([, value]) => value)
        .map(([key, value]) => `${key}: ${value}`);
      return [form.details.infinitive ? `infinitive: ${form.details.infinitive}` : undefined, ...principalParts]
        .filter((value): value is string => Boolean(value));
    }
    case "adjective":
      return [
        form.details.comparative ? `comparative: ${form.details.comparative}` : undefined,
        form.details.superlative ? `superlative: ${form.details.superlative}` : undefined,
      ].filter((value): value is string => Boolean(value));
    case "phrase":
      return [form.details.subtype, form.details.literalMeaning ? `literally: ${form.details.literalMeaning}` : undefined]
        .filter((value): value is string => Boolean(value));
  }
}

function filterForms(forms: LexicalForm[], type: string): LexicalForm[] {
  return type === "all" ? forms : forms.filter((form) => form.partOfSpeech === type);
}

function localeName(locale: string): string {
  return locale === "zh-Hans" ? "中文 · 简体" : locale === "fr" ? "Français" : "English";
}

function localeEnglishName(locale: Locale): string {
  return locale === "zh-Hans" ? "Simplified Chinese" : locale === "fr" ? "French" : "English";
}

function categoryLabel(value: string): string {
  return value === "noun" ? "Noun" : value === "verb" ? "Verb" : value === "adjective" ? "Adjective" : value === "phrase" ? "Phrase" : value;
}
