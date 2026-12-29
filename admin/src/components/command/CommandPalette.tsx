'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, ArrowRight, CornerDownLeft } from 'lucide-react';
import { FORAY_CONTROL_DOMAINS } from '../../lib/constants/navigation';
import { DomainIcon } from '../ui/DomainIcon';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const filteredItems = FORAY_CONTROL_DOMAINS.filter((item) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q)
    );
  });

  const handleSelect = (href: string) => {
    router.push(href);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev === 0 ? filteredItems.length - 1 : prev - 1
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        handleSelect(filteredItems[selectedIndex].href);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-foray-surface border border-foray-border rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-foray-border bg-foray-surface-elevated/50">
          <Search size={18} className="text-foray-muted mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search domains, commands, or audit records... (Cmd+K)"
            className="w-full bg-transparent text-sm text-foray-text placeholder:text-foray-subtle focus:outline-none"
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="text-foray-subtle hover:text-foray-text p-1"
            >
              <X size={16} />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-foray-surface border border-foray-border rounded text-foray-subtle">
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-2 divide-y divide-foray-border/30">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-foray-muted">
              No matching commands or domains found for &quot;{query}&quot;
            </div>
          ) : (
            <div className="space-y-1">
              <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-foray-subtle">
                FORAY Control Domains ({filteredItems.length})
              </div>
              {filteredItems.map((item, index) => {
                const isSelected = index === selectedIndex;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.href)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-colors ${
                      isSelected
                        ? 'bg-foray-accent-muted text-foray-text border border-foray-accent/40'
                        : 'text-foray-muted hover:bg-foray-surface-elevated hover:text-foray-text border border-transparent'
                    }`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-foray-accent text-foray-bg'
                            : 'bg-foray-surface border border-foray-border text-foray-muted'
                        }`}
                      >
                        <DomainIcon name={item.iconName} size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-semibold text-foray-text">
                            {item.name}
                          </span>
                          <span className="text-[10px] font-mono text-foray-subtle">
                            D{item.domainNumber}
                          </span>
                        </div>
                        <p className="text-[11px] text-foray-muted truncate">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    {isSelected && (
                      <div className="flex items-center text-foray-accent text-xs font-mono ml-2 shrink-0">
                        <CornerDownLeft size={13} className="mr-1" />
                        <span>Open</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 border-t border-foray-border bg-foray-bg/60 flex items-center justify-between text-[11px] text-foray-subtle font-mono">
          <div className="flex items-center space-x-3">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
            <span>ESC Close</span>
          </div>
          <div>FORAY Control Command Engine</div>
        </div>
      </div>
    </div>
  );
}

