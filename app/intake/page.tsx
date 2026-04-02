"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { BUDGET_RANGES, TIMELINE_OPTIONS } from "@/lib/utils";

export default function IntakePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    title: "",
    description: "",
    budgetRange: "",
    timelineUrgency: "",
    contactName: "",
    contactEmail: "",
    contactCompany: "",
  });

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setErrors((err) => ({ ...err, [e.target.name]: "" }));
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!form.title.trim() || form.title.length < 3)
      newErrors.title = "Title must be at least 3 characters";
    if (!form.description.trim() || form.description.length < 20)
      newErrors.description = "Description must be at least 20 characters";
    if (!form.budgetRange) newErrors.budgetRange = "Please select a budget range";
    if (!form.timelineUrgency)
      newErrors.timelineUrgency = "Please select a timeline";
    if (!form.contactName.trim())
      newErrors.contactName = "Your name is required";
    if (!form.contactEmail.trim() || !form.contactEmail.includes("@"))
      newErrors.contactEmail = "Valid email required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (res.status === 429) {
        toast.error("Too many submissions. Please wait a minute.");
        return;
      }

      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error ?? "Submission failed");
        return;
      }

      setSubmitted(true);
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-white flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-10 max-w-md w-full text-center">
          <div className="text-5xl mb-4">✅</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Brief received!</h2>
          <p className="text-gray-500 mb-6">
            Our AI is analyzing your project now. You'll hear from us within 1-2
            business days.
          </p>
          <button
            onClick={() => {
              setSubmitted(false);
              setForm({
                title: "", description: "", budgetRange: "",
                timelineUrgency: "", contactName: "", contactEmail: "", contactCompany: "",
              });
            }}
            className="text-indigo-600 hover:underline font-medium"
          >
            Submit another brief
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-white py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-gray-900 mb-3">
            Start your project
          </h1>
          <p className="text-gray-500 text-lg">
            Tell us about your idea. Our AI will analyze it and estimate scope
            instantly.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl shadow-lg p-8 space-y-6"
          noValidate
        >
          {/* Project Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Project Title <span className="text-red-500">*</span>
            </label>
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="e.g. AI-powered customer support chatbot"
              className={`w-full border rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                errors.title ? "border-red-400" : "border-gray-200"
              }`}
            />
            {errors.title && (
              <p className="text-red-500 text-xs mt-1">{errors.title}</p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Project Description <span className="text-red-500">*</span>
            </label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={5}
              placeholder="Describe your project in detail. What problem does it solve? Who are the users? What features do you need?"
              className={`w-full border rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none ${
                errors.description ? "border-red-400" : "border-gray-200"
              }`}
            />
            <div className="flex justify-between mt-1">
              {errors.description ? (
                <p className="text-red-500 text-xs">{errors.description}</p>
              ) : (
                <span />
              )}
              <span className="text-xs text-gray-400">
                {form.description.length}/5000
              </span>
            </div>
          </div>

          {/* Budget + Timeline row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Budget Range <span className="text-red-500">*</span>
              </label>
              <select
                name="budgetRange"
                value={form.budgetRange}
                onChange={handleChange}
                className={`w-full border rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white ${
                  errors.budgetRange ? "border-red-400" : "border-gray-200"
                }`}
              >
                <option value="">Select range...</option>
                {BUDGET_RANGES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              {errors.budgetRange && (
                <p className="text-red-500 text-xs mt-1">{errors.budgetRange}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Timeline Urgency <span className="text-red-500">*</span>
              </label>
              <select
                name="timelineUrgency"
                value={form.timelineUrgency}
                onChange={handleChange}
                className={`w-full border rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white ${
                  errors.timelineUrgency ? "border-red-400" : "border-gray-200"
                }`}
              >
                <option value="">Select timeline...</option>
                {TIMELINE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {errors.timelineUrgency && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.timelineUrgency}
                </p>
              )}
            </div>
          </div>

          {/* Contact info */}
          <div className="border-t pt-6">
            <p className="text-sm font-medium text-gray-700 mb-4">
              Your contact info
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  name="contactName"
                  value={form.contactName}
                  onChange={handleChange}
                  placeholder="John Smith"
                  className={`w-full border rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    errors.contactName ? "border-red-400" : "border-gray-200"
                  }`}
                />
                {errors.contactName && (
                  <p className="text-red-500 text-xs mt-1">{errors.contactName}</p>
                )}
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  name="contactEmail"
                  type="email"
                  value={form.contactEmail}
                  onChange={handleChange}
                  placeholder="john@company.com"
                  className={`w-full border rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    errors.contactEmail ? "border-red-400" : "border-gray-200"
                  }`}
                />
                {errors.contactEmail && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.contactEmail}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-sm text-gray-600 mb-1">
                Company (optional)
              </label>
              <input
                name="contactCompany"
                value={form.contactCompany}
                onChange={handleChange}
                placeholder="Acme Inc."
                className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            {loading ? "Analyzing your project..." : "Submit Project Brief →"}
          </button>

          <p className="text-xs text-gray-400 text-center">
            Our AI will analyze your brief instantly. No spam.
          </p>
        </form>
      </div>
    </div>
  );
}
