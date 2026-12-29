// src/screens/tracker/ManualSessionModal.tsx
// Seamless wrapper delegating to the approved LogActivityModal (Screen 3)
// Guarantees consistent locked UX across all entry points.

import React from 'react';
import type { HobbyTemplate, HobbySession } from '../../types/hobby-session';
import { LogActivityModal } from './LogActivityModal';

interface ManualSessionModalProps {
  visible: boolean;
  template?: HobbyTemplate | null;
  onClose: () => void;
  onSessionLogged: (session: HobbySession) => void;
}

export function ManualSessionModal({
  visible,
  template,
  onClose,
  onSessionLogged,
}: ManualSessionModalProps) {
  return (
    <LogActivityModal
      visible={visible}
      initialActivity={template}
      onClose={onClose}
      onSessionLogged={onSessionLogged}
    />
  );
}
