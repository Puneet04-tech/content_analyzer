import GuideButton from "./components/GuideButton";
import React, { useState, useRef, useEffect, useCallback } from 'react';
import './App.css';
import './App-simple.css';
import './animations.css';
import { FaMicrophone, FaStop, FaDownload, FaUpload } from 'react-icons/fa';
import { MdSummarize, MdTranscript, MdFileUpload, MdImageSearch } from 'react-icons/md';
import AnimatedBackground from './components/AnimatedBackground';
import { processFile, getVideoProcessingOptions } from './utils/fileProcessors';
import TextOCR from './components/TextOCR';
import './components/TextOCR.css';
import ThreeScene from './components/ThreeScene';

function App() {
  const [transcript, setTranscript] = useState('');
  const [summary, setSummary] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [sessionStartTime, setSessionStartTime] = useState(null);
  const [totalWords, setTotalWords] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('en-US');
  const [activeTab, setActiveTab] = useState('speech');
  const [uploadedText, setUploadedText] = useState('');
  const [videoAnalysisResult, setVideoAnalysisResult] = useState(null);
  const [showSmartSummaries, setShowSmartSummaries] = useState(false);
  // Removed summary type dropdown and state
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [processingProgress, setProcessingProgress] = useState('');
  
  const [showVideoOptions, setShowVideoOptions] = useState(true);
  const [ocrExtractedText, setOcrExtractedText] = useState('');
  const [ocrAnalysisResult, setOcrAnalysisResult] = useState(null);
  const recognitionRef = useRef(null);
  const isRecognitionSupported = useRef(false);
  const finalTranscriptRef = useRef('');
  const fileInputRef = useRef(null);

  // Language options
  const languages = [
    { code: 'en-US', name: 'English (US)' },
    { code: 'en-GB', name: 'English (UK)' },
    { code: 'es-ES', name: 'Spanish' },
    { code: 'fr-FR', name: 'French' },
    { code: 'de-DE', name: 'German' },
    { code: 'it-IT', name: 'Italian' },
    { code: 'pt-BR', name: 'Portuguese' },
    { code: 'hi-IN', name: 'Hindi' },
    { code: 'zh-CN', name: 'Chinese' },
    { code: 'ja-JP', name: 'Japanese' },
    { code: 'ko-KR', name: 'Korean' },
    { code: 'ar-SA', name: 'Arabic' }
  ];

  // Initialize speech recognition
  const initializeRecognition = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return null;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = selectedLanguage;
    recognition.maxAlternatives = 5;
    
    // Enhanced settings for better accuracy
    if ('webkitSpeechRecognition' in window) {
      recognition.webkitSpeechRecognition = true;
    }
    
    recognition.onstart = () => {
      console.log('Speech recognition started for language:', selectedLanguage);
      setIsListening(true);
      setError('');
      if (!sessionStartTime) {
        setSessionStartTime(new Date());
      }
    };
    
    recognition.onresult = (event) => {
      let interimTranscript = '';
      let newFinalTranscript = finalTranscriptRef.current;
      
      // Process only new results
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        let transcript = result[0].transcript;
        
        // Clean the transcript in real-time
        transcript = transcript
          .replace(/[•·▪▫‣⁃]/g, '') // Remove bullet points
          .replace(/^\d+[\.\)]\s*/gm, '') // Remove numbered lists
          .replace(/^[-*+]\s*/gm, '') // Remove dash bullets
          .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, (match) => {
            // Convert spoken numbers to digits if needed
            const numbers = {
              'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5',
              'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10'
            };
            return numbers[match.toLowerCase()] || match;
          });
        
        if (result.isFinal) {
          newFinalTranscript += transcript + ' ';
          finalTranscriptRef.current = newFinalTranscript;
        } else {
          interimTranscript += transcript;
        }
      }
      
      // Update the display with clean text
      const fullTranscript = (newFinalTranscript + interimTranscript)
        .replace(/\s+/g, ' ')
        .trim();
      
      setTranscript(fullTranscript);
    };
    
    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      setIsListening(false);
      
      switch(event.error) {
        case 'no-speech':
          setError('No speech detected. Please speak clearly and try again.');
          break;
        case 'audio-capture':
          setError('Microphone access failed. Please check your microphone.');
          break;
        case 'not-allowed':
          setError('Microphone access denied. Please allow microphone access.');
          break;
        case 'network':
          setError('Network error. Please check your internet connection.');
          break;
        case 'aborted':
          // Don't show error for intentional stops
          break;
        default:
          setError(`Recognition error: ${event.error}. Please try again.`);
      }
    };

    recognition.onend = () => {
      console.log('Speech recognition ended');
      setIsListening(false);
      
      // Auto-restart if we should still be listening
      if (isListening && !error) {
        setTimeout(() => {
          try {
            if (recognitionRef.current) {
              recognitionRef.current.start();
            }
          } catch (e) {
            console.log('Auto-restart failed:', e);
          }
        }, 500);
      }
    };

    return recognition;
  }, [selectedLanguage, sessionStartTime, isListening, error]);

  // Check for speech recognition support and initialize
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    isRecognitionSupported.current = !!SpeechRecognition;
    if (!isRecognitionSupported.current) {
      setError('Speech recognition is not supported in this browser. Please use Chrome, Edge, or Safari.');
      return;
    }
    const recognition = initializeRecognition();
    if (recognition) {
      recognitionRef.current = recognition;
    }
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [initializeRecognition]);

  useEffect(() => {
    const words = transcript.trim().split(/\s+/).filter(word => word.length > 0);
    setTotalWords(words.length);
  }, [transcript]);

  const startListening = useCallback(() => {
    if (!isRecognitionSupported.current) {
      setError('Speech recognition is not supported in this browser.');
      return;
    }

    try {
      // Stop any existing recognition
      if (recognitionRef.current && isListening) {
        recognitionRef.current.stop();
      }

      // Initialize fresh recognition
      const recognition = initializeRecognition();
      if (recognition) {
        recognitionRef.current = recognition;
        setError('');
        
        // Reset final transcript if starting fresh session
        if (!transcript.trim()) {
          finalTranscriptRef.current = '';
          setTranscript('');
        }
        
        recognition.start();
      }
    } catch (error) {
      console.error('Error starting recognition:', error);
      setError('Failed to start speech recognition. Please try again.');
    }
  }, [initializeRecognition, isListening, transcript]);

  const stopListening = useCallback(() => {
    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
      }
    } catch (error) {
      console.error('Error stopping recognition:', error);
    }
  }, []);

  const handleLanguageChange = useCallback((languageCode) => {
    // Stop current recognition if active
    if (isListening) {
      stopListening();
    }
    
    setSelectedLanguage(languageCode);
    setError('');
    
    // Initialize new recognition with selected language
    setTimeout(() => {
      const recognition = initializeRecognition();
      if (recognition) {
        recognitionRef.current = recognition;
      }
    }, 100);
  }, [isListening, stopListening, initializeRecognition]);

  // Improved summary: always use the best extractive algorithm, no dropdown, no summary type selection
  const generateSummary = useCallback(async () => {
    if (!transcript.trim()) {
      setError('No transcript available to summarize.');
      return;
    }
    setIsProcessing(true);
    setSummary('');
    try {
      // Use the same logic as transcriptAnalyzer.js: score all sentences and select the best
      const cleanedTranscript = transcript.replace(/\s+/g, ' ').trim();
      const sentences = cleanedTranscript.split(/[.!?]+/).map(s => s.trim()).filter(s => s.length > 10);
      if (sentences.length <= 2) {
        setSummary(`• ${cleanedTranscript}`);
        return;
      }
      // Score sentences based on word frequency and position
      const wordFreq = {};
      const stopWords = new Set(['the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'is', 'are', 'was', 'were', 'been', 'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'can', 'must', 'shall', 'a', 'an', 'this', 'that', 'these', 'those']);
      cleanedTranscript.toLowerCase().split(/\s+/).forEach(word => {
        const cleanWord = word.replace(/[^a-zA-Z]/g, '').toLowerCase();
        if (cleanWord.length > 2 && !stopWords.has(cleanWord)) {
          wordFreq[cleanWord] = (wordFreq[cleanWord] || 0) + 1;
        }
      });
      const sentenceScores = sentences.map((sentence, index) => {
        const words = sentence.toLowerCase().split(/\s+/);
        let score = 0;
        words.forEach(word => {
          const cleanWord = word.replace(/[^a-zA-Z]/g, '').toLowerCase();
          if (cleanWord.length > 2 && !stopWords.has(cleanWord)) {
            score += wordFreq[cleanWord] || 0;
          }
        });
        // Boost early sentences
        const positionScore = index < sentences.length * 0.3 ? 1.2 : 1.0;
        return {
          sentence: sentence.trim(),
          score: score * positionScore,
          index
        };
      });
      // Select top 3-5 sentences (25-40% of transcript)
      const summaryRatio = sentences.length > 10 ? 0.25 : 0.4;
      const summaryLength = Math.max(3, Math.min(5, Math.floor(sentences.length * summaryRatio)));
      const topSentences = sentenceScores
        .sort((a, b) => b.score - a.score)
        .slice(0, summaryLength)
        .sort((a, b) => a.index - b.index)
        .map(s => s.sentence);
      setSummary(topSentences.map(s => `• ${s}`).join('\n'));
    } catch (error) {
      console.error('Error generating summary:', error);
      setError('Failed to generate summary. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  }, [transcript]);

  const clearSession = useCallback(() => {
    // Stop listening first
    if (isListening) {
      stopListening();
    }
    
    // Clear all data including the ref
    finalTranscriptRef.current = '';
    setTranscript('');
    setSummary('');
    setTotalWords(0);
    setSessionStartTime(null);
    setError('');
  }, [isListening, stopListening]);

  const downloadSummary = useCallback(() => {
    if (!summary.trim()) {
      setError('No summary available to download.');
      return;
    }
    const content = `Speech Summary\nGenerated on: ${new Date().toLocaleString()}\nSession Duration: ${sessionStartTime ? Math.round((new Date() - sessionStartTime) / 1000 / 60) : 0} minutes\nTotal Words: ${totalWords}\n\nORIGINAL TRANSCRIPT:\n${transcript}\n\nSUMMARY:\n${summary}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `speech-summary-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [summary, transcript, totalWords, sessionStartTime]);

  const handleFileUpload = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, []);

  const handleFileChange = useCallback(async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setIsProcessingFile(true);
    setError('');
    setProcessingProgress('Starting file processing...');
    setVideoAnalysisResult(null);
    setShowSmartSummaries(false);

    try {
      // Check if it's a video file and prepare processing options
      const isVideoFile = file.type.startsWith('video/') || 
                          file.name.match(/\.(mp4|avi|mov|wmv|flv|webm|mkv)$/i);
      
      const translationSettings = isVideoFile ? {
        videoProcessingMode: videoProcessingMode
      } : {};

      const extractedText = await processFile(file, (progress) => {
        setProcessingProgress(progress);
      }, selectedLanguage, translationSettings);

      // For video files, check if we got a structured result with speech transcript
      if (isVideoFile && extractedText && typeof extractedText === 'object' && extractedText.audioTranscript) {
        // Video processing returned structured data
        const speechTranscript = extractedText.audioTranscript || extractedText.content || '';
        
        if (speechTranscript) {
          setTranscript(speechTranscript);
          setUploadedText(speechTranscript);
          
          if (onProgress) {
            onProgress(`✅ Speech extracted successfully: ${speechTranscript.split(/\s+/).length} words`);
          }
        } else {
          setTranscript('No clear speech detected in this video.');
          setUploadedText('No clear speech detected in this video.');
        }
      } else {
        // Regular text processing or fallback
        const textContent = typeof extractedText === 'string' ? extractedText : extractedText?.content || '';
        setUploadedText(textContent);
        setTranscript(textContent);
      }
      
      setTotalWords(
        transcript.split(/\s+/).filter(word => word.trim()).length
      );
      setProcessingProgress('File processed successfully!');
      
      // Clear the file input
      event.target.value = '';
      
    } catch (error) {
      console.error('File processing error:', error);
      setError(`Error processing file: ${error.message}`);
      setProcessingProgress('');
    } finally {
      setIsProcessingFile(false);
      setTimeout(() => setProcessingProgress(''), 3000);
    }
  }, [selectedLanguage, videoProcessingMode]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      const file = files[0];
      handleFileChange({ target: { files: [file] } });
    }
  }, [handleFileChange]);

  // OCR Handlers
  const handleOcrTextExtracted = useCallback((extractedText) => {
    setOcrExtractedText(extractedText);
    setTranscript(extractedText); // Also set as main transcript for summarization
    setUploadedText(extractedText);
    setTotalWords(extractedText.split(/\s+/).filter(word => word.trim()).length);
  }, []);

  const handleOcrAnalysisComplete = useCallback((analysisResult) => {
    setOcrAnalysisResult(analysisResult);
  }, []);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
  }, []);

  const getStatusText = () => {
    const selectedLang = languages.find(lang => lang.code === selectedLanguage)?.name || 'English (US)';
    if (isListening) return `Listening in ${selectedLang}... Speak now`;
    if (isProcessing) return 'Generating summary...';
    return `Ready to listen in ${selectedLang}`;
  };

  const getStatusClass = () => {
    if (isListening) return 'listening';
    if (isProcessing) return 'processing';
    return 'ready';
  };

  // Fallback video processing options if import fails
  const fallbackVideoOptions = [
    {
      id: 'smart',
      name: 'Smart Processing (Recommended)',
      description: 'Tries offline first, falls back to online if needed',
      icon: '🧠',
      speed: 'Fast',
      features: ['Offline first', 'Online fallback', 'Best of both worlds']
    },
    {
      id: 'online',
      name: 'Online Only',
      description: 'Uses cloud-based speech recognition',
      icon: '🌐',
      speed: 'Fast',
      features: ['High accuracy', 'Internet required']
    },
    {
      id: 'offline',
      name: 'Offline Only',
      description: 'Works without internet',
      icon: '🔌',
      speed: 'Fast',
      features: ['No internet required', 'Privacy focused']
    }
  ];

  const getVideoOptions = () => {
    try {
      return getVideoProcessingOptions();
    } catch (error) {
      console.error('Failed to get video processing options:', error);
      return fallbackVideoOptions;
    }
  };

  // Debug: Log video processing options
  useEffect(() => {
    console.log('Video processing options:', getVideoProcessingOptions());
    console.log('Current video processing mode:', videoProcessingMode);
    console.log('Show video options:', showVideoOptions);
  }, [videoProcessingMode, showVideoOptions]);

  return (
    <div className="app">
      <ThreeScene />
      <div className="container">
        <div className="header container-fade-in">
          <h1 className="title subtle-glow-text" data-text="Speech Summarizer">Speech Summarizer</h1>
          <p className="subtitle letter-spacing-effect">Speak and get an instant summary of your speech</p>
        </div>
        {error && (
          <div className="error-message error-shake">{error}</div>
        )}
        <div className="status content-slide-in stagger-1">
          <span className={getStatusClass()}>{getStatusText()}</span>
        </div>

        {/* Tab Navigation */}
        <div className="tabs">
          <button
            className={`tab-button ${activeTab === 'speech' ? 'active' : ''}`}
            onClick={() => setActiveTab('speech')}
          >
            <FaMicrophone style={{ marginRight: '8px' }} />
            Speech Recording
          </button>
          <button
            className={`tab-button ${activeTab === 'upload' ? 'active' : ''}`}
            onClick={() => setActiveTab('upload')}
          >
            <FaUpload style={{ marginRight: '8px' }} />
            File Upload
          </button>
          <button
            className={`tab-button ${activeTab === 'textocr' ? 'active' : ''}`}
            onClick={() => setActiveTab('textocr')}
          >
            <MdImageSearch style={{ marginRight: '8px' }} />
            Text OCR
          </button>
        </div>

        {activeTab === 'speech' && (
          <>
            {/* Language Selection */}
            <div className="language-section">
              <h3 className="section-title">Select Language</h3>
              <div className="language-grid">
                {languages.map((lang) => (
                  <button
                    key={lang.code}
                    className={`language-option ${selectedLanguage === lang.code ? 'selected' : ''}`}
                    onClick={() => handleLanguageChange(lang.code)}
                    disabled={isListening}
                  >
                    <div>
                      <span className="language-name">{lang.name}</span>
                      <span className="language-code">{lang.code}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="controls">
              <button
                className={`mic-button ${isListening ? 'listening' : ''} ${!isRecognitionSupported.current ? 'disabled' : ''}`}
                onClick={isListening ? stopListening : startListening}
                disabled={!isRecognitionSupported.current}
                title={isListening ? 'Stop listening' : 'Start listening'}
              >
                {isListening ? (
                  <FaStop className="mic-icon" />
                ) : (
                  <FaMicrophone className="mic-icon" />
                )}
              </button>
              <button
                className="control-button"
                onClick={generateSummary}
                disabled={!transcript.trim() || isProcessing}
                title="Generate summary"
              >
                <MdSummarize style={{ marginRight: '5px' }} />
                {isProcessing ? 'Processing...' : 'Summarize'}
              </button>
              <button
                className="control-button"
                onClick={clearSession}
                disabled={!transcript.trim() && !summary.trim()}
                title="Clear all"
              >
                Clear
              </button>
              <button
                className="control-button"
                onClick={downloadSummary}
                disabled={!summary.trim()}
                title="Download summary"
              >
                <FaDownload style={{ marginRight: '5px' }} />
                Download
              </button>
            </div>
          </>
        )}

        {activeTab === 'upload' && (
          <>
            {/* Video Processing Options */}
            <div className="video-options-section">
              <h3 className="section-title">
                🎬 Video Processing Mode (Currently: {getVideoOptions().find(opt => opt.id === videoProcessingMode)?.name || 'Smart'})
                <button 
                  className="toggle-button"
                  onClick={() => setShowVideoOptions(!showVideoOptions)}
                >
                  {showVideoOptions ? '▼' : '▶'}
                </button>
              </h3>
              
              {showVideoOptions && (
                <div className="video-options-grid">
                  {getVideoOptions().map((option) => (
                    <div 
                      key={option.id}
                      className={`video-option ${videoProcessingMode === option.id ? 'selected' : ''}`}
                      onClick={() => setVideoProcessingMode(option.id)}
                    >
                      <div className="option-icon">{option.icon}</div>
                      <div className="option-content">
                        <div className="option-title">
                          {option.name}
                          {videoProcessingMode === option.id && <span className="selected-indicator"> ✓ SELECTED</span>}
                        </div>
                        <div className="option-description">{option.description}</div>
                        <div className="option-speed">Speed: {option.speed}</div>
                        <div className="option-features">
                          {option.features.map((feature, index) => (
                            <span key={index} className="feature-tag">{feature}</span>
                          ))}
                        </div>
                        <div className={`connection-status ${
                          option.id === 'offline' ? 'offline' : 
                          option.id === 'online' ? 'online' : 
                          option.id === 'smart' ? 'mixed' : 'online'
                        }`}>
                          <div className="status-dot"></div>
                          {option.id === 'offline' && '🔌 Works offline'}
                          {option.id === 'online' && '🌐 Requires internet'}
                          {option.id === 'smart' && '🧠 Adapts to connection'}
                          {!['offline', 'online', 'smart'].includes(option.id) && '🌐 Requires internet'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* File Upload Area */}
            <div className="upload-section">
              <div 
                className={`upload-area ${isProcessingFile ? 'processing' : ''}`}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={handleFileUpload}
              >
                <div className="upload-icon">
                  <MdFileUpload />
                </div>
                <div className="upload-text">
                  {isProcessingFile ? processingProgress || 'Processing file...' : 'Drop files here or click to upload'}
                </div>
                <div className="upload-subtext">
                  Supports: Text, PDF, Word, Images (OCR), Audio, Video files
                </div>
                <div className="file-type-icons">
                  <span className="file-type-icon">📄 TXT</span>
                  <span className="file-type-icon">📕 PDF</span>
                  <span className="file-type-icon">📘 DOCX</span>
                  <span className="file-type-icon">🖼️ Images</span>
                  <span className="file-type-icon">🎵 Audio</span>
                  <span className="file-type-icon">🎬 Video</span>
                </div>
                {isProcessingFile && (
                  <div className="processing-indicator">
                    <div className="processing-spinner"></div>
                    <div className="processing-text">{processingProgress}</div>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  className="file-input"
                  accept=".txt,.pdf,.docx,.jpg,.jpeg,.png,.gif,.bmp,.tiff,.webp,.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4,.avi,.mov,.wmv,.flv,.webm,.mkv"
                  onChange={handleFileChange}
                  disabled={isProcessingFile}
                  style={{ display: 'none' }}
                />
              </div>
            </div>

            {/* Text Input Area */}
            <div className="text-input-section">
              <h3 className="section-title">Or type/paste text directly</h3>
              <textarea
                className="text-input"
                placeholder="Type or paste your text here..."
                value={uploadedText}
                onChange={(e) => {
                  setUploadedText(e.target.value);
                  setTranscript(e.target.value);
                  setTotalWords(e.target.value.split(/\s+/).filter(word => word.trim()).length);
                }}
              />
            </div>

            <div className="controls">
              <button
                className="control-button"
                onClick={generateSummary}
                disabled={!transcript.trim() || isProcessing}
                title="Generate summary"
              >
                <MdSummarize style={{ marginRight: '5px' }} />
                {isProcessing ? 'Processing...' : 'Summarize'}
              </button>
              <button
                className="control-button"
                onClick={clearSession}
                disabled={!transcript.trim() && !summary.trim()}
                title="Clear all"
              >
                Clear
              </button>
              <button
                className="control-button"
                onClick={downloadSummary}
                disabled={!summary.trim()}
                title="Download summary"
              >
                <FaDownload style={{ marginRight: '5px' }} />
                Download
              </button>
            </div>
          </>
        )}

        {activeTab === 'textocr' && (
          <TextOCR 
            onTextExtracted={handleOcrTextExtracted}
            onAnalysisComplete={handleOcrAnalysisComplete}
          />
        )}

        {sessionStartTime && (
          <div className="session-info content-slide-in stagger-2">
            <span className="micro-bounce stagger-1">Session started: {sessionStartTime.toLocaleTimeString()}</span>
            <span className="micro-bounce stagger-2">Words: {totalWords}</span>
            <span className="micro-bounce stagger-3">Duration: {Math.round((new Date() - sessionStartTime) / 1000 / 60)} min</span>
          </div>
        )}
        
        <div className="transcript-section container-fade-in">
          <h2 className="section-title subtle-glow-text">
            <MdTranscript />
            {videoAnalysisResult ? 'Video Transcript (Exact Spoken Words)' : 'Live Transcript'}
          </h2>
          <div className="transcript-box morphing-background">
            {transcript ? (
              <p className="text-reveal animate-performance" style={{ margin: 0, lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                {transcript}
              </p>
            ) : (
              <div className="empty-state micro-bounce">
                {activeTab === 'speech' ? 'Click the microphone button and start speaking...' : 
                 activeTab === 'textocr' ? 'Upload an image with text using the OCR tab above...' :
                 'Upload a file or type text above...'}
              </div>
            )}
          </div>
          {transcript && (
            <div className="word-count content-slide-in stagger-1">
              {totalWords} words
            </div>
          )}
        </div>

        {/* Smart Summaries Section for Video Analysis */}
        {showSmartSummaries && videoAnalysisResult && (
          <div className="smart-summaries-section">
            <h2 className="section-title">
              <MdSummarize />
              Smart Summaries
            </h2>
            
            {/* Summary Type Buttons */}
            <div className="summary-type-buttons">
              <button
                className={`summary-type-btn ${selectedSummaryType === 'brief' ? 'active' : ''}`}
                onClick={() => setSelectedSummaryType('brief')}
              >
                📋 Brief Summary
              </button>
              <button
                className={`summary-type-btn ${selectedSummaryType === 'detailed' ? 'active' : ''}`}
                onClick={() => setSelectedSummaryType('detailed')}
              >
                📖 Detailed Summary
              </button>
              <button
                className={`summary-type-btn ${selectedSummaryType === 'bulletPoints' ? 'active' : ''}`}
                onClick={() => setSelectedSummaryType('bulletPoints')}
              >
                🔸 Bullet Points
              </button>
              <button
                className={`summary-type-btn ${selectedSummaryType === 'keyPoints' ? 'active' : ''}`}
                onClick={() => setSelectedSummaryType('keyPoints')}
              >
                🎯 Key Points
              </button>
              <button
                className={`summary-type-btn ${selectedSummaryType === 'executive' ? 'active' : ''}`}
                onClick={() => setSelectedSummaryType('executive')}
              >
                📊 Executive Summary
              </button>
            </div>

            {/* Selected Summary Display */}
            <div className="selected-summary-box">
              <h3 className="summary-type-title">
                {selectedSummaryType === 'brief' && '📋 Brief Summary'}
                {selectedSummaryType === 'detailed' && '📖 Detailed Summary'}
                {selectedSummaryType === 'bulletPoints' && '🔸 Bullet Points'}
                {selectedSummaryType === 'keyPoints' && '🎯 Key Points'}
                {selectedSummaryType === 'executive' && '📊 Executive Summary'}
              </h3>
              <div className="summary-content">
                {videoAnalysisResult.summaries[selectedSummaryType] || 'No summary available'}
              </div>
            </div>
          </div>
        )}

        {/* Regular Summary Section */}
        <div className="summary-section container-fade-in stagger-2">
          <h2 className="section-title subtle-glow-text">
            <MdSummarize />
            Summary
          </h2>
          <div className={`summary-box ${isProcessing ? 'loading enhanced-loading' : 'morphing-background'}`}>
            {isProcessing ? (
              <>
                <div className="loading-spinner"></div>
                <span className="micro-bounce">Generating summary...</span>
              </>
            ) : summary ? (
              <div className="text-reveal animate-performance" style={{ margin: 0, lineHeight: '1.8', whiteSpace: 'pre-line' }}>
                {summary}
              </div>
            ) : (
              <div className="empty-state micro-bounce">
                Summary will appear here after you generate it...
              </div>
            )}
          </div>
          {summary && !isProcessing && (
            <div className="word-count content-slide-in stagger-3">
              {summary.split('\n').filter(line => line.trim()).length} key points (from {totalWords} words)
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
