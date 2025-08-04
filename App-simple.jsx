import React, { useState, useRef, useEffect, useCallback } from 'react';
import './App-simple.css';
import { processFile } from './utils/fileProcessors';
import { runVoskDiagnostics } from './utils/voskDiagnostics';
import TranscriptAnalysis from './components/TranscriptAnalysis';
import { memo } from 'react';
import MatrixHeatmapOrig from './components/MatrixHeatmap';
const MatrixHeatmap = memo(MatrixHeatmapOrig);
import MultiFeatureHeatmaps from './components/MultiFeatureHeatmaps';
import AnalysisChart from './components/AnalysisChart';
import './components/TranscriptAnalysis.css';

function App() {
  const [activeTab, setActiveTab] = useState('upload');
  // Persistent analysis history state
  const [analysisHistory, setAnalysisHistory] = useState([]);
  const [viewedAnalysis, setViewedAnalysis] = useState(null);
  // Track if initial load from localStorage is done (use state, not ref)
  const [historyLoaded, setHistoryLoaded] = useState(false);

  // Load history from localStorage on mount (ensure all fields are restored, add debug log)
  useEffect(() => {
    const stored = localStorage.getItem('analysisHistory');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const mapped = parsed.map(item => {
            // Defensive: fill in all fields, even if item is malformed
            return {
              id: (item && item.id) ? item.id : Date.now() + Math.random(),
              type: (item && item.type) ? item.type : 'Unknown',
              date: (item && item.date) ? item.date : new Date().toISOString(),
              transcript: (item && typeof item.transcript === 'string') ? item.transcript : '',
              summary: (item && typeof item.summary === 'string') ? item.summary : '',
              analysis: (item && typeof item.analysis !== 'undefined') ? item.analysis : null,
              chartData: (item && typeof item.chartData !== 'undefined') ? item.chartData : null
            };
          });
          setAnalysisHistory(mapped);
        } else {
          setAnalysisHistory([]);
        }
      } catch (e) {
        setAnalysisHistory([]);
        console.warn('[AnalysisHistory] Failed to parse localStorage:', e);
        // Clear corrupted localStorage and reload page to recover
        try {
          localStorage.removeItem('analysisHistory');
          alert('Analysis history was corrupted and has been reset. The page will reload.');
          window.location.reload();
        } catch (err) {
          // fallback: just clear state
          setAnalysisHistory([]);
        }
      }
    } else {
      setAnalysisHistory([]);
      console.log('[AnalysisHistory] No history found in localStorage.');
    }
    setHistoryLoaded(true);
  }, []);

  // Save history to localStorage when it changes (all fields, add debug log)
  useEffect(() => {
    if (!historyLoaded) return; // Don't save until initial load is done
    try {
      localStorage.setItem('analysisHistory', JSON.stringify(analysisHistory));
      console.log('[AnalysisHistory] Saved to localStorage:', analysisHistory);
    } catch (e) {
      console.warn('[AnalysisHistory] Failed to save to localStorage:', e);
    }
  }, [analysisHistory, historyLoaded]);

  // Delete an analysis from history (only way to remove from localStorage)
  const handleDeleteHistory = (idx) => {
    setAnalysisHistory((prev) => prev.filter((_, i) => i !== idx));
    if (viewedAnalysis && viewedAnalysis.idx === idx) setViewedAnalysis(null);
  };

  // View an analysis from history
  const handleViewHistory = (item, idx) => {
    setViewedAnalysis({ ...item, idx });
  };
  const [transcript, setTranscript] = useState('Hello everyone, welcome to today\'s meeting. Let\'s start with the agenda. First, we need to discuss the quarterly sales report. The sales team has been working hard, and I think we\'ve made significant progress. John, can you please share the key metrics? Sure, our revenue increased by 15% compared to last quarter. That\'s fantastic news! We should also focus on customer satisfaction scores. Mary, what are your thoughts on the recent customer feedback? I believe we need to improve our response times. Let\'s create action items for this. How can we improve response times by 20%? Action item two: schedule follow-up meetings with key clients. Does anyone have questions about the budget allocation? Why should we allocate more resources to marketing? When will we implement these changes? Great suggestion! Let\'s wrap up with next steps. Thank you all for your time and great work.');
  const [summary, setSummary] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [totalWords, setTotalWords] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('en-US');
  const [uploadedText, setUploadedText] = useState('');
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [processingProgress, setProcessingProgress] = useState('');
  const [textInput, setTextInput] = useState('');
  const [speechTranscript, setSpeechTranscript] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [fileInfo, setFileInfo] = useState(null);
  const [processingStats, setProcessingStats] = useState(null);
  const [voskDiagnostics, setVoskDiagnostics] = useState(null);
  const [isRunningDiagnostics, setIsRunningDiagnostics] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  
  const recognitionRef = useRef(null);
  const isRecognitionSupported = useRef(false);
  const finalTranscriptRef = useRef('');
  const fileInputRef = useRef(null);

  // Enhanced language options with better support
  const languages = [
    { code: 'en-US', name: 'English (US)', flag: '🇺🇸', vosk: true },
    { code: 'en-GB', name: 'English (UK)', flag: '🇬🇧', vosk: true },
    { code: 'es-ES', name: 'Spanish', flag: '🇪🇸', vosk: false },
    { code: 'fr-FR', name: 'French', flag: '🇫🇷', vosk: false },
    { code: 'de-DE', name: 'German', flag: '🇩🇪', vosk: false },
    { code: 'it-IT', name: 'Italian', flag: '🇮🇹', vosk: false },
    { code: 'pt-BR', name: 'Portuguese', flag: '🇧🇷', vosk: false },
    { code: 'hi-IN', name: 'Hindi', flag: '🇮🇳', vosk: true },
    { code: 'zh-CN', name: 'Chinese', flag: '🇨🇳', vosk: false },
    { code: 'ja-JP', name: 'Japanese', flag: '🇯🇵', vosk: false },
    { code: 'ko-KR', name: 'Korean', flag: '🇰🇷', vosk: false },
    { code: 'ar-SA', name: 'Arabic', flag: '🇸🇦', vosk: false }
  ];

  // Enhanced file type support - focused on content types (no video)
  const supportedFileTypes = {
    audio: ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.wma', '.opus'],
    document: ['.txt', '.pdf', '.docx', '.doc', '.rtf', '.odt'],
    image: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff', '.webp', '.svg'],
    text: ['.txt', '.md', '.json', '.csv', '.xml', '.html'],
    domain: ['.research', '.legal', '.medical', '.technical', '.business']
  };

  const getAllSupportedTypes = () => {
    return Object.values(supportedFileTypes).flat().join(',');
  };

  // Track if recognition was stopped by user
  const stoppedByUserRef = useRef(false);
  // Initialize speech recognition
  const initializeRecognition = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return null;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = selectedLanguage;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let interimTranscript = '';
      let newFinalTranscript = finalTranscriptRef.current;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          // Only append if not already present at the end (deduplication)
          const trimmed = transcript.trim();
          if (!newFinalTranscript.trim().endsWith(trimmed)) {
            newFinalTranscript += trimmed + ' ';
          }
        } else {
          interimTranscript += transcript;
        }
      }

      // Only deduplicate if the entire interim/final block is repeated (not within the sentence)
      let fullTranscript = (newFinalTranscript + interimTranscript).replace(/\s+/g, ' ').trim();
      // Remove only if the last N chars are an exact repeat of the previous N chars (mobile bug)
      // N = length of interimTranscript or last final transcript
      if (interimTranscript.length > 0) {
        const n = interimTranscript.length;
        if (fullTranscript.slice(-2*n, -n) === fullTranscript.slice(-n)) {
          fullTranscript = fullTranscript.slice(0, -n);
        }
      }
      finalTranscriptRef.current = newFinalTranscript;
      setTranscript(fullTranscript);
      setTotalWords(fullTranscript.split(/\s+/).filter(word => word.trim()).length);
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      setIsListening(false);
      setError(`Recognition error: ${event.error}. Please try again.`);
    };

    recognition.onend = () => {
      // If not stopped by user, restart recognition (for mobile reliability)
      if (!stoppedByUserRef.current) {
        try {
          recognition.start();
          setIsListening(true);
        } catch (e) {
          // Sometimes throws if already started, ignore
        }
      } else {
        setIsListening(false);
      }
    };

    return recognition;
  }, [selectedLanguage]);

  // Check speech recognition support
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    isRecognitionSupported.current = !!SpeechRecognition;
    
    if (isRecognitionSupported.current) {
      const recognition = initializeRecognition();
      if (recognition) {
        recognitionRef.current = recognition;
      }
    }
  }, [initializeRecognition]);

  // Update word count whenever transcript changes
  useEffect(() => {
    if (transcript) {
      const wordCount = transcript.split(/\s+/).filter(word => word.trim()).length;
      setTotalWords(wordCount);
    } else {
      setTotalWords(0);
    }
  }, [transcript]);

  const startListening = useCallback(() => {
    if (!isRecognitionSupported.current) {
      setError('Speech recognition not supported in this browser.');
      return;
    }
    stoppedByUserRef.current = false;
    try {
      setError('');
      if (!transcript.trim()) {
        finalTranscriptRef.current = '';
        setTranscript('');
      }
      if (recognitionRef.current) {
        recognitionRef.current.start();
        setIsListening(true);
      }
    } catch (error) {
      console.error('Error starting recognition:', error);
      setError('Failed to start speech recognition. Please try again.');
    }
  }, [transcript]);

  const stopListening = useCallback(() => {
    stoppedByUserRef.current = true;
    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
      }
    } catch (error) {
      console.error('Error stopping recognition:', error);
    }
  }, []);

  const processTextInput = useCallback(async () => {
    if (!textInput.trim()) {
      setError('Please enter some text to process.');
      return;
    }

    setIsProcessing(true);
    setError('');

    try {
      const wordCount = textInput.trim().split(/\s+/).length;
      setTranscript(textInput);
      setTotalWords(wordCount);
      setTextInput('');
      setActiveTab('upload'); // Switch to results view

      // Save to history (Text Input, always include all fields)
      const newEntry = {
        id: Date.now() + Math.random(),
        type: 'Text Input',
        date: new Date().toISOString(),
        transcript: textInput,
        summary: '',
        analysis: null,
        chartData: null
      };
      setAnalysisHistory(prev => {
        const arr = [newEntry, ...prev].slice(0, 30);
        return arr;
      });
    } catch (error) {
      console.error('Error processing text:', error);
      setError('Failed to process text. Please try again.');
      setAnalysisHistory(prev => [newEntry, ...prev].slice(0, 30));
    } finally {
      setIsProcessing(false);
    }
  }, [textInput]);

  const generateSummary = useCallback(async () => {
    if (!transcript.trim()) {
      setError('No transcript available to summarize.');
      return;
    }

    setIsProcessing(true);
    setError('');

    try {
      const sentences = transcript.split(/[.!?]+/).filter(s => s.trim().length > 0);
      let summaryText = '';
      if (sentences.length <= 2) {
        summaryText = '• ' + transcript.trim();
        setSummary(summaryText);
      } else {
        const summaryLength = Math.max(2, Math.min(5, Math.floor(sentences.length * 0.3)));
        const topSentences = sentences.slice(0, summaryLength);
        summaryText = topSentences.map(sentence => `• ${sentence.trim()}`).join('\n');
        setSummary(summaryText);
      }

      // Save to history (Summary, always include all fields)
      if (transcript.trim()) {
        const newEntry = {
          id: Date.now() + Math.random(),
          type: activeTab === 'speech' ? 'Speech' : activeTab === 'upload' ? 'File Upload' : 'Text Input',
          date: new Date().toISOString(),
          transcript: transcript,
          summary: summaryText,
          analysis: null,
          chartData: null
        };
        setAnalysisHistory(prev => {
          // Avoid duplicate consecutive entries
          if (prev[0] && prev[0].transcript === transcript && prev[0].summary === summaryText) {
            return prev;
          }
          return [newEntry, ...prev].slice(0, 30);
        });
      }
    } catch (error) {
      console.error('Error generating summary:', error);
      setError('Failed to generate summary. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  }, [transcript, activeTab]);

  const handleFileChange = useCallback(async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Set file info
    setFileInfo({
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified
    });

    setIsProcessingFile(true);
    setError('');
    setProcessingProgress('Starting file processing...');

    // Add timeout to prevent infinite loops
    const timeoutId = setTimeout(() => {
      setIsProcessingFile(false);
      setError('Processing timeout - the operation took too long. Please try a smaller file.');
      setProcessingProgress('❌ Processing timeout');
    }, 300000); // 5 minute timeout

    try {
      // Process all supported content types (text, PDF, image, audio)
      setProcessingProgress('📄 Processing content...');
      
      const extractedText = await processFile(
        file,
        (progress) => {
          if (progress) {
            setProcessingProgress(progress);
          }
        },
        selectedLanguage,
        { useVosk: true } // Use Vosk for audio processing
      );

      clearTimeout(timeoutId);

      let fileTranscript = '';
      if (extractedText && typeof extractedText === 'object' && extractedText.audioTranscript) {
        fileTranscript = extractedText.audioTranscript || extractedText.content || '';
        setTranscript(fileTranscript);
        setUploadedText(fileTranscript);
      } else {
        fileTranscript = typeof extractedText === 'string' ? extractedText : extractedText?.content || '';
        setUploadedText(fileTranscript);
        setTranscript(fileTranscript);
      }

      setTotalWords(fileTranscript.split(/\s+/).filter(word => word.trim()).length);
      setProcessingProgress('✅ Content processed successfully!');

      // Save to history (File Upload, always include all fields)
      if (fileTranscript.trim()) {
        const newEntry = {
          id: Date.now() + Math.random(),
          type: 'File Upload',
          date: new Date().toISOString(),
          transcript: fileTranscript,
          summary: '',
          analysis: null,
          chartData: null
        };
        setAnalysisHistory(prev => [newEntry, ...prev].slice(0, 30));
      }

      event.target.value = '';
    } catch (error) {
      clearTimeout(timeoutId);
      console.error('File processing error:', error);
      setError(`Error processing file: ${error.message}`);
      setProcessingProgress('❌ Processing failed');
    } finally {
      setIsProcessingFile(false);
      setTimeout(() => setProcessingProgress(''), 5000);
    }
  }, [selectedLanguage, transcript]);

  // Enhanced drag and drop handlers
  const handleDragOver = useCallback((event) => {
    event.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((event) => {
    event.preventDefault();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback((event) => {
    event.preventDefault();
    setDragOver(false);
    
    const files = event.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      // Create a synthetic event to reuse handleFileChange
      const syntheticEvent = {
        target: {
          files: [file],
          value: ''
        }
      };
      handleFileChange(syntheticEvent);
    }
  }, [handleFileChange]);

  const handleFileUpload = () => {
    fileInputRef.current?.click();
  };

  const clearSession = useCallback(() => {
    if (isListening) {
      stopListening();
    }
    finalTranscriptRef.current = '';
    setTranscript('');
    setSummary('');
    setTotalWords(0);
    setError('');
    setTextInput('');
    setSpeechTranscript('');
    setProcessingProgress('');
    setIsProcessingFile(false);
    setFileInfo(null);
    setProcessingStats(null);
    setDragOver(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [isListening, stopListening]);

  // Run Vosk diagnostics
  const runDiagnostics = useCallback(async () => {
    setIsRunningDiagnostics(true);
    setError('');
    setProcessingProgress('Running Vosk diagnostics...');

    try {
      const diagnosticsResult = await runVoskDiagnostics(
        (progress) => setProcessingProgress(progress)
      );

      setVoskDiagnostics(diagnosticsResult);
      
      if (diagnosticsResult.success) {
        setProcessingProgress('✅ Vosk diagnostics completed successfully');
      } else {
        setError(`Vosk diagnostics failed: ${diagnosticsResult.message}`);
        setProcessingProgress('❌ Vosk diagnostics failed');
      }
    } catch (error) {
      console.error('Diagnostics error:', error);
      setError(`Diagnostics failed: ${error.message}`);
      setProcessingProgress('❌ Diagnostics failed');
    } finally {
      setIsRunningDiagnostics(false);
      setTimeout(() => setProcessingProgress(''), 3000);
    }
  }, []);

  // Enhanced download function with more details
  const downloadResults = useCallback(() => {
    if (!transcript.trim()) return;
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = fileInfo ? 
      `${fileInfo.name.split('.')[0]}_results_${timestamp}.txt` : 
      `speech_results_${timestamp}.txt`;
    
    let content = `📄 SPEECH PROCESSING RESULTS\n`;
    content += `Generated: ${new Date().toLocaleString()}\n`;
    content += `Language: ${selectedLanguage}\n`;
    
    if (fileInfo) {
      content += `\n📁 FILE INFORMATION:\n`;
      content += `• Name: ${fileInfo.name}\n`;
      content += `• Size: ${(fileInfo.size / (1024 * 1024)).toFixed(2)} MB\n`;
      content += `• Type: ${fileInfo.type}\n`;
      content += `• Last Modified: ${new Date(fileInfo.lastModified).toLocaleString()}\n`;
    }
    
    if (processingStats) {
      content += `\n📊 PROCESSING STATISTICS:\n`;
      content += `• Mode: ${processingStats.mode}\n`;
      content += `• Duration: ${Math.round(processingStats.duration || 0)}s\n`;
      content += `• Words: ${processingStats.words || 0}\n`;
      content += `• Confidence: ${Math.round((processingStats.confidence || 0) * 100)}%\n`;
    }
    
    content += `\n📝 TRANSCRIPT (${totalWords} words):\n`;
    content += `${transcript}\n`;
    
    if (summary.trim()) {
      content += `\n📋 SUMMARY:\n`;
      content += `${summary}\n`;
    }
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, [transcript, summary, totalWords, selectedLanguage, fileInfo, processingStats]);

  if (!historyLoaded) {
    return <div className="app"><div className="container"><div>Loading analysis history...</div></div></div>;
  }

  return (
    <div className="app" style={{background: 'linear-gradient(135deg, #1e2235 0%, #2a2d43 100%)', minHeight: '100vh', color: '#e6e6f0'}}>
      <div className="container" style={{maxWidth: 1100, margin: '0 auto', padding: '32px 18px 48px 18px', background: 'rgba(30,34,53,0.98)', borderRadius: 18, boxShadow: '0 6px 32px #0007'}}>
        <div className="header" style={{marginBottom: 32, textAlign: 'center'}}>
          <h1 className="title" style={{fontSize: '2.3em', fontWeight: 800, letterSpacing: '1.5px', color: '#7ed957', textShadow: '0 2px 12px #0008'}}>🎤 Advanced Speech Processing and Content Analyser</h1>
          <div className="subtitle" style={{fontSize: '1.15em', color: '#a97fff', marginTop: 6, fontWeight: 500}}>Powered by <span style={{color:'#4f8cff'}}>Vosk Offline Speech Recognition</span></div>
        </div>
        {/* Analysis History Section */}
        <div className="analysis-history-section" style={{background: 'linear-gradient(120deg, #23272f 60%, #2a2d43 100%)', borderRadius: 14, boxShadow: '0 2px 16px #0005', padding: '22px 18px 18px 18px', marginBottom: 32}}>
          <h3 style={{color:'#7ed957', fontWeight:700, fontSize:'1.25em', marginBottom: 10}}>🕑 Analysis History</h3>
          <div style={{display:'flex',gap:10,marginBottom:10}}>
            <button style={{background:'#4f8cff',color:'#fff',border:'none',borderRadius:6,padding:'6px 18px',fontWeight:600,boxShadow:'0 1px 4px #0003',cursor:'pointer'}} onClick={() => {
              const stored = localStorage.getItem('analysisHistory');
              alert(stored ? stored : 'No analysisHistory in localStorage');
            }}>Test Storage</button>
            <button style={{background:'#f76e6e',color:'#fff',border:'none',borderRadius:6,padding:'6px 18px',fontWeight:600,boxShadow:'0 1px 4px #0003',cursor:'pointer'}} onClick={() => {
              if (window.confirm('Are you sure you want to reset (clear) all analysis history? This cannot be undone.')) {
                localStorage.removeItem('analysisHistory');
                setAnalysisHistory([]);
                setViewedAnalysis(null);
                window.location.reload();
              }
            }}>Reset History</button>
          </div>
          {analysisHistory.length === 0 ? (
            <div className="analysis-history-empty" style={{color:'#b0b0c0',fontSize:'1.05em',padding:'12px 0'}}>No previous analyses found.<br/><span style={{color:'#888',fontSize:'0.95em'}}>If you expected to see history, it may have been reset or corrupted. You can use the <b>Reset History</b> button above to clear and reload.</span></div>
          ) : (
            <ul className="analysis-history-list" style={{listStyle:'none',padding:0,margin:0}}>
              {analysisHistory.map((item, idx) => (
                <li className="analysis-history-item" key={item.id || idx} style={{background:'#23273a',borderRadius:8,marginBottom:10,padding:'10px 14px',boxShadow:'0 1px 6px #0002',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div className="history-info" style={{display:'flex',flexDirection:'column',gap:2}}>
                    <span className="history-type" style={{color:'#7ed957',fontWeight:600}}>{item.type || 'Unknown Type'}</span>
                    <span className="history-date" style={{color:'#a97fff',fontSize:'0.98em'}}>{item.date ? new Date(item.date).toLocaleString() : ''}</span>
                  </div>
                  <div className="history-actions" style={{display:'flex',gap:8}}>
                    <button className="history-view-btn" style={{background:'#4f8cff',color:'#fff',border:'none',borderRadius:5,padding:'4px 14px',fontWeight:600,cursor:'pointer'}} onClick={() => handleViewHistory(item, idx)}>View</button>
                    <button className="history-delete-btn" style={{background:'#f76e6e',color:'#fff',border:'none',borderRadius:5,padding:'4px 14px',fontWeight:600,cursor:'pointer'}} onClick={() => handleDeleteHistory(idx)}>Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {/* Viewed analysis modal/section */}
          {viewedAnalysis && (
            <div className="summary-section" style={{marginTop: 24}}>
              <h3 style={{color:'#4f8cff',fontWeight:700,marginBottom:10}}>🔎 Analysis Details</h3>
              <div className="summary-display" style={{display:'flex',flexDirection:'column',gap:'22px'}}>
                <div style={{background:'linear-gradient(120deg,#23272f 60%,#2a2d43 100%)',color:'#fff',borderRadius:12,padding:'18px 16px',boxShadow:'0 2px 12px #0004',borderLeft:'6px solid #4f8cff'}}>
                  <div style={{fontSize:'1.08em',fontWeight:'bold',marginBottom:6,letterSpacing:'0.5px',color:'#4f8cff'}}>Type</div>
                  <div>{viewedAnalysis.type}</div>
                </div>
                <div style={{background:'linear-gradient(120deg,#23272f 60%,#2a2d43 100%)',color:'#fff',borderRadius:12,padding:'18px 16px',boxShadow:'0 2px 12px #0004',borderLeft:'6px solid #7ed957'}}>
                  <div style={{fontSize:'1.08em',fontWeight:'bold',marginBottom:6,letterSpacing:'0.5px',color:'#7ed957'}}>Date</div>
                  <div>{viewedAnalysis.date ? new Date(viewedAnalysis.date).toLocaleString() : ''}</div>
                </div>
                <div style={{background:'linear-gradient(120deg,#23272f 60%,#2a2d43 100%)',color:'#fff',borderRadius:12,padding:'18px 16px',boxShadow:'0 2px 12px #0004',borderLeft:'6px solid #ffb347'}}>
                  <div style={{fontSize:'1.08em',fontWeight:'bold',marginBottom:6,letterSpacing:'0.5px',color:'#ffb347'}}>Transcript / Text</div>
                  <pre style={{whiteSpace: 'pre-wrap',margin:0,background:'none',color:'#e0e0e0',fontSize:'1.01em'}}>{viewedAnalysis.transcript}</pre>
                </div>
                {viewedAnalysis.summary && (
                  <div style={{background:'linear-gradient(120deg,#23272f 60%,#2a2d43 100%)',color:'#fff',borderRadius:12,padding:'18px 16px',boxShadow:'0 2px 12px #0004',borderLeft:'6px solid #f76e6e'}}>
                    <div style={{fontSize:'1.08em',fontWeight:'bold',marginBottom:6,letterSpacing:'0.5px',color:'#f76e6e'}}>Summary</div>
                    <pre style={{whiteSpace: 'pre-wrap',margin:0,background:'none',color:'#e0e0e0',fontSize:'1.01em'}}>{viewedAnalysis.summary}</pre>
                  </div>
                )}
                {viewedAnalysis.analysis && (
                  <div style={{background:'linear-gradient(120deg,#23272f 60%,#2a2d43 100%)',color:'#fff',borderRadius:12,padding:'18px 16px',boxShadow:'0 2px 12px #0004',borderLeft:'6px solid #a97fff',overflowX:'auto',maxHeight:500}}>
                    <div style={{fontSize:'1.08em',fontWeight:'bold',marginBottom:6,letterSpacing:'0.5px',color:'#a97fff'}}>Analysis</div>
                    <div style={{fontSize:'1em',lineHeight:1.7,whiteSpace:'pre-wrap',color:'#e0e0e0',fontFamily:'inherit'}}>
                      {(() => {
                        const a = viewedAnalysis.analysis;
                        if (!a || typeof a !== 'object') return String(a);
                        // Helper to render a section
                        const renderSection = (title, content) => (
                          <div style={{marginBottom:14}}>
                            <div style={{color:'#a97fff',fontWeight:'bold',fontSize:'1.04em',marginBottom:2}}>{title}</div>
                            <div style={{marginLeft:10}}>{content}</div>
                          </div>
                        );
                        let out = [];
                        // Overview
                        if (a.overview) {
                          out.push(renderSection('Overview',
                            Object.entries(a.overview).map(([k,v]) => `${k}: ${v}`).join('\n')
                          ));
                        }
                        // Sentiment
                        if (a.sentiment) {
                          out.push(renderSection('Sentiment',
                            Object.entries(a.sentiment).map(([k,v]) => `${k}: ${v}`).join('\n')
                          ));
                        }
                        // Statistics
                        if (a.statistics) {
                          out.push(renderSection('Statistics',
                            Object.entries(a.statistics).map(([k,v]) => `${k}: ${v}`).join('\n')
                          ));
                        }
                        // Keywords
                        if (Array.isArray(a.keywords)) {
                          out.push(renderSection('Keywords',
                            a.keywords.map(kw => `• ${kw.word || kw.topic || kw.type || ''}${kw.count ? ` (${kw.count})` : ''}`).join('\n')
                          ));
                        }
                        // Topic Distribution
                        if (Array.isArray(a.topicDistribution)) {
                          out.push(renderSection('Topic Distribution',
                            a.topicDistribution.map(td => `• ${td.topic}: ${td.count}`).join('\n')
                          ));
                        }
                        // Emotion Analysis
                        if (Array.isArray(a.emotionAnalysis)) {
                          out.push(renderSection('Emotion Analysis',
                            a.emotionAnalysis.map(ea => `• ${ea.emotion}: ${ea.count}`).join('\n')
                          ));
                        }
                        // Linguistic Analysis
                        if (a.linguisticAnalysis) {
                          out.push(renderSection('Linguistic Analysis',
                            Object.entries(a.linguisticAnalysis).map(([k,v]) => `${k}: ${v}`).join('\n')
                          ));
                        }
                        // Insights
                        if (Array.isArray(a.insights)) {
                          out.push(renderSection('Insights',
                            a.insights.map(ins => `• ${ins.title || ins.type || ''}: ${ins.description || ''}`).join('\n')
                          ));
                        }
                        // Questions
                        if (Array.isArray(a.questions)) {
                          out.push(renderSection('Questions',
                            a.questions.map(q => `• ${q}`).join('\n')
                          ));
                        }
                        // Fallback: show any other top-level fields not already shown
                        const shown = ['overview','sentiment','statistics','keywords','topicDistribution','emotionAnalysis','linguisticAnalysis','insights','questions'];
                        Object.entries(a).forEach(([k,v]) => {
                          if (!shown.includes(k)) {
                            if (typeof v === 'string' || typeof v === 'number') {
                              out.push(renderSection(k.charAt(0).toUpperCase()+k.slice(1), v));
                            }
                          }
                        });
                        return out;
                      })()}
                    </div>
                  </div>
                )}
                <button className="history-view-btn" style={{marginTop: 8,alignSelf:'flex-start'}} onClick={() => setViewedAnalysis(null)}>Close</button>
              </div>
            </div>
          )}
        </div>
        {/* Restore tabs and content UI */}
        <div className="tabs" style={{display:'flex',gap:18,margin:'32px 0 18px 0',justifyContent:'center'}}>
          <button 
            className={`tab ${activeTab === 'speech' ? 'active' : ''}`}
            style={{background: activeTab==='speech' ? 'linear-gradient(90deg,#7ed957 60%,#4f8cff 100%)' : '#23273a', color: activeTab==='speech' ? '#23272f' : '#a97fff', border:'none',borderRadius:8,padding:'10px 28px',fontWeight:700,fontSize:'1.08em',boxShadow:'0 1px 8px #0002',cursor:'pointer',transition:'all 0.2s'}}
            onClick={() => setActiveTab('speech')}
          >
            🎤 Live Speech
          </button>
          <button 
            className={`tab ${activeTab === 'upload' ? 'active' : ''}`}
            style={{background: activeTab==='upload' ? 'linear-gradient(90deg,#ffb347 60%,#7ed957 100%)' : '#23273a', color: activeTab==='upload' ? '#23272f' : '#a97fff', border:'none',borderRadius:8,padding:'10px 28px',fontWeight:700,fontSize:'1.08em',boxShadow:'0 1px 8px #0002',cursor:'pointer',transition:'all 0.2s'}}
            onClick={() => setActiveTab('upload')}
          >
            📁 File Upload
          </button>
          <button 
            className={`tab ${activeTab === 'text' ? 'active' : ''}`}
            style={{background: activeTab==='text' ? 'linear-gradient(90deg,#a97fff 60%,#f76e6e 100%)' : '#23273a', color: activeTab==='text' ? '#23272f' : '#a97fff', border:'none',borderRadius:8,padding:'10px 28px',fontWeight:700,fontSize:'1.08em',boxShadow:'0 1px 8px #0002',cursor:'pointer',transition:'all 0.2s'}}
            onClick={() => setActiveTab('text')}
          >
            📝 Text Input
          </button>
        </div>
        <div className="content">
          {activeTab === 'speech' && (
            <div className="tab-content">
              <h2>🎤 Live Speech Recognition</h2>
              {/* Language Selection */}
              <div className="language-section">
                <h3>🌍 Select Language</h3>
                <div className="language-grid">
                  {languages.map((lang) => (
                    <button
                      key={lang.code}
                      className={`language-option ${selectedLanguage === lang.code ? 'selected' : ''} ${!lang.vosk ? 'limited' : ''}`}
                      onClick={() => setSelectedLanguage(lang.code)}
                      disabled={isListening}
                      title={lang.vosk ? 'Fully supported with Vosk' : 'Limited support - Web Speech API only'}
                    >
                      <span className="language-flag">{lang.flag}</span>
                      <span className="language-name">{lang.name}</span>
                      {lang.vosk && <span className="vosk-badge">Vosk</span>}
                    </button>
                  ))}
                </div>
              </div>
              {/* Enhanced Controls */}
              <div className="controls-section">
                <div className="main-controls">
                  <button
                    className={`mic-button ${isListening ? 'listening' : ''}`}
                    onClick={isListening ? stopListening : startListening}
                    disabled={!isRecognitionSupported.current}
                  >
                    <span className="mic-icon">{isListening ? '⏹️' : '🎤'}</span>
                    <span className="mic-text">{isListening ? 'Stop Recording' : 'Start Recording'}</span>
                  </button>
                  <button
                    className="control-button summarize"
                    onClick={generateSummary}
                    disabled={!transcript.trim() || isProcessing}
                  >
                    <span className="button-icon">📝</span>
                    {isProcessing ? 'Processing...' : 'Generate Summary'}
                  </button>
                  <button
                    className="control-button analyze"
                    onClick={() => setShowAnalysis(!showAnalysis)}
                    disabled={!transcript.trim()}
                  >
                    <span className="button-icon">📊</span>
                    {showAnalysis ? 'Hide Analysis' : 'Show Analysis'}
                  </button>
                </div>
                <div className="secondary-controls">
                  <button
                    className="control-button clear"
                    onClick={clearSession}
                    disabled={!transcript.trim() && !summary.trim()}
                  >
                    <span className="button-icon">🗑️</span>
                    Clear All
                  </button>
                  <button
                    className="control-button download"
                    onClick={downloadResults}
                    disabled={!transcript.trim()}
                  >
                    <span className="button-icon">📥</span>
                    Download Results
                  </button>
                  <button
                    className="control-button process"
                    onClick={runDiagnostics}
                    disabled={isRunningDiagnostics}
                  >
                    <span className="button-icon">🔍</span>
                    {isRunningDiagnostics ? 'Running...' : 'Test Vosk'}
                  </button>
                </div>
              </div>
              {/* Vosk Diagnostics Display */}
              {voskDiagnostics && (
                <div className="diagnostics-section">
                  <h3>🔍 Vosk Diagnostics Results</h3>
                  <div className={`diagnostics-display ${voskDiagnostics.success ? 'success' : 'error'}`}>
                    <div className="diagnostics-status">
                      <span className="status-icon">{voskDiagnostics.success ? '✅' : '❌'}</span>
                      <span className="status-message">{voskDiagnostics.message}</span>
                    </div>
                    {voskDiagnostics.tests && (
                      <div className="diagnostics-details">
                        <h4>Test Results:</h4>
                        <ul>
                          {Object.entries(voskDiagnostics.tests).map(([testName, result]) => (
                            <li key={testName}>
                              <strong>{testName}:</strong> 
                              <span className={result.success ? 'success' : 'error'}>
                                {result.success ? '✅ Passed' : '❌ Failed'}
                              </span>
                              <div className="test-message">{result.message}</div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}
              {/* Speech Status */}
              {isListening && (
                <div className="speech-status">
                  <div className="status-indicator">
                    <div className="pulse-ring"></div>
                    <div className="pulse-dot"></div>
                  </div>
                  <span>Listening... Speak now</span>
                </div>
              )}
              {/* Transcript Display */}
              <div className="transcript-section">
                <h3>📝 {fileInfo ? 'Extracted Text' : 'Transcript'} ({totalWords} words)</h3>
                <div className="transcript-container">
                  <textarea
                    className="transcript-display"
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    placeholder={isListening ? "Listening... Your speech will appear here..." : "Click 'Start Recording' to begin speech recognition..."}
                    rows="10"
                  />
                  <div className="transcript-stats">
                    <span>Words: {totalWords}</span>
                    <span>Characters: {transcript.length}</span>
                    <span>Language: {languages.find(l => l.code === selectedLanguage)?.name}</span>
                  </div>
                </div>
              </div>
              {/* Summary Display */}
              {summary && (
                <div className="summary-section">
                  <h3>📋 Summary</h3>
                  <div className="summary-display">
                    <pre>{summary}</pre>
                  </div>
                </div>
              )}
              {/* Transcript Analysis */}
              {showAnalysis && transcript && (
                <div className="analysis-section">
                  <TranscriptAnalysis
                    transcript={transcript}
                    isVisible={showAnalysis}
                    onAnalysisComplete={({ analysis, chartData, transcript: analyzedTranscript }) => {
                      if (!analyzedTranscript || !analysis) return;
                      const newEntry = {
                        id: Date.now() + Math.random(),
                        type: activeTab === 'speech' ? 'Speech' : activeTab === 'upload' ? 'File Upload' : 'Text Input',
                        date: new Date().toISOString(),
                        transcript: analyzedTranscript,
                        summary: summary || '',
                        analysis,
                        chartData
                      };
                      setAnalysisHistory(prev => {
                        // Avoid duplicate consecutive entries (now also check analysis/chartData)
                        if (
                          prev[0] &&
                          prev[0].transcript === analyzedTranscript &&
                          prev[0].summary === (summary || '') &&
                          JSON.stringify(prev[0].analysis) === JSON.stringify(analysis) &&
                          JSON.stringify(prev[0].chartData) === JSON.stringify(chartData)
                        ) return prev;
                        return [newEntry, ...prev].slice(0, 30);
                      });
                    }}
                  />
                  {/* Word x Sentence Matrix Heatmap */}
                  <MatrixHeatmap transcript={transcript} aria-label="Word, POS, and Tense Heatmaps" />
                  {/* Enhanced Matrix Heatmap Section */}
                  <div
                    tabIndex={0}
                    aria-label="Enhanced Matrix Heatmap Section"
                    style={{
                      margin: '32px 0 0 0',
                      padding: '24px 18px',
                      borderRadius: '18px',
                      background: 'linear-gradient(120deg, #ffecd2 0%, #fcb69f 100%)',
                      boxShadow: '0 4px 24px #0002',
                      border: '3px solid #7ed957',
                      position: 'relative',
                    }}
                  >
                    <h3 style={{
                      color: '#ff5e62',
                      fontWeight: 800,
                      fontSize: '1.35em',
                      marginBottom: 18,
                      letterSpacing: '1px',
                      textShadow: '0 2px 8px #fff8',
                    }}>🔥 Word × Sentence Matrix Heatmap</h3>
                    <div style={{
                      background: 'linear-gradient(90deg, #43cea2 0%, #185a9d 100%)',
                      borderRadius: '14px',
                      padding: '18px 10px',
                      boxShadow: '0 2px 12px #0003',
                      marginBottom: 18,
                    }}>
                      <MatrixHeatmap transcript={transcript} accentColor="#ff5e62" aria-label="Accent Word Heatmap" />
                    </div>
                    <div style={{
                      color: '#185a9d',
                      fontWeight: 600,
                      fontSize: '1.08em',
                      marginBottom: 6,
                      letterSpacing: '0.5px',
                    }}>
                      <span style={{color:'#43cea2'}}>• Rows:</span> Top words &nbsp; <span style={{color:'#ff5e62'}}>• Columns:</span> Sentences &nbsp; <span style={{color:'#fcb69f'}}>• Color:</span> Frequency
                    </div>
                  </div>
                  {/* Render analysis as vibrant cards if available */}
                  {showAnalysis && transcript && analysisHistory[0] && analysisHistory[0].analysis && (
                    <div style={{marginTop:32}}>
                      <h3 style={{color:'#43cea2',fontWeight:800,fontSize:'1.25em',marginBottom:12,letterSpacing:'1px',textShadow:'0 2px 8px #fff8'}}>🌈 Analysis Results</h3>
                      <div style={{display:'flex',flexWrap:'wrap',gap:'18px'}}>
                        {Object.entries(analysisHistory[0].analysis).map(([key, value], idx) => {
                          // Colorful card backgrounds
                          const cardColors = [
                            'linear-gradient(135deg,#ffecd2 0%,#fcb69f 100%)',
                            'linear-gradient(135deg,#a1c4fd 0%,#c2e9fb 100%)',
                            'linear-gradient(135deg,#fbc2eb 0%,#a6c1ee 100%)',
                            'linear-gradient(135deg,#fdcbf1 0%,#e6dee9 100%)',
                            'linear-gradient(135deg,#f6d365 0%,#fda085 100%)',
                            'linear-gradient(135deg,#84fab0 0%,#8fd3f4 100%)',
                            'linear-gradient(135deg,#fccb90 0%,#d57eeb 100%)',
                            'linear-gradient(135deg,#e0c3fc 0%,#8ec5fc 100%)',
                          ];
                          return (
                            <div key={key} style={{
                              background: cardColors[idx % cardColors.length],
                              borderRadius: 12,
                              padding: '18px',
                              minWidth: 200,
                              boxShadow: '0 2px 12px #0002',
                              border: `3px solid ${['#ff5e62','#43cea2','#fcb69f','#a97fff','#7ed957','#f76e6e','#ffb347','#4f8cff'][idx % 8]}`,
                              color: '#23272f',
                              fontWeight: 600,
                              fontSize: '1.07em',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 8,
                            }}>
                              <div style={{fontWeight:'bold',marginBottom:8,fontSize:'1.08em',color:'#4f8cff',letterSpacing:'0.5px'}}>{key}</div>
                              <div style={{wordBreak:'break-word',whiteSpace:'pre-wrap',color:'#23272f',fontWeight:500}}>
                                {typeof value === 'object' ? (
                                  <div style={{marginLeft: '10px'}}>
                                    {Object.entries(value).map(([subKey, subValue]) => (
                                      <div key={subKey} style={{margin: '4px 0', display: 'flex', alignItems: 'flex-start'}}>
                                        <span style={{marginRight: '8px', color: '#4f8cff', fontWeight: '600'}}>•</span>
                                        <div style={{flex: 1}}>
                                          <span style={{fontWeight: '600', color: '#2c3e50'}}>{subKey.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}:</span>
                                          <span style={{marginLeft: '4px'}}>
                                            {typeof subValue === 'object' && subValue !== null ? (
                                              <div style={{marginLeft: '10px'}}>
                                                {Array.isArray(subValue) ? (
                                                  // Handle arrays
                                                  <div>
                                                    {subValue.map((item, index) => (
                                                      <div key={index} style={{margin: '2px 0'}}>
                                                        {typeof item === 'object' && item !== null ? (
                                                          // Handle objects in arrays
                                                          <div style={{marginLeft: '10px'}}>
                                                            {Object.entries(item).map(([objKey, objValue]) => (
                                                              <div key={objKey} style={{margin: '2px 0'}}>
                                                                <span style={{fontWeight: '500', color: '#34495e'}}>
                                                                  {objKey.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}:
                                                                </span>
                                                                <span style={{marginLeft: '4px'}}>
                                                                  {typeof objValue === 'object' && objValue !== null ? 
                                                                    Object.entries(objValue).map(([k, v]) => `${k}: ${v}`).join(', ') : 
                                                                    String(objValue)
                                                                  }
                                                                </span>
                                                              </div>
                                                            ))}
                                                          </div>
                                                        ) : (
                                                          String(item)
                                                        )}
                                                      </div>
                                                    ))}
                                                  </div>
                                                ) : (
                                                  // Handle objects
                                                  <div>
                                                    {Object.entries(subValue).map(([objKey, objValue]) => (
                                                      <div key={objKey} style={{margin: '2px 0'}}>
                                                        <span style={{fontWeight: '500', color: '#34495e'}}>
                                                          {objKey.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}:
                                                        </span>
                                                        <span style={{marginLeft: '4px'}}>
                                                          {typeof objValue === 'object' && objValue !== null ? 
                                                            Object.entries(objValue).map(([k, v]) => `${k}: ${v}`).join(', ') : 
                                                            String(objValue)
                                                          }
                                                        </span>
                                                      </div>
                                                    ))}
                                                  </div>
                                                )}
                                              </div>
                                            ) : (
                                              String(subValue)
                                            )}
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  String(value)
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {/* Multi-feature heatmaps always visible for demo/testing */}
                  <MultiFeatureHeatmaps analysis={analysisHistory[0]?.analysis} />
                </div>
              )}
              {/* Error Display */}
              {error && (
                <div className="error-display">
                  <span className="error-icon">❌</span>
                  <span className="error-message">{error}</span>
                </div>
              )}
            </div>
          )}
          {activeTab === 'upload' && (
            <div className="tab-content">
              <h2>📁 Content Upload & Processing</h2>
              {/* ...existing code for upload tab content... */}
              {/* Content Processing Domain Selection */}
              <div className="domain-selection-section">
                <h3 className="section-title">🎯 Processing Domain</h3>
                <div className="domain-grid">
                  <div className="domain-option">
                    <div className="option-icon">📚</div>
                    <div className="option-content">
                      <div className="option-title">Research & Academic</div>
                      <div className="option-description">Specialized processing for research papers and academic content</div>
                    </div>
                  </div>
                  <div className="domain-option">
                    <div className="option-icon">⚖️</div>
                    <div className="option-content">
                      <div className="option-title">Legal Documents</div>
                      <div className="option-description">Legal document analysis and processing</div>
                    </div>
                  </div>
                  <div className="domain-option">
                    <div className="option-icon">🏥</div>
                    <div className="option-content">
                      <div className="option-title">Medical & Healthcare</div>
                      <div className="option-description">Medical document and record processing</div>
                    </div>
                  </div>
                  <div className="domain-option">
                    <div className="option-icon">💼</div>
                    <div className="option-content">
                      <div className="option-title">Business & Finance</div>
                      <div className="option-description">Business documents and financial reports</div>
                    </div>
                  </div>
                </div>
              </div>
              {/* Content Types Support */}
              <div className="file-types-section">
                <h3>📋 Supported Content Types</h3>
                <div className="file-types-grid">
                  <div className="file-type-group">
                    <div className="file-type-header">
                      <span className="file-type-icon">🎧</span>
                      <span className="file-type-label">Audio Files (Vosk Processing)</span>
                    </div>
                    <div className="file-type-extensions">
                      {supportedFileTypes.audio.map(ext => (
                        <span key={ext} className="file-extension">{ext}</span>
                      ))}
                    </div>
                  </div>
                  <div className="file-type-group">
                    <div className="file-type-header">
                      <span className="file-type-icon">📄</span>
                      <span className="file-type-label">Documents</span>
                    </div>
                    <div className="file-type-extensions">
                      {supportedFileTypes.document.map(ext => (
                        <span key={ext} className="file-extension">{ext}</span>
                      ))}
                    </div>
                  </div>
                  <div className="file-type-group">
                    <div className="file-type-header">
                      <span className="file-type-icon">🖼️</span>
                      <span className="file-type-label">Images</span>
                    </div>
                    <div className="file-type-extensions">
                      {supportedFileTypes.image.map(ext => (
                        <span key={ext} className="file-extension">{ext}</span>
                      ))}
                    </div>
                  </div>
                  <div className="file-type-group">
                    <div className="file-type-header">
                      <span className="file-type-icon">📝</span>
                      <span className="file-type-label">Text Files</span>
                    </div>
                    <div className="file-type-extensions">
                      {supportedFileTypes.text.map(ext => (
                        <span key={ext} className="file-extension">{ext}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              {/* Enhanced File Upload Area */}
              <div className="upload-section">
                <div 
                  className={`upload-area ${dragOver ? 'drag-over' : ''} ${isProcessingFile ? 'processing' : ''}`}
                  onClick={handleFileUpload}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <div className="upload-content">
                    <div className="upload-icon">
                      {isProcessingFile ? '⚙️' : dragOver ? '📥' : '📁'}
                    </div>
                    <div className="upload-text">
                      {isProcessingFile ? 
                        'Processing file...' : 
                        dragOver ? 
                          'Drop your file here' : 
                          'Drop files here or click to upload'
                      }
                    </div>
                    <div className="upload-subtext">
                      {isProcessingFile ? 
                        processingProgress : 
                        'Supports all file types shown above'
                      }
                    </div>
                    {isProcessingFile && (
                      <div className="processing-indicator">
                        <div className="processing-spinner"></div>
                        <div className="processing-text">{processingProgress}</div>
                      </div>
                    )}
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="file-input"
                  accept={getAllSupportedTypes()}
                  onChange={handleFileChange}
                  disabled={isProcessingFile}
                  style={{ display: 'none' }}
                />
              </div>
              {/* File Information Display */}
              {fileInfo && (
                <div className="file-info-section">
                  <h3>📁 File Information</h3>
                  <div className="file-info-grid">
                    <div className="file-info-item">
                      <span className="file-info-label">Name:</span>
                      <span className="file-info-value">{fileInfo.name}</span>
                    </div>
                    <div className="file-info-item">
                      <span className="file-info-label">Size:</span>
                      <span className="file-info-value">{(fileInfo.size / (1024 * 1024)).toFixed(2)} MB</span>
                    </div>
                    <div className="file-info-item">
                      <span className="file-info-label">Type:</span>
                      <span className="file-info-value">{fileInfo.type || 'Unknown'}</span>
                    </div>
                    <div className="file-info-item">
                      <span className="file-info-label">Modified:</span>
                      <span className="file-info-value">{new Date(fileInfo.lastModified).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              )}
              {/* Processing Statistics */}
              {processingStats && (
                <div className="processing-stats-section">
                  <h3>📊 Processing Statistics</h3>
                  <div className="stats-grid">
                    <div className="stat-item">
                      <span className="stat-label">Mode:</span>
                      <span className="stat-value">{processingStats.mode}</span>
                    </div>
                    <div className="stat-item">
                      <span className="stat-label">Duration:</span>
                      <span className="stat-value">{Math.round(processingStats.duration || 0)}s</span>
                    </div>
                    <div className="stat-item">
                      <span className="stat-label">Words:</span>
                      <span className="stat-value">{processingStats.words || 0}</span>
                    </div>
                    <div className="stat-item">
                      <span className="stat-label">Confidence:</span>
                      <span className="stat-value">{Math.round((processingStats.confidence || 0) * 100)}%</span>
                    </div>
                  </div>
                </div>
              )}
              {/* Results Display */}
              {transcript && (
                <div className="results-section" tabIndex={-1} ref={el => { if (el && isProcessing) el.scrollIntoView({behavior:'smooth',block:'center'}); }}>
                  <h3>📝 Extracted Text ({totalWords} words)</h3>
                  <div className="results-container" style={{display:'flex',flexDirection:'column',alignItems:'flex-start',gap: '10px',width:'100%'}}>
                    <div style={{display:'flex',gap:'12px',marginBottom:'4px',flexWrap:'wrap'}}>
                      <span className="results-stats" style={{background:'#7a89a8',color:'#fff',borderRadius:'8px',padding:'4px 14px',fontWeight:500}}>Words: {totalWords}</span>
                      <span className="results-stats" style={{background:'#7a89a8',color:'#fff',borderRadius:'8px',padding:'4px 14px',fontWeight:500}}>Characters: {transcript.length}</span>
                      <span className="results-stats" style={{background:'#7a89a8',color:'#fff',borderRadius:'8px',padding:'4px 14px',fontWeight:500}}>Lines: {transcript.split('\n').length}</span>
                    </div>
                    <div style={{width:'100%',position:'relative'}}>
                      <textarea
                        className="results-display"
                        value={transcript}
                        onChange={(e) => setTranscript(e.target.value)}
                        rows="12"
                        placeholder="Extracted text will appear here..."
                        style={{width:'100%',minWidth:'320px',maxWidth:'100%',marginBottom:'0',resize:'vertical'}}
                        aria-label="Extracted Text"
                        autoFocus={isProcessing}
                      />
                      {isProcessing && (
                        <div style={{position:'absolute',top:8,right:8,background:'rgba(30,30,40,0.85)',borderRadius:8,padding:'6px 14px',color:'#fff',fontWeight:600,boxShadow:'0 2px 8px #0003',zIndex:2,display:'flex',alignItems:'center',gap:'8px'}}>
                          <span className="spinner" style={{width:18,height:18,border:'3px solid #7a89a8',borderTop:'3px solid #fff',borderRadius:'50%',display:'inline-block',animation:'spin 1s linear infinite'}}></span>
                          Processing...
                        </div>
                      )}
                    </div>
                    <div className="controls" style={{display:'flex',flexDirection:'row',alignItems:'flex-start',gap:'8px',marginTop:'8px',flexWrap:'wrap'}}>
                      <button
                        className="control-button summarize"
                        onClick={generateSummary}
                        disabled={!transcript.trim() || isProcessing}
                        aria-label="Generate Summary"
                      >
                        <span className="button-icon">📝</span>
                        {isProcessing ? 'Processing...' : 'Generate Summary'}
                      </button>
                      <button
                        className="control-button clear"
                        onClick={clearSession}
                        disabled={!transcript.trim() && !summary.trim()}
                        aria-label="Clear All"
                      >
                        <span className="button-icon">🗑️</span>
                        Clear All
                      </button>
                      <button
                        className="control-button download"
                        onClick={downloadResults}
                        disabled={!transcript.trim()}
                        aria-label="Download Results"
                      >
                        <span className="button-icon">📥</span>
                        Download Results
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {/* Summary Display */}
              {summary && (
                <div className="summary-section">
                  <h3>📋 Summary</h3>
                  <div className="summary-display">
                    <pre>{summary}</pre>
                  </div>
                </div>
              )}
              {/* Error Display */}
              {error && (
                <div className="error-display">
                  <span className="error-icon">❌</span>
                  <span className="error-message">{error}</span>
                </div>
              )}
            </div>
          )}
          {activeTab === 'text' && (
            <div className="tab-content">
              <h2>📝 Text Input & Processing</h2>
              <div className="text-input-section">
                <h3>✍️ Enter Text to Process</h3>
                <div className="text-input-container">
                  <textarea
                    className="text-input-area"
                    placeholder="Type or paste your text here for processing and summarization..."
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    rows="12"
                  />
                  <div className="text-input-stats">
                    <span>Words: {textInput.trim().split(/\s+/).filter(word => word.length > 0).length}</span>
                    <span>Characters: {textInput.length}</span>
                    <span>Lines: {textInput.split('\n').length}</span>
                  </div>
                </div>
                <div className="text-controls">
                  <button
                    className="control-button process"
                    onClick={processTextInput}
                    disabled={!textInput.trim() || isProcessing}
                  >
                    <span className="button-icon">📝</span>
                    {isProcessing ? 'Processing...' : 'Process Text'}
                  </button>
                  <button
                    className="control-button clear"
                    onClick={() => setTextInput('')}
                    disabled={!textInput.trim()}
                  >
                    <span className="button-icon">🗑️</span>
                    Clear Input
                  </button>
                </div>
              </div>
              {/* Results Display */}
              {transcript && (
                <div className="results-section" tabIndex={-1} ref={el => { if (el && isProcessing) el.scrollIntoView({behavior:'smooth',block:'center'}); }}>
                  <h3>📝 Processed Text ({totalWords} words)</h3>
                  <div className="results-container" style={{display:'flex',flexDirection:'column',alignItems:'flex-start',gap: '10px',width:'100%'}}>
                    <div style={{display:'flex',gap:'12px',marginBottom:'4px',flexWrap:'wrap'}}>
                      <span className="results-stats" style={{background:'#7a89a8',color:'#fff',borderRadius:'8px',padding:'4px 14px',fontWeight:500}}>Words: {totalWords}</span>
                      <span className="results-stats" style={{background:'#7a89a8',color:'#fff',borderRadius:'8px',padding:'4px 14px',fontWeight:500}}>Characters: {transcript.length}</span>
                      <span className="results-stats" style={{background:'#7a89a8',color:'#fff',borderRadius:'8px',padding:'4px 14px',fontWeight:500}}>Lines: {transcript.split('\n').length}</span>
                    </div>
                    <div style={{width:'100%',position:'relative'}}>
                      <textarea
                        className="results-display"
                        value={transcript}
                        onChange={(e) => setTranscript(e.target.value)}
                        rows="10"
                        placeholder="Processed text will appear here..."
                        style={{width:'100%',minWidth:'320px',maxWidth:'100%',marginBottom:'0',resize:'vertical'}}
                        aria-label="Processed Text"
                        autoFocus={isProcessing}
                      />
                      {isProcessing && (
                        <div style={{position:'absolute',top:8,right:8,background:'rgba(30,30,40,0.85)',borderRadius:8,padding:'6px 14px',color:'#fff',fontWeight:600,boxShadow:'0 2px 8px #0003',zIndex:2,display:'flex',alignItems:'center',gap:'8px'}}>
                          <span className="spinner" style={{width:18,height:18,border:'3px solid #7a89a8',borderTop:'3px solid #fff',borderRadius:'50%',display:'inline-block',animation:'spin 1s linear infinite'}}></span>
                          Processing...
                        </div>
                      )}
                    </div>
                    <div className="controls" style={{display:'flex',flexDirection:'row',alignItems:'flex-start',gap:'8px',marginTop:'8px',flexWrap:'wrap'}}>
                      <button
                        className="control-button summarize"
                        onClick={generateSummary}
                        disabled={!transcript.trim() || isProcessing}
                        aria-label="Generate Summary"
                      >
                        <span className="button-icon">📝</span>
                        {isProcessing ? 'Processing...' : 'Generate Summary'}
                      </button>
                      <button
                        className="control-button clear"
                        onClick={clearSession}
                        disabled={!transcript.trim() && !summary.trim()}
                        aria-label="Clear All"
                      >
                        <span className="button-icon">🗑️</span>
                        Clear All
                      </button>
                      <button
                        className="control-button download"
                        onClick={downloadResults}
                        disabled={!transcript.trim()}
                        aria-label="Download Results"
                      >
                        <span className="button-icon">📥</span>
                        Download Results
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {/* Summary Display */}
              {summary && (
                <div className="summary-section">
                  <h3>📋 Summary</h3>
                  <div className="summary-display">
                    <pre>{summary}</pre>
                  </div>
                </div>
              )}
              {/* Error Display */}
              {error && (
                <div className="error-display">
                  <span className="error-icon">❌</span>
                  <span className="error-message">{error}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
