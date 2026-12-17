import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderUp,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ResolvedAssetStatus } from '../game/assets/AssetCatalog';
import { AssetStorage } from '../game/assets/AssetStorage';

interface SettingsModalProps {
  muted: boolean;
  onToggleMute: () => void;
  statuses: ResolvedAssetStatus[];
  onAssetsReloaded: () => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  muted,
  onToggleMute,
  statuses,
  onAssetsReloaded,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);

  const missingAssets = statuses.filter((s) => s.source === 'missing');
  const loadedCount = statuses.length - missingAssets.length;
  const indexedDbCount = statuses.filter((s) => s.source === 'indexeddb').length;

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setBusy(true);
    try {
      const result = await AssetStorage.importFiles(files);
      const msg =
        result.matched.length > 0
          ? `Imported ${result.matched.length} file(s): ${result.matched
              .map((m) => m.filename)
              .join(', ')}`
          : 'No matching asset filenames found in selection.';
      setBatchMessage(
        result.unmatched.length > 0
          ? `${msg} · Unrecognized: ${result.unmatched.join(', ')}`
          : msg
      );
      await onAssetsReloaded();
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleClearIndexedDB = async () => {
    setBusy(true);
    try {
      await AssetStorage.clearImportedAssets();
      setBatchMessage(null);
      await onAssetsReloaded();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#1b1613] border-2 border-[#b58a47] rounded-lg shadow-2xl text-[#f4e8ce]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#4a3b2b]">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f2ca6b]">
              Settings & Art Verification
            </h2>
            <p className="text-xs text-[#cfc3ae] mt-0.5">
              Permanent <span className="font-mono-num">public/art</span> status:{' '}
              <span className="font-mono-num font-bold text-[#7ce07c]">
                {loadedCount}/{statuses.length} Loaded
              </span>
              {missingAssets.length > 0 && (
                <>
                  {' · '}
                  <span className="font-mono-num font-bold text-[#ff7878]">
                    {missingAssets.length} Missing
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="w-10 h-10 flex items-center justify-center rounded border border-[#6e573b] hover:bg-[#2b231d] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Audio Setting */}
        <div className="px-5 py-3.5 border-b border-[#3d3124] flex items-center justify-between bg-[#15110f]">
          <div>
            <div className="text-sm font-semibold text-[#f4e8ce]">Sound Effects</div>
            <div className="text-xs text-[#bfb39d]">
              Combat slashes, bow shots, wave horns, and boss impacts
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            className="px-4 py-2 bg-[#2a231e] hover:bg-[#382f28] text-sm font-semibold rounded border border-[#70593c] flex items-center gap-2 cursor-pointer"
          >
            {muted ? (
              <>
                <VolumeX className="w-4 h-4 text-[#ff8a8a]" />
                <span>Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-[#8be08b]" />
                <span>Enabled</span>
              </>
            )}
          </button>
        </div>

        {/* Missing Asset Fallback Importer (shown until all files resolve from public/art) */}
        {(missingAssets.length > 0 || indexedDbCount > 0) && (
          <div className="px-5 py-3.5 bg-[#231917] border-b border-[#5e3832] space-y-2.5">
            {missingAssets.length > 0 && (
              <div className="text-xs text-[#ffb0a8]">
                <span className="font-bold text-[#ff7878]">Missing from public/art: </span>
                <span className="font-mono-num">
                  {missingAssets.map((m) => m.spec.canonicalFilename).join(', ')}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,image/png"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
              />
              {missingAssets.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 bg-[#c99236] hover:bg-[#dba244] disabled:opacity-60 text-[#17110c] font-bold text-xs rounded border border-[#fbe094] flex items-center gap-2 cursor-pointer"
                >
                  <FolderUp className="w-4 h-4" />
                  <span>{busy ? 'Importing...' : 'Import Missing Art (Fallback)'}</span>
                </button>
              )}

              {indexedDbCount > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleClearIndexedDB}
                  className="px-3.5 py-2 bg-[#2a221d] hover:bg-[#3a2c24] text-[#e6c5b8] text-xs font-semibold rounded border border-[#705042] flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear IndexedDB Fallback</span>
                </button>
              )}
            </div>

            {batchMessage && <div className="text-xs text-[#a8e6a8]">{batchMessage}</div>}
          </div>
        )}

        {/* Asset Status Grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {statuses.map((entry) => {
            const isMissing = entry.source === 'missing';
            return (
              <div
                key={entry.spec.key}
                className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded border ${
                  isMissing
                    ? 'bg-[#2b1718] border-[#8c3b3b]'
                    : 'bg-[#221d19] border-[#4f4030]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded bg-[#14110f] border border-[#3d3124] flex items-center justify-center shrink-0 overflow-hidden">
                    {entry.url ? (
                      <img
                        src={entry.url}
                        alt={entry.spec.label}
                        className="w-7 h-7 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-[#ff7878]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#f4e8ce] truncate">
                      {entry.spec.label}
                    </div>
                    <div className="text-[11px] font-mono-num text-[#a89b87] truncate">
                      {entry.spec.canonicalFilename}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 text-[11px] font-semibold">
                  {isMissing ? (
                    <span className="text-[#ff8080]">Missing</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#6ee06e]" />
                      <span
                        className={
                          entry.source === 'indexeddb' ? 'text-[#7ccdff]' : 'text-[#87e687]'
                        }
                      >
                        {entry.source === 'indexeddb' ? 'Fallback' : 'public/art'}
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-[#4a3b2b] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-[#2a231e] hover:bg-[#382f28] text-[#f4e8ce] text-sm font-semibold rounded border border-[#70593c] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
