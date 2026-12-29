'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Home } from 'lucide-react';
import { FORAY_CONTROL_DOMAINS } from '../../lib/constants/navigation';

export function Breadcrumbs() {
  const pathname = usePathname();

  if (pathname === '/') {
    return (
      <div className="flex items-center text-xs text-foray-muted font-medium">
        <Home size={14} className="text-foray-accent mr-1.5" />
        <span className="text-foray-text">Executive Overview</span>
      </div>
    );
  }

  const currentDomain = FORAY_CONTROL_DOMAINS.find(
    (d) => d.href !== '/' && (pathname === d.href || pathname.startsWith(`${d.href}/`))
  );

  const subPath = currentDomain && pathname !== currentDomain.href
    ? pathname.replace(currentDomain.href, '').split('/').filter(Boolean)
    : [];

  return (
    <nav className="flex items-center text-xs text-foray-muted font-medium space-x-1.5 overflow-x-auto whitespace-nowrap py-1">
      <Link
        href="/"
        className="flex items-center hover:text-foray-accent transition-colors"
      >
        <Home size={13} className="mr-1" />
        <span>Overview</span>
      </Link>

      {currentDomain && (
        <>
          <ChevronRight size={12} className="text-foray-subtle shrink-0" />
          <Link
            href={currentDomain.href}
            className={`hover:text-foray-accent transition-colors ${
              subPath.length === 0 ? 'text-foray-text font-semibold' : ''
            }`}
          >
            {currentDomain.name}
          </Link>
        </>
      )}

      {subPath.map((segment, idx) => {
        const isLast = idx === subPath.length - 1;
        const segmentTitle = segment
          .replace(/-/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());

        return (
          <React.Fragment key={segment}>
            <ChevronRight size={12} className="text-foray-subtle shrink-0" />
            <span
              className={isLast ? 'text-foray-text font-semibold' : 'text-foray-muted'}
            >
              {segmentTitle}
            </span>
          </React.Fragment>
        );
      })}
    </nav>
  );
}

