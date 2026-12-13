import { useCallback } from 'react';
import { Upload } from 'lucide-react';

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;

export function UploadArea({ onFileUpload, isDarkMode }) {
  const validateAndUpload = useCallback(
    (file) => {
      if (!file) return;
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        alert('Please upload a PDF file');
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        alert('PDF file is larger than 50MB. Please upload a smaller file.');
        return;
      }
      onFileUpload(file);
    },
    [onFileUpload]
  );

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      validateAndUpload(e.dataTransfer.files[0]);
    },
    [validateAndUpload]
  );

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
  }, []);

  const handleFileInput = useCallback(
    (e) => {
      validateAndUpload(e.target.files?.[0]);
    },
    [validateAndUpload]
  );

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      className={`border-2 border-dashed rounded-xl p-12 text-center transition-all cursor-pointer ${
        isDarkMode
          ? 'border-gray-700 bg-gray-800 hover:border-indigo-500 hover:bg-gray-700/50'
          : 'border-gray-300 bg-white hover:border-indigo-400 hover:bg-indigo-50/50'
      }`}
    >
      <div className="flex flex-col items-center gap-4">
        <div
          className={`w-16 h-16 rounded-full flex items-center justify-center ${
            isDarkMode ? 'bg-indigo-900/30' : 'bg-indigo-100'
          }`}
        >
          <Upload className={`w-8 h-8 ${isDarkMode ? 'text-indigo-400' : 'text-indigo-600'}`} />
        </div>
        <div>
          <p className={`text-lg font-medium mb-1 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
            Drop your PDF here or click to browse
          </p>
          <p className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            Upload your study material to get started
          </p>
        </div>
        <label className="px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer bg-indigo-600 text-white hover:bg-indigo-700">
          Choose File
          <input
            type="file"
            accept="application/pdf"
            onChange={handleFileInput}
            className="hidden"
          />
        </label>
        <p className={`text-xs ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>
          Supports large multi-page PDF files up to 50MB
        </p>
      </div>
    </div>
  );
}
