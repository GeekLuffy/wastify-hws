'use client';

import { useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { Language } from '@/i18n/languages';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Languages, Check } from 'lucide-react';

export function LanguageSwitcher() {
  const { language, setLanguage, availableLanguages } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    setIsOpen(false);
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative text-gray-600 hover:text-gov-primary hover:bg-blue-50"
          aria-label="Change language"
        >
          <Languages className="h-5 w-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 bg-white border-gray-200">
        <div className="px-4 py-2 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 text-sm">Select Language</h3>
        </div>
        {Object.values(availableLanguages).map((langInfo) => (
          <DropdownMenuItem
            key={langInfo.code}
            onClick={() => handleLanguageChange(langInfo.code)}
            className="px-4 py-3 hover:bg-gray-50 cursor-pointer flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <span className="text-xl">{langInfo.flag}</span>
              <div className="flex flex-col">
                <span className="font-medium text-gray-900 text-sm">{langInfo.name}</span>
                <span className="text-xs text-gray-600">{langInfo.nativeName}</span>
              </div>
            </div>
            {language === langInfo.code && (
              <Check className="h-4 w-4 text-gov-primary" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}


