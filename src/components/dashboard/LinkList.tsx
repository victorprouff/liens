"use client";

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { useState, useEffect } from "react";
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
  const [showForm, setShowForm] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = links.findIndex((l) => l.id === active.id);
    const newIndex = links.findIndex((l) => l.id === over.id);
    const reordered = arrayMove(links, oldIndex, newIndex);
    update(() => reordered);

    await fetch("/api/links/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: reordered.map((l) => l.id) }),
    });
  }

  function handleAdd(link: LinkWithClicks) {
    update((prev) => [...prev, link]);
    setShowForm(false);
  }

  function handleDelete(id: string) {
    update((prev) => prev.filter((l) => l.id !== id));
  }

  function handleToggle(id: string, enabled: boolean) {
    update((prev) => prev.map((l) => (l.id === id ? { ...l, enabled } : l)));
  }

  function handleUpdate(id: string, data: { title?: string; url?: string; showPreview?: boolean; metadata?: unknown; startsAt?: Date | null; endsAt?: Date | null }) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    update((prev) => prev.map((l) => (l.id === id ? { ...l, ...(data as any) } : l)));
  }

  async function handleAddSeparator() {
    const res = await fetch("/api/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "separator", title: "" }),
    });
    if (res.ok) {
      const link = await res.json();
      update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
    }
  }

  async function handleAddHours() {
    const res = await fetch("/api/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "hours", title: t("form.titlePlaceholder") }),
    });
    if (res.ok) {
      const link = await res.json();
      update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
    }
  }

  return (
    <div className="space-y-4">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={links.map((l) => l.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {links.map((link) =>
              link.type === "separator" ? (
                <SortableSeparator key={link.id} link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "text" ? (
                <SortableText key={link.id} link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "hours" ? (
                <SortableHours key={link.id} link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "address" ? (
                <SortableAddress key={link.id} link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "socials" ? (
                <SortableSocials key={link.id} link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "announcement" ? (
                <SortableAnnouncement key={link.id} link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "form" ? (
                <SortableContactForm key={link.id} link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "events" ? (
                <SortableEvents key={link.id} link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "menu" ? (
                <SortableMenu key={link.id} link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "payment" ? (
                <SortablePayment key={link.id} link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "review" ? (
                <SortableReview key={link.id} link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "booking" ? (
                <SortableBooking key={link.id} link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "contact" ? (
                <SortableContact key={link.id} link={link} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : link.type === "media" ? (
                <SortableMedia key={link.id} link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              ) : (
                <SortableLink key={link.id} link={link} isPremium={isPremium} onDelete={handleDelete} onToggle={handleToggle} onUpdate={handleUpdate} />
              )
            )}
          </div>
        </SortableContext>
      </DndContext>

      {links.length === 0 && !showForm && (
        <p className="text-center text-gray-400 dark:text-gray-600 py-12 text-sm">
          {t("empty")}
        </p>
      )}

      {showForm ? (
        <LinkForm onAdd={handleAdd} onCancel={() => setShowForm(false)} />
      ) : (
        <div id="add-block" className="grid grid-cols-3 gap-2 scroll-mt-24">
          <button
            onClick={() => setShowForm(true)}
            className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {t("addLink")}
          </button>
          <button
            onClick={handleAddSeparator}
            className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {t("addSeparator")}
          </button>
          <button
            onClick={async () => {
              const res = await fetch("/api/links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: "text", title: "" }),
              });
              if (res.ok) {
                const link = await res.json();
                update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
              }
            }}
            className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {t("addText")}
          </button>
          <button
            onClick={handleAddHours}
            className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {t("addHours")}
          </button>
          <button
            onClick={async () => {
              const res = await fetch("/api/links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: "address", title: "" }),
              });
              if (res.ok) {
                const link = await res.json();
                update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
              }
            }}
            className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {t("addAddress")}
          </button>
          <button
            onClick={async () => {
              const res = await fetch("/api/links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: "socials", title: "" }),
              });
              if (res.ok) {
                const link = await res.json();
                update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
              }
            }}
            className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {t("addSocials")}
          </button>
          <button
            onClick={async () => {
              const res = await fetch("/api/links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: "contact", title: tContact("defaultTitle") }),
              });
              if (res.ok) {
                const link = await res.json();
                update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
              }
            }}
            className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {t("addContact")}
          </button>
          <button
            onClick={async () => {
              const res = await fetch("/api/links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: "booking", title: tBooking("defaultTitle") }),
              });
              if (res.ok) {
                const link = await res.json();
                update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
              }
            }}
            className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {t("addBooking")}
          </button>
          <button
            onClick={async () => {
              const res = await fetch("/api/links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: "review", title: tReview("defaultTitle") }),
              });
              if (res.ok) {
                const link = await res.json();
                update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
              }
            }}
            className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {t("addReview")}
          </button>
          <button
            onClick={async () => {
              const res = await fetch("/api/links", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: "payment", title: tPayment("defaultTitle") }),
              });
              if (res.ok) {
                const link = await res.json();
                update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
              }
            }}
            className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            {t("addPayment")}
          </button>
          {isPremium && (
            <button
              onClick={async () => {
                const res = await fetch("/api/links", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ type: "media", title: t("defaultMediaTitle") }),
                });
                if (res.ok) {
                  const link = await res.json();
                  update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
                }
              }}
              className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
            >
              {t("addMedia")}
            </button>
          )}
          {isPremium && (
            <button
              onClick={async () => {
                const res = await fetch("/api/links", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ type: "announcement", title: t("defaultAnnouncementTitle") }),
                });
                if (res.ok) {
                  const link = await res.json();
                  update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
                }
              }}
              className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
            >
              {t("addAnnouncement")}
            </button>
          )}
          {isPremium && (
            <button
              onClick={async () => {
                const res = await fetch("/api/links", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ type: "menu", title: t("defaultMenuTitle") }),
                });
                if (res.ok) {
                  const link = await res.json();
                  update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
                }
              }}
              className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
            >
              {t("addMenu")}
            </button>
          )}
          {isPremium && (
            <button
              onClick={async () => {
                const res = await fetch("/api/links", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ type: "events", title: t("defaultEventsTitle") }),
                });
                if (res.ok) {
                  const link = await res.json();
                  update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
                }
              }}
              className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
            >
              {t("addEvents")}
            </button>
          )}
          {isPremium && (
            <button
              onClick={async () => {
                const res = await fetch("/api/links", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ type: "form", title: t("defaultFormTitle") }),
                });
                if (res.ok) {
                  const link = await res.json();
                  update((prev) => [...prev, { ...link, _count: { clicks: 0 } }]);
                }
              }}
              className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 py-4 text-sm text-gray-500 dark:text-gray-500 hover:border-gray-400 dark:hover:border-gray-600 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
            >
              {t("addForm")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
