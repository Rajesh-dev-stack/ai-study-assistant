import { useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { UploadArea } from './components/UploadArea';
import { SummaryDisplay } from './components/SummaryDisplay';
import { QuestionChat } from './components/QuestionChat';
import { ThemeToggle } from './components/ThemeToggle';
import { askAI, summarizeDocument, selectRelevantChunks } from './services/ai';
import { extractTextFromPDF } from './services/pdf';

export default function App() {
  const [uploadedFile, setUploadedFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [documentText, setDocumentText] = useState('');
  const [summary, setSummary] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState('Analyzing document');
  const [isAsking, setIsAsking] = useState(false);
  const [messages, setMessages] = useState([]);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const generateSummary = async (fileName, text) => {
    setIsProcessing(true);
    try {
      const result = await summarizeDocument(fileName, text, setProgressText);
      setSummary(result);
    } catch (error) {
      console.error('Error processing file:', error);
      setSummary(`Error: ${error.message || 'Failed to process the file. Please try again.'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileUpload = async (file) => {
    setUploadedFile(file);
    setPageCount(0);
    setSummary('');
    setMessages([]);
    setIsProcessing(true);
    setProgressText('Reading PDF...');

    try {
      const { text, numPages } = await extractTextFromPDF(file, setProgressText);
      setPageCount(numPages);
      setDocumentText(text);
      await generateSummary(file.name, text);
    } catch (error) {
      console.error('Error reading PDF:', error);
      setSummary(`Error: ${error.message || 'Failed to read the PDF. Please try again.'}`);
      setIsProcessing(false);
    }
  };

  const handleRegenerate = async () => {
    if (!uploadedFile || !documentText || isProcessing) return;
    await generateSummary(uploadedFile.name, documentText);
  };

  const handleSendQuestion = async (question) => {
    const userMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: question,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsAsking(true);

    try {
      const history = messages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));

      const relevantContext = selectRelevantChunks(documentText, question);
      const prompt = `Based on the uploaded document "${uploadedFile?.name || 'document'}" and its summary:\n\nSummary:\n${summary.slice(0, 6000)}\n\nRelevant document sections:\n${relevantContext}\n\nAnswer the user's question clearly and concisely:\n${question}`;

      const reply = await askAI(prompt, { messages: history });

      const assistantMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: reply,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Error: ${error.message || 'Failed to get an answer from Groq AI.'}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsAsking(false);
    }
  };

  const handleReset = () => {
    setUploadedFile(null);
    setPageCount(0);
    setDocumentText('');
    setSummary('');
    setMessages([]);
  };

  return (
    <div className={`min-h-screen transition-colors ${isDarkMode ? 'bg-gray-900' : 'bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50'}`}>
      <ThemeToggle isDarkMode={isDarkMode} onToggle={() => setIsDarkMode(!isDarkMode)} />

      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="text-center mb-8">
          <h1 className={`text-4xl font-bold mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>PDF Study Assistant</h1>
          <p className={isDarkMode ? 'text-gray-400' : 'text-gray-600'}>
            Upload your study materials and get instant summaries and answers to your questions
          </p>
        </div>

        {!uploadedFile ? (
          <div className="max-w-2xl mx-auto">
            <UploadArea onFileUpload={handleFileUpload} isDarkMode={isDarkMode} />
          </div>
        ) : (
          <div className="space-y-6">
            <div className={`rounded-lg shadow-sm p-4 flex items-center justify-between ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded flex items-center justify-center ${isDarkMode ? 'bg-red-900/30' : 'bg-red-100'}`}>
                  <svg className={`w-6 h-6 ${isDarkMode ? 'text-red-400' : 'text-red-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <p className={`font-medium ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{uploadedFile.name}</p>
                  <p className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                    {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB
                    {pageCount > 0 ? ` • ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={handleReset}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  isDarkMode
                    ? 'text-gray-300 bg-gray-700 hover:bg-gray-600'
                    : 'text-gray-700 bg-gray-100 hover:bg-gray-200'
                }`}
              >
                Upload New File
              </button>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              <SummaryDisplay
                summary={summary}
                isProcessing={isProcessing}
                progressText={progressText}
                isDarkMode={isDarkMode}
                fileName={uploadedFile.name}
                onRegenerate={handleRegenerate}
              />

              <QuestionChat
                messages={messages}
                onSendQuestion={handleSendQuestion}
                disabled={isProcessing || isAsking}
                isDarkMode={isDarkMode}
              />
            </div>
          </div>
        )}
      </div>

      <Analytics />
      <SpeedInsights />
    </div>
  );
}
