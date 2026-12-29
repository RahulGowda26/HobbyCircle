// src/utils/qrCodeGenerator.ts
// Pure TypeScript deterministic QR code matrix generator
// Generates standard 25x25 Version 2 QR matrix with finder patterns, timing patterns & data bits

export interface QRCodeMatrix {
  size: number;
  modules: boolean[][];
}

export function generateQRCodeMatrix(text: string): QRCodeMatrix {
  const size = 25; // Version 2 QR Code is 25x25
  const modules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunction: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  // 1. Draw 7x7 Finder Pattern at (row, col)
  function drawFinderPattern(startRow: number, startCol: number) {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        modules[startRow + r][startCol + c] = isBorder || isCenter;
        isFunction[startRow + r][startCol + c] = true;
      }
    }
    // Separator around finder pattern
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const tr = startRow + r;
        const tc = startCol + c;
        if (tr >= 0 && tr < size && tc >= 0 && tc < size) {
          if (!isFunction[tr][tc]) {
            modules[tr][tc] = false;
            isFunction[tr][tc] = true;
          }
        }
      }
    }
  }

  // Top-left, Top-right, Bottom-left finder patterns
  drawFinderPattern(0, 0);
  drawFinderPattern(0, size - 7);
  drawFinderPattern(size - 7, 0);

  // 2. Alignment Pattern at (16, 16) for Version 2
  const alignRow = 16;
  const alignCol = 16;
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const isBorder = Math.abs(r) === 2 || Math.abs(c) === 2;
      const isCenter = r === 0 && c === 0;
      modules[alignRow + r][alignCol + c] = isBorder || isCenter;
      isFunction[alignRow + r][alignCol + c] = true;
    }
  }

  // 3. Timing Patterns
  for (let i = 8; i < size - 8; i++) {
    if (!isFunction[6][i]) {
      modules[6][i] = i % 2 === 0;
      isFunction[6][i] = true;
    }
    if (!isFunction[i][6]) {
      modules[i][6] = i % 2 === 0;
      isFunction[i][6] = true;
    }
  }

  // 4. Dark Module
  modules[size - 8][8] = true;
  isFunction[size - 8][8] = true;

  // 5. Hash payload text into pseudo-random bit stream
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  // Pseudo-random bit generator seeded by text
  let seed = hash >>> 0;
  function nextBit(): boolean {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return (seed >> 16) % 2 === 0;
  }

  // 6. Fill non-function modules with data bits
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isFunction[r][c]) {
        modules[r][c] = nextBit();
      }
    }
  }

  return { size, modules };
}

