"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Link } from "@prisma/client";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface Props {
  link: LinkWithClicks;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
}

export function SortableLink({ link, onDelete, onToggle }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: link.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  async function handleDelete() {
    await fetch(`/api/links/${link.id}`, { method: "DELETE" });
    onDelete(link.id);
  }

  async function handleToggle() {
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !link.enabled }),
    });
    if (res.ok) onToggle(link.id, !link.enabled);
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3"
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab text-gray-300 hover:text-gray-500 touch-none"
        aria-label="Réorganiser"
      >
        ⠿
      </button>

      <div className="flex-1 min-w-0">
        <p className={`font-medium text-sm truncate ${!link.enabled ? "text-gray-400" : "text-gray-900"}`}>
          {link.title}
        </p>
        <p className="text-xs text-gray-400 truncate">{link.url}</p>
      </div>

      <span className="text-xs text-gray-400 tabular-nums whitespace-nowrap">
        {link._count.clicks} clics
      </span>

      <button
        onClick={handleToggle}
        className={`text-sm ${link.enabled ? "text-green-500 hover:text-green-700" : "text-gray-300 hover:text-gray-500"}`}
        title={link.enabled ? "Désactiver" : "Activer"}
      >
        {link.enabled ? "●" : "○"}
      </button>

      <button
        onClick={handleDelete}
        className="text-gray-300 hover:text-red-500 transition-colors text-sm"
        title="Supprimer"
      >
        ✕
      </button>
    </div>
  );
}
