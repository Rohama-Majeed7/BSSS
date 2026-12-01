"use client";

import React, { useState, useEffect, useRef } from "react";
import { getNameInitials, formatCNIC } from "@/lib/utils";
import {
  uploadPhotoToNeon,
  deletePhotoFromServer,
  resolveDisplayPhotoUrl,
} from "@/lib/photoUpload";
import { Icon } from "@/components/ui/Icon";

interface StaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveTeacher: (teacherData: any) => Promise<void> | void;
  onPhotoRemoved?: (teacherId: number) => void;
  editTeacher?: any;
  allTeachers: any[];
}

export const StaffModal: React.FC<StaffModalProps> = ({
  isOpen,
  onClose,
  onSaveTeacher,
  onPhotoRemoved,
  editTeacher,
  allTeachers,
}) => {
  const [empId, setEmpId] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [cnic, setCnic] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [basic, setBasic] = useState<number>(35000);
  const [allowance, setAllowance] = useState<number>(2500);
  const [deduction, setDeduction] = useState<number>(0);
  const [att, setAtt] = useState("Present");
  const [payStatus, setPayStatus] = useState("Unpaid");
  const [photo, setPhoto] = useState("");
  const [photoKey, setPhotoKey] = useState("");
  const [savedPhotoKey, setSavedPhotoKey] = useState("");
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isRemovingPhoto, setIsRemovingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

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

  const editTeacherId = editTeacher?.id ?? null;

  useEffect(() => {
    if (!isOpen) return;
    revokeBlobPreview();
    setSubmitError("");
    setPhotoError("");
    setIsUploadingPhoto(false);
    setIsRemovingPhoto(false);

    if (editTeacher) {
      setEmpId(editTeacher.empId || "");
      setName(editTeacher.name || "");
      setRole(editTeacher.role || "");
      setCnic(formatCNIC(editTeacher.cnic || ""));
      setPhone(editTeacher.phone || "");
      setAddress(editTeacher.address || "");
      setBasic(Number(editTeacher.basic || 35000));
      setAllowance(Number(editTeacher.allowance || 0));
      setDeduction(Number(editTeacher.deduction || 0));
      setAtt(editTeacher.att || "Present");
      setPayStatus(editTeacher.payStatus || "Unpaid");
      // Preserve S3 object key in photoKey/savedPhotoKey, and renderable URL in photo
      const dbPhotoKey = editTeacher.photo || "";
      setSavedPhotoKey(dbPhotoKey);
      setPhotoKey(dbPhotoKey);
      setPhoto(resolveDisplayPhotoUrl(editTeacher));
    } else {
      setEmpId(`BS-STF-0${allTeachers.length + 1}`);
      setName("");
      setRole("Senior Science Teacher");
      setCnic("");
      setPhone("");
      setAddress("");
      setBasic(35000);
      setAllowance(2500);
      setDeduction(0);
      setAtt("Present");
      setPayStatus("Unpaid");
      setSavedPhotoKey("");
      setPhotoKey("");
      setPhoto("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editTeacherId, isOpen]);

  if (!isOpen) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError("");
    const prevUnsavedKey = photoKey && photoKey !== savedPhotoKey ? photoKey : "";

    try {
      setIsUploadingPhoto(true);
      const { objectKey, previewUrl } = await uploadPhotoToNeon(file, "teachers");

      revokeBlobPreview();
      blobPreviewRef.current = previewUrl;
      setPhotoKey(objectKey);
      setPhoto(previewUrl);
      setPhotoError("");

      // Clean up a previously uploaded unsaved photo from this modal session
      if (prevUnsavedKey && prevUnsavedKey !== objectKey) {
        deletePhotoFromServer({
          photoKey: prevUnsavedKey,
          category: "teachers",
        }).catch((err) => console.warn("Failed to clean up replaced unsaved teacher photo:", err));
      }
    } catch (err: any) {
      console.error("Teacher photo upload error:", err);
      setPhotoError(err?.message || "Failed to upload photo. Please try again.");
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
          category: "teachers",
        });
      }

      if (editTeacher?.id && savedPhotoKey) {
        await deletePhotoFromServer({
          photoKey: savedPhotoKey,
          category: "teachers",
          recordId: editTeacher.id,
        });
        setSavedPhotoKey("");
        onPhotoRemoved?.(editTeacher.id);
      }

      revokeBlobPreview();
      setPhoto("");
      setPhotoKey("");
      setPhotoError("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err: any) {
      console.error("Remove teacher photo error:", err);
      setPhotoError(err?.message || "Could not remove photo. Please try again.");
    } finally {
      setIsRemovingPhoto(false);
    }
  };

  const handleModalClose = () => {
    if (isSubmitting || isUploadingPhoto || isRemovingPhoto) return;
    if (photoKey && photoKey !== savedPhotoKey) {
      deletePhotoFromServer({
        photoKey,
        category: "teachers",
      }).catch((err) => console.warn("Failed to clean up cancelled teacher upload:", err));
    }
    revokeBlobPreview();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isUploadingPhoto || isRemovingPhoto) return;
    setSubmitError("");
    setIsSubmitting(true);
    try {
      await onSaveTeacher({
        id: editTeacher?.id,
        empId,
        name,
        role,
        cnic,
        phone,
        address,
        basic,
        allowance,
        deduction,
        att,
        payStatus,
        photo: photoKey || null,
      });
      revokeBlobPreview();
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || "Failed to save faculty record. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-50 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-xl w-full p-4 sm:p-6 shadow-xl border border-[#E2E8F0] my-auto sm:my-8 max-h-[92dvh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 border-b border-[#E2E8F0] pb-3.5 gap-2">
          <h3 className="text-base font-semibold text-[#0F172A] tracking-tight truncate">
            {editTeacher ? `Edit Faculty — ${editTeacher.name}` : "Add Teacher / Staff"}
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
          {/* Faculty / Staff Photo Upload Section */}
          <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <div className="relative flex-shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg border border-dashed border-[#CBD5E1] bg-white overflow-hidden flex items-center justify-center">
                {photo && photo.trim() ? (
                  <img
                    src={photo}
                    alt="Faculty Photo Preview"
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
                  Faculty Photo (For ID Card &amp; Records)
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
                    Uploading ....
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sir Muhammad Tariq"
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Designation *</label>
              <input
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Senior Science Teacher"
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">CNIC No. *</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={15}
                required
                value={cnic}
                onChange={(e) => setCnic(formatCNIC(e.target.value))}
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

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Residential Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. Basti Jaisal Wain, Jhang Road, Muzaffargarh"
              className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Monthly Salary (Rs.) *</label>
              <input
                type="number"
                required
                min={0}
                value={basic}
                onChange={(e) => setBasic(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Allowances (Rs.)</label>
              <input
                type="number"
                value={allowance}
                onChange={(e) => setAllowance(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Deductions (Rs.)</label>
              <input
                type="number"
                value={deduction}
                onChange={(e) => setDeduction(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Daily Attendance Status</label>
              <select
                value={att}
                onChange={(e) => setAtt(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Leave">On Leave</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Salary Payment Status</label>
              <select
                value={payStatus}
                onChange={(e) => setPayStatus(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                <option value="Unpaid">Unpaid</option>
                <option value="Paid">Paid</option>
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
              {isSubmitting ? "Saving Faculty…" : "Save Faculty Record"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StaffModal;
