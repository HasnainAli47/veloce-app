"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { formatDate, STATUS_LABELS, STATUS_COLORS, BRIEF_STATUSES, cn } from "@/lib/utils";

interface BriefDetail {
  id: string;
  title: string;
  description: string;
  budgetRange: string;
  timelineUrgency: string;
  contactName: string;
  contactEmail: string;
  contactCompany?: string;
  status: string;
  source: string;
  createdAt: string;
  aiAnalysis?: {
    features: string[];
    category: string;
    effortMin: number;
    effortMax: number;
    suggestedStack: string[];
    complexityScore: number;
    overrideReason?: string;
  };
  notes: {
    id: string;
    content: string;
    createdAt: string;
    user: { id: string; name: string; role: string };
  }[];
  events: {
    id: string;
    type: string;
    data: any;
    createdAt: string;
    user?: { id: string; name: string };
  }[];
}

export default function BriefDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const [brief, setBrief] = useState<BriefDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [sendingNote, setSendingNote] = useState(false);
  const [overrideMode, setOverrideMode] = useState(false);
  const [override, setOverride] = useState({
    effortMin: 0, effortMax: 0, complexityScore: 0, reason: "",
  });

  const user = session?.user as { id: string; role: string; name: string } | undefined;
  const isAdmin = user?.role === "ADMIN";

  useEffect(() => {
    fetch(`/api/briefs/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        setBrief(data);
        if (data.aiAnalysis) {
          setOverride({
            effortMin: data.aiAnalysis.effortMin,
            effortMax: data.aiAnalysis.effortMax,
            complexityScore: data.aiAnalysis.complexityScore,
            reason: "",
          });
        }
      })
      .catch(() => toast.error("Failed to load brief"))
      .finally(() => setLoading(false));
  }, [params.id]);

  const handleStatusChange = async (status: string) => {
    const res = await fetch(`/api/briefs/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setBrief((b) => b ? { ...b, status } : b);
      toast.success(`Status updated to ${STATUS_LABELS[status]}`);
    } else toast.error("Failed to update");
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    setSendingNote(true);
    const res = await fetch(`/api/briefs/${params.id}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: noteText }),
    });
    if (res.ok) {
      const note = await res.json();
      setBrief((b) => b ? { ...b, notes: [...b.notes, note] } : b);
      setNoteText("");
      toast.success("Note added");
    } else toast.error("Failed to add note");
    setSendingNote(false);
  };

  const handleOverride = async () => {
    if (!override.reason.trim()) {
      toast.error("Please provide a reason for the override");
      return;
    }
    const res = await fetch(`/api/briefs/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aiOverride: override }),
    });
    if (res.ok) {
      setBrief((b) =>
        b?.aiAnalysis
          ? {
              ...b,
              aiAnalysis: {
                ...b.aiAnalysis,
                effortMin: override.effortMin,
                effortMax: override.effortMax,
                complexityScore: override.complexityScore,
                overrideReason: override.reason,
              },
            }
          : b
      );
      setOverrideMode(false);
      toast.success("AI estimates updated");
    } else toast.error("Failed to update");
  };

  if (loading) return <div className="text-gray-400 text-sm animate-pulse p-8">Loading...</div>;
  if (!brief) return <div className="p-8 text-red-500">Brief not found</div>;

  const complexity = brief.aiAnalysis?.complexityScore ?? 0;

  return (
    <div className="max-w-5xl">
      <button
        onClick={() => router.push("/dashboard/briefs")}
        className="text-sm text-gray-500 hover:text-indigo-600 mb-4 flex items-center gap-1"
      >
        ← Back to briefs
      </button>

      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{brief.title}</h1>
          <div className="flex items-center gap-3 mt-2">
            <span className={cn("text-xs px-2 py-1 rounded-full font-medium", STATUS_COLORS[brief.status])}>
              {STATUS_LABELS[brief.status]}
            </span>
            <span className="text-xs text-gray-400">
              {brief.source === "WEBHOOK" ? "Via webhook" : "Via form"} ·{" "}
              {formatDate(brief.createdAt)}
            </span>
          </div>
        </div>

        {isAdmin && (
          <select
            value={brief.status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {BRIEF_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Brief + AI Analysis */}
        <div className="lg:col-span-3 space-y-5">
          {/* Brief */}
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <h2 className="font-semibold text-gray-700 mb-3">Project Brief</h2>
            <p className="text-gray-600 text-sm whitespace-pre-wrap">{brief.description}</p>
            <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
              <div>
                <span className="text-gray-400 text-xs">Budget</span>
                <p className="font-medium text-gray-700">{brief.budgetRange}</p>
              </div>
              <div>
                <span className="text-gray-400 text-xs">Timeline</span>
                <p className="font-medium text-gray-700">{brief.timelineUrgency}</p>
              </div>
              <div>
                <span className="text-gray-400 text-xs">Contact</span>
                <p className="font-medium text-gray-700">{brief.contactName}</p>
                <p className="text-xs text-gray-500">{brief.contactEmail}</p>
              </div>
              {brief.contactCompany && (
                <div>
                  <span className="text-gray-400 text-xs">Company</span>
                  <p className="font-medium text-gray-700">{brief.contactCompany}</p>
                </div>
              )}
            </div>
          </div>

          {/* AI Analysis */}
          {brief.aiAnalysis ? (
            <div className="bg-white rounded-xl border border-gray-100 p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-gray-700">AI Analysis</h2>
                <button
                  onClick={() => setOverrideMode(!overrideMode)}
                  className="text-xs text-indigo-600 hover:underline"
                >
                  {overrideMode ? "Cancel" : "Override estimates"}
                </button>
              </div>

              {overrideMode ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs text-gray-500">Min hours</label>
                      <input
                        type="number"
                        value={override.effortMin}
                        onChange={(e) => setOverride((o) => ({ ...o, effortMin: +e.target.value }))}
                        className="w-full border rounded px-2 py-1 text-sm mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500">Max hours</label>
                      <input
                        type="number"
                        value={override.effortMax}
                        onChange={(e) => setOverride((o) => ({ ...o, effortMax: +e.target.value }))}
                        className="w-full border rounded px-2 py-1 text-sm mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500">Complexity (1-5)</label>
                      <input
                        type="number"
                        min={1} max={5}
                        value={override.complexityScore}
                        onChange={(e) => setOverride((o) => ({ ...o, complexityScore: +e.target.value }))}
                        className="w-full border rounded px-2 py-1 text-sm mt-1"
                      />
                    </div>
                  </div>
                  <input
                    placeholder="Reason for override (required)"
                    value={override.reason}
                    onChange={(e) => setOverride((o) => ({ ...o, reason: e.target.value }))}
                    className="w-full border rounded px-3 py-2 text-sm"
                  />
                  <button
                    onClick={handleOverride}
                    className="bg-indigo-600 text-white text-sm px-4 py-2 rounded-lg"
                  >
                    Save Override
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="bg-indigo-50 rounded-lg p-3">
                      <p className="text-2xl font-bold text-indigo-700">{complexity}</p>
                      <p className="text-xs text-gray-500 mt-1">Complexity / 5</p>
                    </div>
                    <div className="bg-green-50 rounded-lg p-3">
                      <p className="text-lg font-bold text-green-700">
                        {brief.aiAnalysis.effortMin}-{brief.aiAnalysis.effortMax}h
                      </p>
                      <p className="text-xs text-gray-500 mt-1">Effort estimate</p>
                    </div>
                    <div className="bg-purple-50 rounded-lg p-3">
                      <p className="text-sm font-bold text-purple-700">
                        {brief.aiAnalysis.category.replace("_", " ")}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">Category</p>
                    </div>
                  </div>

                  {brief.aiAnalysis.overrideReason && (
                    <p className="text-xs text-amber-600 bg-amber-50 px-3 py-2 rounded">
                      Estimates overridden: {brief.aiAnalysis.overrideReason}
                    </p>
                  )}

                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-2">Extracted Features</p>
                    <ul className="space-y-1">
                      {(brief.aiAnalysis.features as string[]).map((f, i) => (
                        <li key={i} className="text-sm text-gray-600 flex gap-2">
                          <span className="text-indigo-400 shrink-0">•</span>
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-2">Suggested Stack</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(brief.aiAnalysis.suggestedStack as string[]).map((s, i) => (
                        <span key={i} className="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-100 p-5 text-sm text-gray-400 text-center">
              AI analysis in progress...
            </div>
          )}
        </div>

        {/* Right: Notes + Timeline */}
        <div className="lg:col-span-2 space-y-5">
          {/* Notes */}
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <h2 className="font-semibold text-gray-700 mb-3">Internal Notes</h2>
            <div className="space-y-3 max-h-80 overflow-y-auto mb-4">
              {brief.notes.length === 0 && (
                <p className="text-xs text-gray-400 text-center py-4">No notes yet</p>
              )}
              {brief.notes.map((note) => (
                <div key={note.id} className="bg-gray-50 rounded-lg p-3">
                  <p className="text-sm text-gray-700">{note.content}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {note.user.name} · {formatDate(note.createdAt)}
                  </p>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleAddNote()}
                placeholder="Add a note..."
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                onClick={handleAddNote}
                disabled={sendingNote || !noteText.trim()}
                className="bg-indigo-600 text-white text-sm px-3 py-2 rounded-lg disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </div>

          {/* Event Timeline */}
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <h2 className="font-semibold text-gray-700 mb-3">Timeline</h2>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {brief.events.map((event) => (
                <div key={event.id} className="flex gap-2.5 text-sm">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-2 shrink-0" />
                  <div>
                    <p className="text-gray-600">
                      {event.type === "STATUS_CHANGE" &&
                        `Status: ${event.data.from ?? "—"} → ${event.data.to}`}
                      {event.type === "NOTE_ADDED" && "Note added"}
                      {event.type === "AI_ANALYZED" &&
                        `AI analyzed — complexity ${event.data.complexityScore}/5`}
                      {event.type === "ASSIGNMENT" && "Reviewer assigned"}
                    </p>
                    <p className="text-xs text-gray-400">
                      {event.user?.name && `${event.user.name} · `}
                      {formatDate(event.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
