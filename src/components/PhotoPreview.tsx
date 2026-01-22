import React from "react";

type PhotoRecord = { id: string; at: number; blob: Blob };

export default function PhotoPreview({
  preview,
  photos,
  memoryMode,
  closePreview,
  deletePhoto,
  onSelectPhoto,
  photoNote,
  onChangeNote,
  formatTS,
}: {
  preview: { kind: "photo"; id: string; blobUrl: string };
  photos: PhotoRecord[];
  memoryMode: boolean;
  closePreview: () => void;
  deletePhoto: (id: string) => any;
  onSelectPhoto?: (id: string) => any;
  photoNote?: string;
  onChangeNote?: (photoId: string, note: string) => void;
  formatTS: (ts: number) => string;
}) {
  if (!preview) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="max-w-[900px] w-full">
        <div className="flex justify-end mb-3">
          <button className="text-white px-3 py-1" onClick={closePreview}>
            Done
          </button>
        </div>

        <div className="bg-black rounded-md overflow-hidden">
          <img src={preview.blobUrl} alt="" className="w-full max-h-[80vh] object-contain mx-auto block" />
        </div>

        <div className="mt-3 flex justify-end">
          {!memoryMode && (
            <button className="text-red-400" onClick={() => deletePhoto(preview.id)}>
              Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
