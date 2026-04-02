"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import toast from "react-hot-toast";
import { STATUS_LABELS, STATUS_COLORS, BRIEF_STATUSES, formatDate, cn } from "@/lib/utils";

interface Brief {
  id: string;
  title: string;
  status: string;
  contactName: string;
  contactCompany?: string;
  budgetRange: string;
  createdAt: string;
  source: string;
  aiAnalysis?: {
    complexityScore: number;
    category: string;
    effortMin: number;
    effortMax: number;
  };
}

function BriefCard({
  brief,
  dragging,
}: {
  brief: Brief;
  dragging?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: brief.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const complexity = brief.aiAnalysis?.complexityScore ?? 0;
  const complexityColor =
    complexity <= 2 ? "bg-green-100 text-green-700" :
    complexity <= 3 ? "bg-yellow-100 text-yellow-700" :
    "bg-red-100 text-red-700";

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        "bg-white rounded-xl border border-gray-100 p-4 cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md transition-shadow",
        dragging && "opacity-50"
      )}
    >
      <Link
        href={`/dashboard/briefs/${brief.id}`}
        onClick={(e) => e.stopPropagation()}
        className="block"
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2">
            {brief.title}
          </h3>
          {brief.aiAnalysis && (
            <span
              className={cn(
                "text-xs px-1.5 py-0.5 rounded font-medium shrink-0",
                complexityColor
              )}
            >
              {complexity}/5
            </span>
          )}
        </div>

        <p className="text-xs text-gray-500 mb-2">
          {brief.contactName}
          {brief.contactCompany && ` · ${brief.contactCompany}`}
        </p>

        <div className="flex items-center justify-between text-xs text-gray-400">
          <span>{brief.budgetRange}</span>
          <span>{brief.aiAnalysis?.effortMin ?? "?"}-{brief.aiAnalysis?.effortMax ?? "?"}h</span>
        </div>

        {brief.aiAnalysis?.category && (
          <div className="mt-2">
            <span className="text-xs bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded">
              {brief.aiAnalysis.category.replace("_", " ")}
            </span>
          </div>
        )}

        <p className="text-xs text-gray-300 mt-2">{formatDate(brief.createdAt)}</p>
      </Link>
    </div>
  );
}

export default function BriefsKanban() {
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const fetchBriefs = useCallback(async () => {
    try {
      const res = await fetch("/api/briefs");
      const data = await res.json();
      setBriefs(data.items ?? []);
    } catch {
      toast.error("Failed to load briefs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBriefs();
    window.addEventListener("veloce:refresh", fetchBriefs);
    return () => window.removeEventListener("veloce:refresh", fetchBriefs);
  }, [fetchBriefs]);

  const briefsByStatus = BRIEF_STATUSES.reduce((acc, status) => {
    acc[status] = briefs.filter((b) => b.status === status);
    return acc;
  }, {} as Record<string, Brief[]>);

  const handleDragStart = (e: DragStartEvent) => {
    setActiveId(e.active.id as string);
  };

  const handleDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    setActiveId(null);

    if (!over) return;

    const draggedBrief = briefs.find((b) => b.id === active.id);
    if (!draggedBrief) return;

    // Find target column
    const targetStatus = BRIEF_STATUSES.find((s) => s === over.id);
    if (!targetStatus || targetStatus === draggedBrief.status) return;

    // Optimistic update
    setBriefs((prev) =>
      prev.map((b) =>
        b.id === draggedBrief.id ? { ...b, status: targetStatus } : b
      )
    );

    try {
      const res = await fetch(`/api/briefs/${draggedBrief.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: targetStatus }),
      });

      if (!res.ok) {
        // Revert
        setBriefs((prev) =>
          prev.map((b) =>
            b.id === draggedBrief.id ? { ...b, status: draggedBrief.status } : b
          )
        );
        toast.error("Failed to update status");
      } else {
        toast.success(`Moved to ${STATUS_LABELS[targetStatus]}`);
      }
    } catch {
      toast.error("Network error");
    }
  };

  const activeBrief = activeId ? briefs.find((b) => b.id === activeId) : null;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-400 text-sm animate-pulse">Loading briefs...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Project Briefs</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {briefs.length} total briefs
          </p>
        </div>
        <button
          onClick={fetchBriefs}
          className="text-sm text-indigo-600 hover:underline"
        >
          Refresh
        </button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {BRIEF_STATUSES.map((status) => {
            const statusBriefs = briefsByStatus[status] ?? [];
            return (
              <div
                key={status}
                id={status}
                className="flex-shrink-0 w-64 bg-gray-100 rounded-xl p-3"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className={cn("text-xs font-semibold px-2 py-1 rounded-full", STATUS_COLORS[status])}>
                    {STATUS_LABELS[status]}
                  </span>
                  <span className="text-xs text-gray-400 font-medium">
                    {statusBriefs.length}
                  </span>
                </div>

                <SortableContext
                  items={statusBriefs.map((b) => b.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-2 min-h-[100px]">
                    {statusBriefs.map((brief) => (
                      <BriefCard
                        key={brief.id}
                        brief={brief}
                        dragging={brief.id === activeId}
                      />
                    ))}
                    {statusBriefs.length === 0 && (
                      <div className="text-xs text-gray-400 text-center py-6">
                        No briefs
                      </div>
                    )}
                  </div>
                </SortableContext>
              </div>
            );
          })}
        </div>

        <DragOverlay>
          {activeBrief && <BriefCard brief={activeBrief} />}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
