"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";
import { useRouter } from "next/navigation";
import { ArrowLeft, Upload, CheckCircle, FileText } from "lucide-react";
import Image from "next/image";
import { isPdfUrl, openPdf } from "@/app/components/DocumentPreview";

export default function EmployeeDetails() {
  const { user, token } = useAuth();
  const router = useRouter();
  const invalidate = useInvalidate();

  // ---------------------------
  // Text form data
  // ---------------------------
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    contact: "",
  });
  // Optional details; the edits sit over what's saved (blank keeps what's on file)
  const savedQ = useApiQuery<{ details?: Record<string, string> }>("/api/employee/details/me");
  const [moreEdits, setMoreEdits] = useState<Record<string, string>>({});
  const more = (key: string) => moreEdits[key] ?? savedQ.data?.details?.[key] ?? "";
  const setMore = (key: string, value: string) => setMoreEdits((p) => ({ ...p, [key]: value }));

  // ---------------------------
  // Files for upload (REAL File objects)
  // ---------------------------
  const [files, setFiles] = useState<{
    photo: File | null;
    aadhaar: File | null;
    pan: File | null;
  }>({
    photo: null,
    aadhaar: null,
    pan: null,
  });

  // ---------------------------
  // Preview URLs (UI only)
  // ---------------------------
  const [previews, setPreviews] = useState<{
    photo?: string;
    aadhaar?: string;
    pan?: string;
  }>({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ---------------------------
  // Prefill data
  // ---------------------------
  // useEffect(() => {
  //   if (!user || user.role !== "EMPLOYEE") {
  //     router.push("/employee/login");
  //     return;
  //   }

  //   setFormData({
  //     name: user.name || "",
  //     email: user.email || "",
  //     contact: "",
  //   });
  // }, [user, router]);

  useEffect(() => {
    if (!user || user.role !== "EMPLOYEE") {
      router.push("/employee/login");
      return;
    }

    if (user.profile) {
      setFormData({
        name: user.profile.name || user.name || "",
        email: user.profile.email || user.email || "",
        contact: user.profile.phone || "",
      });

      // 🔹 Existing previews from backend
      setPreviews({
        photo: user.profile.photo?.url,
        aadhaar: user.profile.aadhaar?.url,
        pan: user.profile.pan?.url,
      });
    } else {
      setFormData({
        name: user.name || "",
        email: user.email || "",
        contact: "",
      });
    }
  }, [user, router]);

  // ---------------------------
  // Cleanup preview URLs
  // ---------------------------
  useEffect(() => {
    return () => {
      Object.values(previews).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [previews]);

  // ---------------------------
  // Text input handler
  // ---------------------------
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // ---------------------------
  // File handler (UPLOAD + PREVIEW)
  // ---------------------------
  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: "photo" | "aadhaar" | "pan",
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 1️⃣ Store File object for backend
    setFiles((prev) => ({
      ...prev,
      [field]: file,
    }));

    // 2️⃣ Create preview URL for UI
    const previewUrl = URL.createObjectURL(file);

    setPreviews((prev) => ({
      ...prev,
      [field]: previewUrl,
    }));
  };

  // ---------------------------
  // Submit (multipart/form-data)
  // ---------------------------
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token) {
      setError("Not authenticated");
      return;
    }

    // FRONTEND GUARD (handle existing + new uploads)
    if (
      (!files.aadhaar && !previews.aadhaar) ||
      (!files.pan && !previews.pan)
    ) {
      setError("Please upload Aadhaar and PAN documents");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const payload = new FormData();

      payload.append("name", formData.name);
      payload.append("email", formData.email);
      payload.append("contact", formData.contact);
      for (const f of MORE_FIELDS) {
        let v = more(f.key).trim();
        if (f.key === "aadhaarNumber") v = v.replace(/\s+/g, "");
        if (f.upper) v = v.toUpperCase();
        if (v) payload.append(f.key, v);
      }

      if (files.aadhaar) {
        payload.append("aadhaar", files.aadhaar);
      }

      if (files.pan) {
        payload.append("pan", files.pan);
      }

      if (files.photo) {
        payload.append("photo", files.photo);
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/employee/details`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: payload,
        },
      );

      const text = await res.text();

      let data;
      try {
        data = JSON.parse(text);
      } catch {
        console.error("HTML response from server:", text);
        throw new Error("Server error. Please try again.");
      }

      if (!res.ok) {
        throw new Error(data.message || "Submission failed");
      }

      // The dashboard reads this to decide what to show
      invalidate("/api/employee/details/me");
      router.replace("/employee/dashboard");
    } catch (err: any) {
      console.error("SUBMIT ERROR:", err);
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <button
          onClick={() => router.back()}
          className="flex items-center text-gray-600 hover:text-gray-900 mb-6"
        >
          <ArrowLeft size={20} className="mr-2" />
          Back
        </button>

        <div className="bg-white rounded-xl shadow border">
          <div className="px-8 py-6 border-b bg-gray-50">
            <h1 className="text-2xl font-bold">Employee Details</h1>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-8">
            {/* Personal Info */}
            <div className="grid md:grid-cols-2 gap-6">
              <input
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="Full Name"
                className="input-field"
                required
              />

              <input
                name="email"
                value={formData.email}
                disabled
                className="input-field"
              />

              <input
                name="contact"
                value={formData.contact}
                onChange={handleInputChange}
                placeholder="Phone Number"
                className="input-field"
                required
              />
            </div>

            {/* More details, optional; HR can also fill these in */}
            {MORE_SECTIONS.map((section) => (
              <fieldset key={section.title} className="space-y-3">
                <legend className="text-sm font-semibold text-gray-900">{section.title}</legend>
                <div className="grid md:grid-cols-2 gap-6">
                  {section.fields.map((f) => (
                    <label key={f.key} className={`block text-sm font-medium text-gray-700 ${f.wide ? "md:col-span-2" : ""}`}>
                      {f.label}
                      {f.options ? (
                        <select value={more(f.key)} onChange={(e) => setMore(f.key, e.target.value)} className="input-field mt-1.5">
                          <option value="">Select</option>
                          {f.options.map(([v, l]) => (
                            <option key={v} value={v}>{l}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={f.type ?? "text"}
                          value={more(f.key)}
                          onChange={(e) => {
                            let v = e.target.value;
                            if (f.digits) v = v.replace(f.key === "aadhaarNumber" ? /[^\d\s]/g : /\D/g, "");
                            if (f.upper) v = v.toUpperCase();
                            setMore(f.key, v);
                          }}
                          placeholder={f.placeholder}
                          maxLength={f.max}
                          inputMode={f.digits ? "numeric" : undefined}
                          pattern={f.pattern}
                          title={f.title}
                          className={`input-field mt-1.5 ${f.mono ? "font-mono" : ""}`}
                        />
                      )}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <p className="-mt-4 text-xs text-gray-500">
              These are optional. PAN and Aadhaar are printed on your payslips; your bank details are used to pay your salary.
            </p>

            {/* Documents */}
            <div className="grid md:grid-cols-2 gap-8">
              {(["aadhaar", "photo", "pan"] as const).map((field) => (
                <div key={field}>
                  <label className="text-sm font-medium capitalize">
                    {field} Image
                  </label>

                  <div className="relative border-2 border-dashed rounded-lg p-4 mt-2 text-center">
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={(e) => handleFileUpload(e, field)}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />

                    {isPdfUrl(previews[field]) ? (
                      <div className="text-gray-500">
                        <FileText className="mx-auto mb-2 h-8 w-8 text-red-500" />
                        PDF on file · click to replace
                      </div>
                    ) : previews[field] ? (
                      <Image
                        src={previews[field]!}
                        alt={field}
                        width={300}
                        height={160}
                        className="object-cover rounded"
                      />
                    ) : (
                      <div className="text-gray-400">
                        <Upload className="mx-auto mb-2" />
                        Click to upload
                      </div>
                    )}
                  </div>
                  {isPdfUrl(previews[field]) && (
                    <button
                      type="button"
                      onClick={() => openPdf(previews[field]!)}
                      className="mt-2 text-xs font-medium text-blue-600 hover:underline"
                    >
                      Open PDF
                    </button>
                  )}
                </div>
              ))}
            </div>

            {error && (
              <div className="bg-red-50 text-red-700 p-3 rounded">{error}</div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={
                  submitting ||
                  (!files.aadhaar && !previews.aadhaar) ||
                  (!files.pan && !previews.pan)
                }
                className="btn-primary flex items-center gap-2"
              >
                <CheckCircle size={18} />
                {submitting ? "Saving..." : "Submit Details"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/* Optional details, same fields HR can edit */
interface MoreField {
  key: string;
  label: string;
  placeholder?: string;
  type?: string;
  options?: [string, string][];
  digits?: boolean;
  upper?: boolean;
  mono?: boolean;
  max?: number;
  pattern?: string;
  title?: string;
  wide?: boolean;
}

const MORE_SECTIONS: { title: string; fields: MoreField[] }[] = [
  {
    title: "Personal",
    fields: [
      { key: "dateOfBirth", label: "Date of birth", type: "date" },
      { key: "gender", label: "Gender", options: [["MALE", "Male"], ["FEMALE", "Female"], ["OTHER", "Other"]] },
      { key: "address", label: "Address", max: 300, wide: true },
    ],
  },
  {
    title: "ID numbers",
    fields: [
      { key: "panNumber", label: "PAN number", placeholder: "ABCDE1234F", upper: true, mono: true, max: 10, pattern: "[A-Za-z]{5}[0-9]{4}[A-Za-z]", title: "PAN looks like ABCDE1234F" },
      { key: "aadhaarNumber", label: "Aadhaar number", placeholder: "1234 5678 9012", digits: true, mono: true, max: 14, pattern: "[0-9]{4} ?[0-9]{4} ?[0-9]{4}", title: "Aadhaar is 12 digits" },
      { key: "uan", label: "UAN (PF), if you have one", placeholder: "12 digits", digits: true, mono: true, max: 12, pattern: "[0-9]{12}", title: "UAN is 12 digits" },
    ],
  },
  {
    title: "Salary account",
    fields: [
      { key: "bankAccountName", label: "Account holder name", max: 100 },
      { key: "bankName", label: "Bank name", max: 100 },
      { key: "bankAccountNumber", label: "Account number", digits: true, mono: true, max: 18, pattern: "[0-9]{9,18}", title: "9 to 18 digits" },
      { key: "ifsc", label: "IFSC", placeholder: "SBIN0001234", upper: true, mono: true, max: 11, pattern: "[A-Za-z]{4}0[A-Za-z0-9]{6}", title: "IFSC looks like SBIN0001234" },
    ],
  },
  {
    title: "Emergency contact",
    fields: [
      { key: "emergencyContactName", label: "Name", max: 100 },
      { key: "emergencyContactPhone", label: "Phone", digits: true, max: 15, pattern: "[0-9]{10,15}", title: "10 to 15 digits" },
    ],
  },
];
const MORE_FIELDS = MORE_SECTIONS.flatMap((s) => s.fields);
