'use client';

import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/i18n/LanguageContext';

interface VoiceInputProps {
  onTranscript: (text: string) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
}

export function VoiceInput({ onTranscript, disabled = false, className = '', placeholder }: VoiceInputProps) {
  const { language, t } = useLanguage();
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    // Check if browser supports Speech Recognition
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      setIsSupported(!!SpeechRecognition);

      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.lang = getSpeechRecognitionLanguage(language);

        recognitionRef.current.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setProcessing(true);
          setTimeout(() => {
            onTranscript(transcript);
            setProcessing(false);
            setIsListening(false);
          }, 100);
        };

        recognitionRef.current.onerror = (event: any) => {
          console.error('Speech recognition error:', event.error);
          let errorMessage = t.voice.error;
          
          if (event.error === 'no-speech') {
            errorMessage = t.voice.notSupported;
          } else if (event.error === 'audio-capture') {
            errorMessage = t.voice.permissionDenied;
          } else if (event.error === 'not-allowed') {
            errorMessage = t.voice.permissionDenied;
          }
          
          setError(errorMessage);
          setIsListening(false);
          setProcessing(false);
        };

        recognitionRef.current.onend = () => {
          setIsListening(false);
          setProcessing(false);
        };
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [language, onTranscript, t]);

  const getSpeechRecognitionLanguage = (lang: string): string => {
    const languageMap: Record<string, string> = {
      en: 'en-IN', // Indian English
      hi: 'hi-IN', // Hindi
    };
    return languageMap[lang] || 'en-IN';
  };

  const startListening = () => {
    if (!isSupported) {
      setError(t.voice.notSupported);
      return;
    }

    if (recognitionRef.current) {
      try {
        setError(null);
        setIsListening(true);
        recognitionRef.current.start();
      } catch (err) {
        console.error('Error starting speech recognition:', err);
        setError(t.voice.error);
        setIsListening(false);
      }
    }
  };

  const stopListening = () => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  if (!isSupported && !error) {
    return null; // Don't show button if not supported
  }

  return (
    <div className={`relative ${className}`}>
      <Button
        type="button"
        variant={isListening ? 'destructive' : 'outline'}
        size="icon"
        onClick={toggleListening}
        disabled={disabled || processing}
        className={`rounded-full ${isListening ? 'bg-red-500 hover:bg-red-600' : ''}`}
        aria-label={isListening ? t.voice.stopRecording : t.voice.startRecording}
      >
        {processing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : isListening ? (
          <MicOff className="h-4 w-4" />
        ) : (
          <Mic className="h-4 w-4" />
        )}
      </Button>
      
      {isListening && (
        <div className="absolute -top-10 left-1/2 transform -translate-x-1/2 bg-red-500 text-white px-3 py-1 rounded-full text-xs whitespace-nowrap animate-pulse">
          {t.voice.listening}
        </div>
      )}

      {error && (
        <div className="absolute -top-10 left-1/2 transform -translate-x-1/2 bg-red-500 text-white px-3 py-1 rounded-full text-xs whitespace-nowrap">
          {error}
        </div>
      )}
    </div>
  );
}


