// frontend/src/components/arsip_ijazah/uploadIjazahFormModal.jsx
"use client";

import React from "react";
import UploadIjazahForm from "@/components/arsip_ijazah/UploadIjazahForm";
import UploadBatchForm from "@/components/arsip_ijazah/UploadBatchForm";

// NOTE: kalau project kamu membatasi import global css di component, biarkan ini tetap comment.
// import "@/styles/components/modal-edit-ijazah.css";

function stopPropagation(e) {
  e.stopPropagation();
}

export function UploadSatuanIjazahModal({ isOpen, onClose, onSuccess }) {
  if (!isOpen) return null;

  const formId = "form-upload-ijazah-single";

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="custom-modal-content" onClick={stopPropagation}>
        <div className="modal-header">
          <h2>Upload Single Ijazah</h2>
          <button onClick={onClose} className="modal-close-btn">
            &times;
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-body-inner">
            <UploadIjazahForm
              inModal
              formId={formId}
              onClose={onClose}
              onSuccess={onSuccess}
            />
          </div>
        </div>
        {/* Footer dipindah ke wrapper modal */}
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Batal
          </button>

          {/* Tombol submit di luar form: pakai atribut form= */}
          <button type="submit" form={formId} className="btn btn-primary">
            Upload
          </button>
        </div>
      </div>
    </div>
  );
}

export function UploadBatchIjazahModal({ isOpen, onClose, onSuccess }) {
  if (!isOpen) return null;

  const formId = "form-upload-ijazah-batch";

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="custom-modal-content" onClick={stopPropagation}>
        <div className="modal-header">
          <h2>Upload Batch Ijazah</h2>
          <button onClick={onClose} className="modal-close-btn">
            &times;
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-body-inner">
            <UploadBatchForm
              inModal
              formId={formId}
              onClose={onClose}
              onSuccess={onSuccess}
            />
          </div>
        </div>
        {/* Footer dipindah ke wrapper modal */}
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Batal
          </button>

          <button type="submit" form={formId} className="btn btn-primary">
            Upload
          </button>
        </div>
      </div>
    </div>
  );
}
