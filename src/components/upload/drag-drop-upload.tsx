'use client';

import { useRef, useState } from 'react';
import clsx from 'clsx';

type DragDropUploadProps = {
  onSelect: (files: FileList) => void;
  label?: string;
  description?: string;
  accept?: string;
  disabled?: boolean;
  multiple?: boolean;
  currentFileName?: string | null;
  className?: string;
  actionLabel?: string;
  inputRef?: React.RefObject<HTMLInputElement>;
};

export function DragDropUpload({
  onSelect,
  label,
  description,
  accept,
  disabled,
  multiple,
  currentFileName,
  className,
  actionLabel = 'Browse files',
  inputRef,
}: DragDropUploadProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const internalRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = inputRef ?? internalRef;

  const handleFiles = (files?: FileList | null) => {
    if (!files || files.length === 0) return;
    onSelect(files);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (disabled) return;
    setIsDragActive(false);
    handleFiles(event.dataTransfer?.files);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (disabled) return;
    if (!isDragActive) setIsDragActive(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragActive) return;
    const target = event.target as HTMLElement;
    if (!target || target.contains(event.relatedTarget as Node)) {
      return;
    }
    setIsDragActive(false);
  };

  const handleClick = () => {
    if (disabled) return;
    fileInputRef.current?.click();
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    handleFiles(event.target.files);
  };

  return (
    <div className={clsx('flex flex-col gap-2', className)}>
      {label ? <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p> : null}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleClick}
        role="button"
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handleClick();
          }
        }}
        className={clsx(
          'group relative flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition',
          disabled
            ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-70'
            : isDragActive
              ? 'border-blue-400 bg-blue-50/60'
              : 'border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/40'
        )}
      >
        <div className="flex flex-col items-center gap-2 text-slate-500">
          <span className="text-sm font-medium text-slate-700">
            {currentFileName ? currentFileName : 'Drop files here or click to upload'}
          </span>
          <span className="text-xs text-slate-400">{description ?? 'Supports drag & drop or file browser selection.'}</span>
          <span className="text-xs font-semibold uppercase tracking-wide text-blue-500">{actionLabel}</span>
        </div>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept={accept}
        multiple={multiple}
        onChange={handleChange}
        aria-hidden
        tabIndex={-1}
        disabled={disabled}
      />
    </div>
  );
}
