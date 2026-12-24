"use client";

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { useState, useEffect, Fragment } from "react";
import { SortableLink } from "./SortableLink";
import { SortableSeparator } from "./SortableSeparator";
import { SortableHours } from "./SortableHours";
import { SortableAddress } from "./SortableAddress";
import { SortableSocials } from "./SortableSocials";
import { SortableMedia } from "./SortableMedia";
import { SortableContact } from "./SortableContact";
import { SortableAnnouncement } from "./SortableAnnouncement";
import { SortableMenu } from "./SortableMenu";
import { SortableEvents } from "./SortableEvents";
import { SortableContactForm } from "./SortableContactForm";
import { SortableBooking } from "./SortableBooking";
import { SortableReview } from "./SortableReview";
import { SortablePayment } from "./SortablePayment";
import { SortableText } from "./SortableText";
import { LinkForm } from "./LinkForm";
import NextLink from "next/link";
import type { Link } from "@prisma/client";
import { useTranslations } from "next-intl";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  initialLinks: LinkWithClicks[];
  userId: string;
  isPremium: boolean;
  onLinksChange?: (links: LinkWithClicks[]) => void;
}

export function LinkList({ initialLinks, isPremium, onLinksChange }: Props) {
  const t = useTranslations("links");
  const tContact = useTranslations("contact");
  const tBooking = useTranslations("booking");
  const tReview = useTranslations("review");
  const tPayment = useTranslations("payment");
  const [links, setLinks] = useState(initialLinks);

  useEffect(() => {
    onLinksChange?.(links);
    // onLinksChange is intentionally excluded — it's stable (useCallback) and
    // including it would trigger on every render unrelated to link changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [links]);

  function update(updater: (prev: LinkWithClicks[]) => LinkWithClicks[]) {
    setLinks(updater);
  }
  // Position where the "add" form/palette is open: null = closed,
  // "end" = bottom palette (link form), number = insert before that index.
  const [showForm, setShowForm] = useState(false);
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const [insertLinkForm, setInsertLinkForm] = useState(false);
  const [dragging, setDragging] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  type BlockType = { type: string; label: string; title: () => string; premium?: boolean };
  const blockTypes: BlockType[] = [
    { type: "separator", label: t("addSeparator"), title: () => "" },
    { type: "text", label: t("addText"), title: () => "" },
    { type: "hours", label: t("addHours"), title: () => t("form.titlePlaceholder") },
    { type: "address", label: t("addAddress"), title: () => "" },
    { type: "socials", label: t("addSocials"), title: () => "" },
    { type: "contact", label: t("addContact"), title: () => tContact("defaultTitle") },
    { type: "booking", label: t("addBooking"), title: () => tBooking("defaultTitle") },
    { type: "review", label: t("addReview"), title: () => tReview("defaultTitle") },
    { type: "payment", label: t("addPayment"), title: () => tPayment("defaultTitle") },
    { type: "media", label: t("addMedia"), title: () => t("defaultMediaTitle"), premium: true },
    { type: "announcement", label: t("addAnnouncement"), title: () => t("defaultAnnouncementTitle"), premium: true },
    { type: "menu", label: t("addMenu"), title: () => t("defaultMenuTitle"), premium: true },
    { type: "events", label: t("addEvents"), title: () => t("defaultEventsTitle"), premium: true },
    { type: "form", label: t("addForm"), title: () => t("defaultFormTitle"), premium: true },
  ].filter((b) => !b.premium || isPremium);

  async function persistOrder(ordered: LinkWithClicks[]) {
    await fetch("/api/links/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: ordered.map((l) => l.id) }),
    });
  }

  function handleDragStart(_event: DragStartEvent) {
    setDragging(true);
    closeInsert();
  }

  async function handleDragEnd(event: DragEndEvent) {
    setDragging(false);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = links.findIndex((l) => l.id === active.id);
    const newIndex = links.findIndex((l) => l.id === over.id);
    const reordered = arrayMove(links, oldIndex, newIndex);
    update(() => reordered);
    await persistOrder(reordered);
  }

  /** Adds a block created by the API (always appended server-side) at `index`, or at the end. */
  async function placeNewLink(link: LinkWithClicks, index: number | null) {
    if (index === null || index >= links.length) {
      update((prev) => [...prev, link]);
      return;
    }
    const next = [...links];
    next.splice(index, 0, link);
    update(() => next);
    await persistOrder(next);
  }

  async function createBlock(block: BlockType, index: number | null) {
    const res = await fetch("/api/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: block.type, title: block.title() }),
    });
    if (!res.ok) return;
    const link = await res.json();
    if (index !== null) closeInsert();
    await placeNewLink({ ...link, _count: { clicks: 0 } }, index);
  }

  function openInsert(index: number) {
    setShowForm(false);
    setInsertLinkForm(false);
    setInsertAt(index);
  }

  function closeInsert() {
    setInsertAt(null);
    setInsertLinkForm(false);
  }

  function handleAdd(link: LinkWithClicks) {
    update((prev) => [...prev, link]);
    setShowForm(false);
  }

  function handleDelete(id: string) {
    update((prev) => prev.filter((l) => l.id !== id));
  }

  function handleToggle(id: string, enabled: boolean) {
    update((prev) => prev.map((l) => (l.id === id ? { ...l, enabled, isExample: false } : l)));
  }

  function handleUpdate(id: string, data: { title?: string; url?: string; showPreview?: boolean; metadata?: unknown; startsAt?: Date | null; endsAt?: Date | null }) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    update((prev) => prev.map((l) => (l.id === id ? { ...l, ...(data as any), isExample: false } : l)));
  }

  const paletteButton =
    "rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors";

  function renderPalette(index: number | null, onLink: () => void) {
    return (
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={onLink} className={paletteButton}>
          {t("addLink")}
        </button>
        {blockTypes.map((block) => (
          <button key={block.type} type="button" onClick={() => createBlock(block, index)} className={paletteButton}>
            {block.label}
          </button>
        ))}
      </div>
    );
  }

  function renderInsertPanel(index: number) {
    return (
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/60 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{t("insertHere")}</p>
          <button
            type="button"
            onClick={closeInsert}
            aria-label={t("form.cancel")}
            className="rounded-md px-2 py-0.5 text-sm text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
          >
            ✕
          </button>
        </div>
        {insertLinkForm ? (
          <LinkForm
            onAdd={async (link) => {
              closeInsert();
              await placeNewLink(link, index);
            }}
            onCancel={() => setInsertLinkForm(false)}
          />
        ) : (
          renderPalette(index, () => setInsertLinkForm(true))
        )}
      </div>
    );
  }

  /** Thin "+" between two blocks: shown on hover with a mouse, always visible on touch screens. */
  function renderInsertSlot(index: number) {
    if (dragging || insertAt !== null) return null;
    return (
      <div className="group absolute inset-x-0 -top-3 z-10 flex h-4 items-center justify-center">
        <div className="absolute inset-x-6 top-1/2 h-px bg-gray-300 dark:bg-gray-600 opacity-0 transition-opacity group-hover:opacity-100" />
        <button
          type="button"
          onClick={() => openInsert(index)}
          aria-label={t("insertHere")}
          title={t("insertHere")}
          className="relative flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs leading-none text-gray-500 dark:text-gray-400 shadow-sm opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 hover:border-gray-500 hover:text-gray-800 dark:hover:text-gray-100"
        >
          +
        </button>
      </div>
    );
  }

  function renderLink(link: LinkWithClicks) {
    return link.type === "separator" ? (
      <SortableSeparator link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "text" ? (
      <SortableText link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "hours" ? (
      <SortableHours link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "address" ? (
      <SortableAddress link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "socials" ? (
      <SortableSocials link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "announcement" ? (
      <SortableAnnouncement link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "form" ? (
      <SortableContactForm link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "events" ? (
      <SortableEvents link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "menu" ? (
      <SortableMenu link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "payment" ? (
      <SortablePayment link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "review" ? (
      <SortableReview link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "booking" ? (
      <SortableBooking link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "contact" ? (
      <SortableContact link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : link.type === "media" ? (
      <SortableMedia link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    ) : (
      <SortableLink link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
    );
  }

  return (
    <div className="space-y-4">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setDragging(false)}
      >
        <SortableContext items={links.map((l) => l.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2 pt-1">
            {links.map((link, index) => (
              <Fragment key={link.id}>
                {insertAt === index && renderInsertPanel(index)}
                <div className="relative">
                  {renderInsertSlot(index)}
                  {renderLink(link)}
                </div>
              </Fragment>
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {links.length === 0 && !showForm && (
        <div className="py-10 text-center space-y-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">{t("empty")}</p>
          <NextLink
            href="/dashboard/start"
            className="inline-flex min-h-11 items-center rounded-lg bg-gray-900 dark:bg-white px-4 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors"
          >
            {t("emptyStart")}
          </NextLink>
        </div>
      )}

      {showForm ? (
        <LinkForm onAdd={handleAdd} onCancel={() => setShowForm(false)} />
      ) : (
        <div id="add-block" className="scroll-mt-24">
          {renderPalette(null, () => {
            closeInsert();
            setShowForm(true);
          })}
        </div>
      )}
    </div>
  );
}
