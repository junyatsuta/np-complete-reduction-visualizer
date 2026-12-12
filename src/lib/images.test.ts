import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { IMAGES, type RemoteImage } from './images';

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|ico|bmp)$/i;

function imageFiles(dir: string): string[] {
  let out: string[] = [];
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out = out.concat(imageFiles(p));
    else if (IMAGE_EXT.test(name)) out.push(p);
  }
  return out;
}

function all(): RemoteImage[] {
  return [IMAGES.logo, IMAGES.title.ja.light, IMAGES.title.ja.dark, IMAGES.title.en.light, IMAGES.title.en.dark, IMAGES.privacyContactEmail.light, IMAGES.privacyContactEmail.dark, IMAGES.icon, IMAGES.appleIcon];
}

describe('サイトの画像（S3 から配信）', () => {
  it('画像ファイルをリポジトリ（src/・public/）に置かない', () => {
    expect([...imageFiles('src'), ...imageFiles('public')]).toEqual([]);
  });

  it('どの画像も配信元の images/ 以下を指し、大きさが書いてある', () => {
    for (const img of all()) {
      expect(img.src).toMatch(/\/images\/[\w.-]+\.png$/);
      expect(img.width).toBeGreaterThan(0);
      expect(img.height).toBeGreaterThan(0);
    }
  });
});
