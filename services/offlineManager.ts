
import { PackStatus } from '../types';

const STORAGE_KEY = 'linguaflow_offline_packs';

interface StoredPack {
  status: PackStatus;
  version: number;
  lastUpdated: number;
}

interface StorageSchema {
  [langCode: string]: StoredPack;
}

class OfflineManager {
  private listeners: Set<() => void> = new Set();

  constructor() {
    if (!localStorage.getItem(STORAGE_KEY)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({}));
    }
  }

  private getStorage(): StorageSchema {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  private setStorage(data: StorageSchema) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    this.notify();
  }

  getPackStatus(code: string): PackStatus {
    const storage = this.getStorage();
    return storage[code]?.status || 'idle';
  }

  downloadPack(code: string, onProgress: (percent: number) => void): Promise<void> {
    return new Promise((resolve) => {
      // Set status to downloading
      const storage = this.getStorage();
      storage[code] = { ...storage[code], status: 'downloading' };
      this.setStorage(storage);

      // Simulate download progress
      let progress = 0;
      const interval = setInterval(() => {
        progress += Math.random() * 15; // Random increment
        if (progress > 100) progress = 100;
        
        onProgress(Math.floor(progress));

        if (progress === 100) {
          clearInterval(interval);
          const finalStorage = this.getStorage();
          finalStorage[code] = { 
            status: 'downloaded', 
            version: 1, 
            lastUpdated: Date.now() 
          };
          this.setStorage(finalStorage);
          resolve();
        }
      }, 300);
    });
  }

  deletePack(code: string) {
    const storage = this.getStorage();
    delete storage[code];
    this.setStorage(storage);
  }

  checkForUpdates() {
    // Simulate finding an update for a random downloaded pack
    const storage = this.getStorage();
    const codes = Object.keys(storage);
    if (codes.length > 0) {
      const randomCode = codes[Math.floor(Math.random() * codes.length)];
      if (storage[randomCode].status === 'downloaded') {
        storage[randomCode].status = 'update_available';
        this.setStorage(storage);
      }
    }
  }

  subscribe(callback: () => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  private notify() {
    this.listeners.forEach(cb => cb());
  }
}

export const offlineManager = new OfflineManager();
