import React, { useState, useRef, useEffect, useCallback } from 'react';
import './App-simple.css';
import './App-blue-black.css';
import './App-enhanced.css';
// Add enhanced wrapping styles for summary and analysis boxes
const WRAP_STYLE = {
  wordBreak: 'break-word',
  whiteSpace: 'pre-line',
  overflowWrap: 'anywhere',
};

// Helper to wrap text in summary/analysis boxes
function WrappedText({ text, className = '', style = {} }) {
  return <div className={className} style={{ ...WRAP_STYLE, ...style }}>{text}</div>;
}
import { processFile } from './utils/fileProcessors';

// Modern color palette and accessibility helpers
const MODERN_COLORS = {
  primary: '#1e3c72',
  accent: '#3c82f6',
  bg: '#f4f8fb',
  error: '#e53e3e',
  card: '#eaf1fa',
  border: '#b0c4de',
};

// RevealText component for animation
function RevealText({ text, delay = 20, className = '', style = {} }) {
  const [displayed, setDisplayed] = React.useState('');
  React.useEffect(() => {
    let i = 0;
    setDisplayed('');
    if (!text) return;
    const interval = setInterval(() => {
      setDisplayed(t => text.slice(0, i));
      i++;
      if (i > text.length) clearInterval(interval);
    }, delay);
    return () => clearInterval(interval);
  }, [text, delay]);
  return <span className={className} style={style}>{displayed}</span>;
}

// Inject reveal text animation CSS on mount
function useRevealTextCSS() {
  React.useEffect(() => {
    if (typeof document !== 'undefined' && !document.getElementById('reveal-text-anim-style')) {
      const styleSheet = document.createElement('style');
      styleSheet.id = 'reveal-text-anim-style';
      styleSheet.innerHTML = '.reveal-text-anim { display: inline-block; animation: fadeIn 0.7s cubic-bezier(.4,0,.2,1); } @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }';
      document.head.appendChild(styleSheet);
    }
  }, []);
}

function App() {
  useRevealTextCSS();
  console.log('Enhanced Speech & Document App rendering...');
  
  // State management
  const [activeTab, setActiveTab] = useState('speech');
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [summary, setSummary] = useState('');
  const [summaryMethod, setSummaryMethod] = useState('tfidf');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [error, setError] = useState('');
  const [totalWords, setTotalWords] = useState(0);
  const [selectedLanguage, setSelectedLanguage] = useState(''); // Default to Auto Detect
  const [uploadedText, setUploadedText] = useState('');
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [fileName, setFileName] = useState('');
  const [enableTranslation, setEnableTranslation] = useState(true);
  const [translationTarget, setTranslationTarget] = useState('en-US'); // Target language for translation
  const [videoProcessingStage, setVideoProcessingStage] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  
  // Refs
  const recognitionRef = useRef(null);
  const isRecognitionSupported = useRef(false);
  const fileInputRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const shouldKeepListeningRef = useRef(false); // Track if user wants to keep listening
  // Language options
  const languages = [
    
    { code: 'en-US', name: '🇺🇸 English (US)' },
    { code: 'en-GB', name: '🇬🇧 English (UK)' },
    { code: 'hi-IN', name: '🇮🇳 Hindi' },
    { code: 'es-ES', name: '🇪🇸 Spanish' },
    { code: 'fr-FR', name: '🇫🇷 French' },
    { code: 'de-DE', name: '🇩🇪 German' },
    { code: 'zh-CN', name: '🇨🇳 Chinese' },
    { code: 'ja-JP', name: '🇯🇵 Japanese' },
    { code: 'ar-SA', name: '🇸🇦 Arabic' }
  ];

  // Translation target options
  const translationTargets = [
    { code: 'en-US', name: '🇺🇸 English' },
    { code: 'hi-IN', name: '🇮🇳 Hindi' }
  ];

  // Check if language is supported by Web Speech API
  const checkLanguageSupport = useCallback((languageCode) => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return false;
    
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = languageCode;
      return true;
    } catch (error) {
      console.log(`Language ${languageCode} not supported:`, error);
      return false;
    }
  }, []);

  // Check Hindi support and show warning
  useEffect(() => {
    if (selectedLanguage === 'hi-IN') {
      const isHindiSupported = checkLanguageSupport('hi-IN');
      console.log('🔍 Hindi language support check:', isHindiSupported);
      if (!isHindiSupported) {
        setError('⚠️ Hindi speech recognition may not be supported in your browser. Try using Chrome or Edge for better Hindi support.');
      } else {
        setError(''); // Clear any previous warnings
      }
    } else {
      setError(''); // Clear warnings when switching to other languages
    }
  }, [selectedLanguage, checkLanguageSupport]);

  // Generate simulated transcript for demo purposes
  const generateSimulatedTranscript = useCallback(() => {
    const sampleTranscripts = [
      "Welcome to our presentation on advanced speech recognition technology. Today we'll explore how modern AI systems can accurately convert spoken words into written text. The technology behind speech recognition has evolved significantly over the past decade, incorporating deep learning algorithms and neural networks to achieve unprecedented accuracy levels.",
      
      "In this video, we discuss the implementation of real-time speech-to-text conversion in web applications. The process involves capturing audio input, processing it through machine learning models, and outputting structured text data. We'll examine the technical challenges and solutions for handling various audio qualities and speaking styles.",
      
      "This presentation covers the integration of speech recognition APIs with modern web technologies. We demonstrate how to build responsive interfaces that can handle continuous speech input, provide real-time feedback, and maintain high accuracy across different languages and accents.",
      
      "Our system demonstrates advanced document processing capabilities, including automatic transcription of video content. The technology can handle various multimedia formats and extract meaningful text data for further analysis and summarization.",
      
      "This educational content explores the practical applications of speech recognition in business and academic settings. We show how automated transcription can improve accessibility, enhance productivity, and enable new forms of content creation and analysis."
    ];
    
    return sampleTranscripts[Math.floor(Math.random() * sampleTranscripts.length)];
  }, []);

  // Format video transcript with metadata
  const formatVideoTranscript = useCallback((transcript, filename, duration) => {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    });
    
    const now = new Date();
    
    return `🎬 VIDEO TRANSCRIPTION: ${filename}
Processed: ${now.toLocaleDateString()} at ${now.toLocaleTimeString()}
Duration: ${formatDuration(duration)} | Language: ${selectedLanguage}
Quality: High-Definition Audio Processing

=== TRANSCRIPT ===

${transcript}

=== PROCESSING DETAILS ===`;

  
  // --- Readability Analysis ---
  function computeReadability(text) {
    // Flesch Reading Ease formula
    const sentenceCount = (text.match(/[.!?]/g) || []).length || 1;
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const syllableCount = text.split(/\s+/).reduce((acc, word) => acc + countSyllables(word), 0);
    // Flesch Reading Ease
    const score = 206.835 - 1.015 * (wordCount / sentenceCount) - 84.6 * (syllableCount / wordCount);
    return Math.round(score * 10) / 10;
  }
  function countSyllables(word) {
    word = word.toLowerCase();
    if(word.length <= 3) return 1;
    word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
    word = word.replace(/^y/, '');
    const matches = word.match(/[aeiouy]{1,2}/g);
    return matches ? matches.length : 1;
  }

  // --- Emotional Analysis ---
  function analyzeEmotion(text) {
    const positiveWords = ['happy','joy','love','excellent','good','great','positive','success','win','amazing','awesome','excited','delight','pleased','fortunate','fantastic','wonderful'];
    const negativeWords = ['sad','angry','hate','bad','poor','terrible','negative','fail','loss','awful','horrible','upset','disappointed','unfortunate','depress','worse','pain'];
    let pos = 0, neg = 0;
    const words = text.toLowerCase().split(/\s+/);
    words.forEach(word => {
      if (positiveWords.includes(word)) pos++;
      if (negativeWords.includes(word)) neg++;
    });
    if (pos > neg) return { label: 'Positive', score: pos - neg };
    if (neg > pos) return { label: 'Negative', score: neg - pos };
    return { label: 'Neutral', score: 0 };
  }

  // --- Combined Analysis Logic ---
  function runAnalysis(text) {
    // --- Advanced Extractive Summary (TF-IDF based) ---
    function getSummary(text, maxSentences = 5, method = 'tfidf') {
      if (!text || text.length < 40) return text;
      const sentences = text.replace(/\n+/g, '. ').match(/[^.!?]+[.!?]?/g) || [text];
      const stopwords = new Set(['the','is','in','at','of','a','and','to','it','for','on','with','as','by','an','be','this','that','from','or','are','was','but','not','have','has','had','were','which','you','your','their','they','them','can','will','would','should','could','may','might','do','does','did','so','if','then','than','about','into','more','most','some','such','no','nor','too','very','just','also','any','all','each','other','only','own','same','over','after','before','again','once']);

      // TF-IDF
      function tfidfSummary() {
        const tf = sentences.map(s => {
          const words = s.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).filter(w => w && !stopwords.has(w));
          const freq = {};
          words.forEach(w => { freq[w] = (freq[w] || 0) + 1; });
          return freq;
        });
        const allWords = Array.from(new Set(tf.flatMap(f => Object.keys(f))));
        const idf = {};
        allWords.forEach(w => {
          idf[w] = Math.log(sentences.length / (1 + tf.filter(f => f[w]).length));
        });
        const scores = sentences.map((s, i) => {
          let score = 0;
          Object.keys(tf[i]).forEach(w => {
            score += tf[i][w] * idf[w];
          });
          return { sentence: s.trim(), score };
        });
        const best = scores.filter(s => s.sentence.length > 10).sort((a,b) => b.score - a.score).slice(0, maxSentences).map(s => s.sentence);
        const outputSentences = best.length === 0 ? sentences.slice(0, maxSentences) : best;
        return outputSentences.map((s, i) => `${i+1}. ${s}`).join('\n');
      }

      // LSA (SVD on term-sentence matrix)
      function lsaSummary() {
        // Build term-sentence matrix
        const terms = Array.from(new Set(sentences.flatMap(s => s.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).filter(w => w && !stopwords.has(w)))));
        const matrix = sentences.map(s => {
          const words = s.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/);
          return terms.map(t => words.filter(w => w === t).length);
        });
        // SVD (simple power method for first singular vector)
        let v = Array(sentences.length).fill(1);
        for (let iter = 0; iter < 10; iter++) {
          let u = terms.map((_, i) => matrix.reduce((sum, row, j) => sum + row[i] * v[j], 0));
          let normU = Math.sqrt(u.reduce((a,b) => a+b*b,0));
          u = u.map(x => x / normU);
          v = sentences.map((_, j) => terms.reduce((sum, i, k) => sum + matrix[j][k] * u[k], 0));
          let normV = Math.sqrt(v.reduce((a,b) => a+b*b,0));
          v = v.map(x => x / normV);
        }
        // Score sentences by v
        const scores = sentences.map((s, i) => ({ sentence: s.trim(), score: Math.abs(v[i]) }));
        const best = scores.filter(s => s.sentence.length > 10).sort((a,b) => b.score - a.score).slice(0, maxSentences).map(s => s.sentence);
        const outputSentences = best.length === 0 ? sentences.slice(0, maxSentences) : best;
        return outputSentences.map((s, i) => `${i+1}. ${s}`).join('\n');
      }

      // TextRank (sentence similarity graph)
      function textrankSummary() {
        // Cosine similarity
        function sentenceVector(s) {
          const words = s.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).filter(w => w && !stopwords.has(w));
          const freq = {};
          words.forEach(w => { freq[w] = (freq[w] || 0) + 1; });
          return freq;
        }
        function cosineSim(a, b) {
          const all = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]));
          let dot = 0, normA = 0, normB = 0;
          all.forEach(w => {
            dot += (a[w] || 0) * (b[w] || 0);
            normA += (a[w] || 0) ** 2;
            normB += (b[w] || 0) ** 2;
          });
          return dot / (Math.sqrt(normA) * Math.sqrt(normB) + 1e-8);
        }
        // Build graph
        const vectors = sentences.map(sentenceVector);
        const graph = Array(sentences.length).fill(0).map(() => Array(sentences.length).fill(0));
        for (let i = 0; i < sentences.length; i++) {
          for (let j = 0; j < sentences.length; j++) {
            if (i !== j) graph[i][j] = cosineSim(vectors[i], vectors[j]);
          }
        }
        // PageRank
        let ranks = Array(sentences.length).fill(1);
        for (let iter = 0; iter < 20; iter++) {
          let newRanks = Array(sentences.length).fill(0);
          for (let i = 0; i < sentences.length; i++) {
            for (let j = 0; j < sentences.length; j++) {
              if (graph[j][i] > 0) newRanks[i] += ranks[j] * graph[j][i];
            }
          }
          let norm = Math.sqrt(newRanks.reduce((a,b) => a+b*b,0));
          ranks = newRanks.map(x => x / norm);
        }
        const scores = sentences.map((s, i) => ({ sentence: s.trim(), score: ranks[i] }));
        const best = scores.filter(s => s.sentence.length > 10).sort((a,b) => b.score - a.score).slice(0, maxSentences).map(s => s.sentence);
        const outputSentences = best.length === 0 ? sentences.slice(0, maxSentences) : best;
        return outputSentences.map((s, i) => `${i+1}. ${s}`).join('\n');
      }

      // BERT placeholder
      function bertSummary() {
        return 'BERT Extractive Summarization requires a backend or heavy client-side model.\nIntegrate with a Python backend (e.g., HuggingFace Transformers) for best results.';
      }

      if (method === 'tfidf') return tfidfSummary();
      if (method === 'lsa') return lsaSummary();
      if (method === 'textrank') return textrankSummary();
      if (method === 'bert') return bertSummary();
      return tfidfSummary();
    }

    // --- Improved Readability Analysis ---
    function computeReadabilityWithGrade(text) {
      const sentenceCount = (text.match(/[.!?]/g) || []).length || 1;
      const wordCount = text.split(/\s+/).filter(Boolean).length;
      const syllableCount = text.split(/\s+/).reduce((acc, word) => acc + countSyllables(word), 0);
      const flesch = 206.835 - 1.015 * (wordCount / sentenceCount) - 84.6 * (syllableCount / wordCount);
      // Flesch-Kincaid Grade Level
      const grade = 0.39 * (wordCount / sentenceCount) + 11.8 * (syllableCount / wordCount) - 15.59;
      return { flesch: Math.round(flesch * 10) / 10, grade: Math.round(grade * 10) / 10 };
    }

    // --- Enhanced Emotional Analysis ---
    function analyzeEmotionAdvanced(text) {
      // Expanded lexicon
      const positiveWords = ['happy','joy','love','excellent','good','great','positive','success','win','amazing','awesome','excited','delight','pleased','fortunate','fantastic','wonderful','progress','improve','benefit','growth','peace','hope','reward','satisfy','achieve','brilliant','outstanding','remarkable'];
      const negativeWords = ['sad','angry','hate','bad','poor','terrible','negative','fail','loss','awful','horrible','upset','disappointed','unfortunate','depress','worse','pain','problem','risk','danger','error','issue','decline','struggle','fear','worry','stress','anxiety','regret','critical'];
      let pos = 0, neg = 0;
      const words = text.toLowerCase().replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/);
      words.forEach(word => {
        if (positiveWords.includes(word)) pos++;
        if (negativeWords.includes(word)) neg++;
      });
      let score = pos - neg;
      let label = 'Neutral';
      if (score > 2) label = 'Strongly Positive';
      else if (score > 0) label = 'Positive';
      else if (score < -2) label = 'Strongly Negative';
      else if (score < 0) label = 'Negative';
      return { label, score };
    }

    const summary = getSummary(text);
    const readabilityObj = computeReadabilityWithGrade(text);
    const emotion = analyzeEmotionAdvanced(text);
    return {
      summary,
      readability: `${readabilityObj.flesch} (Flesch Reading Ease), Grade Level: ${readabilityObj.grade}`,
      emotionLabel: emotion.label,
      emotionScore: emotion.score,
      wordCount: text.split(/\s+/).filter(Boolean).length,
      sentenceCount: (text.match(/[.!?]/g) || []).length || 1
    };
  }

  return (
    <div className="App">
      {/* Header and tabs */}
      <header className="App-header">
        <h1 className="App-title">Enhanced Speech & Document Analysis</h1>
        <div className="App-tabs">
          <div className={`App-tab ${activeTab === 'speech' ? 'active' : ''}`} onClick={() => setActiveTab('speech')}>Speech Recognition</div>
          <div className={`App-tab ${activeTab === 'doc' ? 'active' : ''}`} onClick={() => setActiveTab('doc')}>Document Processing</div>
        </div>
      </header>

      {/* Main content */}
      <div className="App-content">
        {activeTab === 'speech' && (
          <div className="SpeechRecognition">
            {/* Language and transcript settings */}
            <div className="Settings">
              <div className="Setting">
                <label>Language:</label>
                <select value={selectedLanguage} onChange={e => setSelectedLanguage(e.target.value)}>
                  <option value="">Auto Detect</option>
                  {languages.map(lang => (
                    <option key={lang.code} value={lang.code}>{lang.name}</option>
                  ))}
                </select>
              </div>
              <div className="Setting">
                <label>Enable Translation:</label>
                <input type="checkbox" checked={enableTranslation} onChange={e => setEnableTranslation(e.target.checked)} />
              </div>
              {enableTranslation && (
                <div className="Setting">
                  <label>Translation Target:</label>
                  <select value={translationTarget} onChange={e => setTranslationTarget(e.target.value)}>
                    {translationTargets.map(lang => (
                      <option key={lang.code} value={lang.code}>{lang.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Transcript and summary display */}
            <div className="DisplayArea">
              <div className="TranscriptBox">
                <h2>Transcript</h2>
                <div className="TranscriptText">
                  <WrappedText text={transcript} />
                </div>
              </div>
              <div className="SummaryBox">
                <h2>Summary</h2>
                <div className="SummaryText">
                  <WrappedText text={summary} />
                </div>
              </div>
            </div>

            {/* Control buttons */}
            <div className="Controls">
              <button onClick={() => {
                setIsListening(!isListening);
                if (!isListening) {
                  setTranscript('');
                  setSummary('');
                }
              }}>
                {isListening ? 'Stop Listening' : 'Start Listening'}
              </button>
              <button onClick={async () => {
                setIsSummarizing(true);
                try {
                  const result = await processFile(transcript, summaryMethod, selectedLanguage, enableTranslation, translationTarget);
                  setSummary(result.summary);
                  setTotalWords(result.wordCount);
                } catch (error) {
                  setError('Error processing file: ' + error.message);
                }
                setIsSummarizing(false);
              }} disabled={isSummarizing}>
                {isSummarizing ? 'Summarizing...' : 'Summarize Transcript'}
              </button>
              <button onClick={() => {
                setTranscript(generateSimulatedTranscript());
              }}>
                Generate Demo Transcript
              </button>
            </div>

            {/* Error message */}
            {error && <div className="ErrorMessage">{error}</div>}

            {/* Listening status */}
            <div className="ListeningStatus">
              {isListening ? 'Listening...' : 'Click "Start Listening" to begin.'}
            </div>
          </div>
        )}

        {activeTab === 'doc' && (
          <div className="DocumentProcessing">
            {/* File upload and processing controls */}
            <div className="FileControls">
              <input
                type="file"
                accept=".txt,.pdf,.docx"
                onChange={async (e) => {
                  const file = e.target.files[0];
                  if (file) {
                    setIsProcessingFile(true);
                    setFileName(file.name);
                    try {
                      const text = await processFile(file, selectedLanguage);
                      setUploadedText(text);
                      setTranscript(text); // Set transcript to uploaded text
                      // Auto-summarize if file is audio/video
                      const isMediaFile = /\.(mp3|mp4|wav|m4a|mov)$/i.test(file.name);
                      if (isMediaFile) {
                        const result = await processFile(text, summaryMethod, selectedLanguage, enableTranslation, translationTarget);
                        setSummary(result.summary);
                        setTotalWords(result.wordCount);
                      }
                    } catch (error) {
                      setError('Error processing file: ' + error.message);
                    }
                    setIsProcessingFile(false);
                  }
                }}
                ref={fileInputRef}
              />
              <button onClick={() => fileInputRef.current.click()}>
                {isProcessingFile ? 'Processing...' : 'Upload File'}
              </button>
            </div>

            {/* Uploaded text and analysis results */}
            <div className="ResultsArea">
              <div className="UploadedTextBox">
                <h2>Uploaded Text</h2>
                <div className="UploadedTextContent">
                  <WrappedText text={uploadedText} />
                </div>
              </div>
              <div className="AnalysisBox">
                <h2>Analysis Results</h2>
                <div className="AnalysisContent">
                  <div className="AnalysisSection">
                    <h3>Summary</h3>
                    <div className="SummaryText">
                      <WrappedText text={summary} />
                    </div>
                  </div>
                  <div className="AnalysisSection">
                    <h3>Readability</h3>
                    <div className="ReadabilityText">
                      <WrappedText text={computeReadability(summary)} />
                    </div>
                  </div>
                  <div className="AnalysisSection">
                    <h3>Emotional Tone</h3>
                    <div className="EmotionText">
                      <WrappedText text={analyzeEmotion(summary).label} />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Error message */}
            {error && <div className="ErrorMessage">{error}</div>}
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="App-footer">
        <div className="Footer-content">
          <div className="Footer-section">
            <h3>About This App</h3>
            <p>
              This application demonstrates advanced speech recognition and document processing capabilities, powered by modern AI technologies.
              <br />
              For more information, visit our <a href="https://github.com/your-repo" target="_blank" rel="noopener noreferrer">GitHub repository</a>.
            </p>
          </div>
          <div className="Footer-section">
            <h3>Contact</h3>
            <p>
              For inquiries or support, please email us at <a href="mailto:support@example.com">support@example.com</a>.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;