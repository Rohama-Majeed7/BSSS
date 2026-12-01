"use client";

import React, { useState, useEffect, useRef } from "react";
import { SCHOOL_CLASSES } from "@/lib/constants";
import { formatClassLabel, calculateAge, getNameInitials, formatCNIC } from "@/lib/utils";
import {
  uploadPhotoToNeon,
  deletePhotoFromServer,
  resolveDisplayPhotoUrl,
} from "@/lib/photoUpload";
import { Icon } from "@/components/ui/Icon";

interface StudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (studentData: any) => Promise<void> | void;
  onPhotoRemoved?: (studentId: number) => void;
  editStudent?: any;
  allStudents: any[];
}

export const StudentModal: React.FC<StudentModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onPhotoRemoved,
  editStudent,
  allStudents,
}) => {
  const [name, setName] = useState("");
  const [admNo, setAdmNo] = useState("");
  const [father, setFather] = useState("");
  const [fatherCnic, setFatherCnic] = useState("");
  const [cls, setCls] = useState("Nursery");
  const [gender, setGender] = useState("Male");
  const [dob, setDob] = useState("");
  const [bform, setBform] = useState("");
  const [admClass, setAdmClass] = useState("Nursery");
  const [admDate, setAdmDate] = useState(new Date().toISOString().split("T")[0]);
  const [leaveClass, setLeaveClass] = useState("");
  const [leaveDate, setLeaveDate] = useState("");
  const [phone, setPhone] = useState("");
  const [fee, setFee] = useState<number>(2000);
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState("Active");
  const [photo, setPhoto] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [photoKey, setPhotoKey] = useState("");
  const [savedPhotoKey, setSavedPhotoKey] = useState("");
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isRemovingPhoto, setIsRemovingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const blobPreviewRef = useRef<string | null>(null);

  const revokeBlobPreview = () => {
    if (blobPreviewRef.current) {
      URL.revokeObjectURL(blobPreviewRef.current);
      blobPreviewRef.current = null;
    }
  };

  useEffect(() => {
    return () => revokeBlobPreview();
  }, []);

  const editStudentId = editStudent?.id ?? null;

  useEffect(() => {
    if (!isOpen) return;
    revokeBlobPreview();

    if (editStudent) {
      setName(editStudent.name || "");
      setAdmNo(editStudent.admNo || "");
      setFather(editStudent.father || "");
      setFatherCnic(formatCNIC(editStudent.fatherCnic || ""));
      setCls(editStudent.class || "Nursery");
      setGender(editStudent.gender || "Male");
      setDob(editStudent.dob || "");
      setBform(formatCNIC(editStudent.bform || ""));
      setAdmClass(editStudent.admClass || editStudent.class || "Nursery");
      setAdmDate(editStudent.admDate || new Date().toISOString().split("T")[0]);
      setLeaveClass(editStudent.leaveClass || "");
      setLeaveDate(editStudent.leaveDate || "");
      setPhone(editStudent.phone || "");
      setFee(Number(editStudent.fee || 2000));
      setAddress(editStudent.address || "");
      setStatus(editStudent.status || "Active");
      // Preserve S3 object key in photoKey/savedPhotoKey, and renderable URL in photo
      const dbPhotoKey = editStudent.photo || "";
      setSavedPhotoKey(dbPhotoKey);
      setPhotoKey(dbPhotoKey);
      setPhoto(resolveDisplayPhotoUrl(editStudent));
    } else {
      setName("");
      setFather("");
      setFatherCnic("");
      setCls("Nursery");
      setGender("Male");
      setDob("");
      setBform("");
      setAdmClass("Nursery");
      setAdmDate(new Date().toISOString().split("T")[0]);
      setLeaveClass("");
      setLeaveDate("");
      setPhone("");
      setFee(2000);
      setAddress("Basti Jaisal Wain, Jhang Road, Muzaffargarh");
      setStatus("Active");
      setSavedPhotoKey("");
      setPhotoKey("");
      setPhoto("");

      // Suggest next Adm No
      let maxNum = 100;
      allStudents.forEach((s) => {
        const n = parseInt(String(s.admNo).replace(/\D/g, ""), 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      });
      setAdmNo(String(maxNum + 1));
    }
    setSubmitError("");
    setPhotoError("");
    setIsUploadingPhoto(false);
    setIsRemovingPhoto(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editStudentId, isOpen]);

  if (!isOpen) return null;

  const handleSuggestAdmNo = () => {
    let maxNum = 100;
    allStudents.forEach((s) => {
      const n = parseInt(String(s.admNo).replace(/\D/g, ""), 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    });
    setAdmNo(String(maxNum + 1));
  };

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError("");
    const prevUnsavedKey = photoKey && photoKey !== savedPhotoKey ? photoKey : "";

    try {
      setIsUploadingPhoto(true);
      const { objectKey, previewUrl } = await uploadPhotoToNeon(file, "students");

      revokeBlobPreview();
      blobPreviewRef.current = previewUrl;
      setPhotoKey(objectKey);
      setPhoto(previewUrl);
      setPhotoError("");

      // Clean up a previously uploaded unsaved photo from this modal session
      if (prevUnsavedKey && prevUnsavedKey !== objectKey) {
        deletePhotoFromServer({
          photoKey: prevUnsavedKey,
          category: "students",
        }).catch((err) => console.warn("Failed to clean up replaced unsaved photo:", err));
      }
    } catch (error: any) {
      console.error("Photo upload error:", error);
      setPhotoError(error?.message || "Failed to upload photo. Please try again.");
    } finally {
      setIsUploadingPhoto(false);
      if (e.target) e.target.value = "";
    }
  };

  const handleRemovePhoto = async () => {
    if (isUploadingPhoto || isRemovingPhoto || isSubmitting) return;

    try {
      setPhotoError("");
      setIsRemovingPhoto(true);

      const hasUnsavedUpload = Boolean(photoKey && photoKey !== savedPhotoKey);
      if (hasUnsavedUpload) {
        await deletePhotoFromServer({
          photoKey,
          category: "students",
        });
      }

      if (editStudent?.id && savedPhotoKey) {
        await deletePhotoFromServer({
          photoKey: savedPhotoKey,
          category: "students",
          recordId: editStudent.id,
        });
        setSavedPhotoKey("");
        onPhotoRemoved?.(editStudent.id);
      }

      revokeBlobPreview();
      setPhoto("");
      setPhotoKey("");
      setPhotoError("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error: any) {
      console.error("Remove photo error:", error);
      setPhotoError(error?.message || "Could not remove photo. Please try again.");
    } finally {
      setIsRemovingPhoto(false);
    }
  };

  const handleModalClose = () => {
    if (isSubmitting || isUploadingPhoto || isRemovingPhoto) return;
    if (photoKey && photoKey !== savedPhotoKey) {
      deletePhotoFromServer({
        photoKey,
        category: "students",
      }).catch((err) => console.warn("Failed to clean up cancelled upload:", err));
    }
    revokeBlobPreview();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isUploadingPhoto || isRemovingPhoto) return;

    if (!admNo.trim() || !name.trim() || !father.trim() || !cls) {
      setSubmitError("Admission No, Student Name, Father Name and Class are all required.");
      return;
    }

    setSubmitError("");
    setIsSubmitting(true);
    try {
      await onSave({
        id: editStudent?.id,
        name,
        admNo,
        father,
        fatherCnic,
        class: cls,
        gender,
        dob,
        bform,
        admClass,
        admDate,
        leaveClass,
        leaveDate,
        phone,
        fee,
        address,
        status,
        photo: photoKey || null,
      });
      revokeBlobPreview();
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || "Failed to save student record. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const ageObj = calculateAge(dob);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-50 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-2xl w-full p-4 sm:p-6 shadow-xl border border-[#E2E8F0] my-auto sm:my-8 max-h-[92dvh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 border-b border-[#E2E8F0] pb-3.5 gap-2">
          <h3 className="text-base font-semibold text-[#0F172A] tracking-tight truncate">
            {editStudent ? `Edit Student — ${editStudent.name}` : "New Student Admission"}
          </h3>
          <button
            type="button"
            onClick={handleModalClose}
            disabled={isSubmitting || isUploadingPhoto || isRemovingPhoto}
            aria-label="Close Modal"
            className="text-[#64748B] hover:text-[#0F172A] p-1.5 rounded-lg hover:bg-[#F8FAFC] transition disabled:opacity-40 inline-flex items-center justify-center flex-shrink-0"
          >
            <Icon name="close" className="w-4 h-4" />
          </button>
        </div>

        {submitError && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-[#DC2626] text-xs font-medium flex items-start gap-2">
            <Icon name="alert" className="w-4 h-4 text-[#DC2626] mt-0.5 flex-shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
          {/* Student Photo Upload Section */}
          <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <div className="relative flex-shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg border border-dashed border-[#CBD5E1] bg-white overflow-hidden flex items-center justify-center">
                {photo && photo.trim() ? (
                  <img
                    src={photo}
                    alt="Student Photo Preview"
                    className="w-full h-full object-cover"
                    onError={() => setPhoto("")}
                  />
                ) : (
                  <div className="text-center p-2">
                    <span className="text-base sm:text-lg font-semibold text-[#2563EB] tracking-wider">
                      {name.trim() ? getNameInitials(name) : "BSS"}
                    </span>
                    <span className="block text-[10px] text-[#64748B] font-medium mt-0.5">
                      No Photo
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 text-center sm:text-left space-y-2 w-full">
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] uppercase tracking-wider">
                  Student Photo (For ID Card &amp; Records)
                </label>

              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/jpg"
                onChange={handlePhotoUpload}
                className="hidden"
              />

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                {!(photo || photoKey) || isUploadingPhoto ? (
                  <button
                    type="button"
                    disabled={isUploadingPhoto || isRemovingPhoto || isSubmitting}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-xs flex items-center gap-1.5 transition disabled:opacity-50"
                  >
                    <Icon name="camera" className="w-3.5 h-3.5" />
                    <span>{isUploadingPhoto ? "Uploading..." : "Upload Photo"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isRemovingPhoto || isSubmitting}
                    onClick={handleRemovePhoto}
                    className="h-8 px-3 rounded-lg bg-white hover:bg-rose-50 text-[#DC2626] border border-rose-200 font-medium text-xs flex items-center gap-1.5 transition disabled:opacity-50"
                  >
                    <Icon name="trash" className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>{isRemovingPhoto ? "Removing..." : "Remove Photo"}</span>
                  </button>
                )}

                {isUploadingPhoto && (
                  <span className="text-[11px] text-[#2563EB] font-medium flex items-center gap-1.5">
                    <Icon name="loader" className="animate-spin w-3.5 h-3.5 text-[#2563EB]" />
                    Uploading ...
                  </span>
                )}

                {!isUploadingPhoto && (
                  <span className="text-[11px] text-[#64748B]">
                    PNG, JPG or WebP (Auto-optimized)
                  </span>
                )}
              </div>

              {photoError && (
                <p className="text-[11px] font-medium text-[#DC2626] mt-1 flex items-center gap-1.5">
                  <Icon name="alert" className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>{photoError}</span>
                </p>
              )}
            </div>
          </div>

          {/* Admission No, Name & Father */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-medium text-[#334155]">Manual Adm # *</label>
                <button
                  type="button"
                  onClick={handleSuggestAdmNo}
                  className="text-[11px] text-[#2563EB] font-medium hover:underline"
                >
                  Suggest Next
                </button>
              </div>
              <input
                type="text"
                required
                value={admNo}
                onChange={(e) => setAdmNo(e.target.value)}
                placeholder="e.g. 101 or BS-101"
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] font-mono font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Student Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Muhammad Bilal"
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Father Name *</label>
              <input
                type="text"
                required
                value={father}
                onChange={(e) => setFather(e.target.value)}
                placeholder="e.g. Haji Abdul Rehman"
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Current Class, Gender & DOB */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Current Class *</label>
              <select
                required
                value={cls}
                onChange={(e) => setCls(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                {SCHOOL_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {formatClassLabel(c)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Gender *</label>
              <select
                required
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-medium text-[#334155]">Date of Birth *</label>

              </div>
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Admission & Withdrawal History (for SLC) */}
          <div className="p-3.5 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Adm Class *</label>
              <select
                required
                value={admClass}
                onChange={(e) => setAdmClass(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                {SCHOOL_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {formatClassLabel(c)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Adm Date *</label>
              <input
                type="date"
                required
                value={admDate}
                onChange={(e) => setAdmDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Withdraw Class</label>
              <select
                value={leaveClass}
                onChange={(e) => setLeaveClass(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                <option value="">-- None --</option>
                {SCHOOL_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {formatClassLabel(c)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Withdraw Date</label>
              <input
                type="date"
                value={leaveDate}
                onChange={(e) => setLeaveDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* B-Form, Father CNIC & Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Student B-Form # *</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={15}
                required
                value={bform}
                onChange={(e) => setBform(formatCNIC(e.target.value))}
                placeholder="32303-1234567-1"
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Father CNIC No *</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={15}
                required
                value={fatherCnic}
                onChange={(e) => setFatherCnic(formatCNIC(e.target.value))}
                placeholder="32303-1234567-1"
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Phone / WhatsApp *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03001234567"
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] font-mono"
              />
            </div>
          </div>

          {/* Fee, Address & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Monthly Fee (Rs.) *</label>
              <input
                type="number"
                required
                min={0}
                value={fee}
                onChange={(e) => setFee(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Residential Address *</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Basti Jaisal Wain, Jhang Road, Muzaffargarh"
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Admission Status *</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                <option value="Active">Active Student</option>
                <option value="Left">Left / SLC Issued</option>
              </select>
            </div>
          </div>

          <div className="pt-4 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={handleModalClose}
              disabled={isSubmitting || isUploadingPhoto || isRemovingPhoto}
              className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] transition disabled:opacity-40 touch-manipulation"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploadingPhoto || isRemovingPhoto}
              className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 touch-manipulation"
            >
              {isSubmitting ? (
                <Icon name="loader" className="animate-spin w-4 h-4 text-white" />
              ) : (
                <Icon name="save" className="w-4 h-4 text-white" />
              )}
              {isSubmitting ? "Saving Student…" : "Save Student Record"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StudentModal;
