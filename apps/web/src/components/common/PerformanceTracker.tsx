import React, { useEffect, useRef } from 'react';

interface PerformanceTrackerProps {
  children: React.ReactNode;
  enableTracking?: boolean; // Toggle option for performance tracking
  enableMemoryLogging?: boolean; // Toggle for memory usage logging
  memoryLogInterval?: number; // Interval for memory logging in ms
  logToFile?: boolean; // Whether to log to file
}

// Performance log storage for local file writing
class PerformanceLogger {
  private static logs: string[] = [];
  private static isWriting = false;
  private static logServerUrl = 'http://localhost:5001/api/performance/log';

  static addLog(message: string) {
    const logEntry = message;
    this.logs.push(logEntry);

    // Also log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[${new Date().toISOString()}] ${logEntry}`);
    }
  }

  static async writeLogToFile(message: string) {
    try {
      await fetch(this.logServerUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message }),
      });
    } catch (error) {
      // Silently fail if log server is not running
      // This ensures the app continues to work even without the log server
      if (process.env.NODE_ENV === 'development') {
        console.warn(
          'Log server not available:',
          error instanceof Error ? error.message : 'Unknown error'
        );
      }
    }
  }

  static async writeLogsToFile() {
    if (this.isWriting || this.logs.length === 0) return;

    this.isWriting = true;
    try {
      // Write all accumulated logs to file
      for (const log of this.logs) {
        await this.writeLogToFile(log);
      }

      // Clear logs after writing
      this.logs = [];
    } catch (error) {
      console.error('Failed to write performance logs to file:', error);
    } finally {
      this.isWriting = false;
    }
  }

  static async writeLogToFileImmediate(message: string) {
    // Write log immediately to file (for real-time logging)
    await this.writeLogToFile(message);
  }

  static getLogs() {
    return [...this.logs];
  }

  static clearLogs() {
    this.logs = [];
  }
}

// Enhanced PerformanceTracker with file logging
class EnhancedPerformanceTracker {
  private static markers: Map<string, number> = new Map();
  private static enabled = true;
  private static logToFile = false;

  static setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  static setLogToFile(logToFile: boolean) {
    this.logToFile = logToFile;
  }

  static startMeasure(name: string): void {
    if (!this.enabled) return;

    this.markers.set(name, performance.now());
    const message = `🚀 Performance: Started measuring "${name}"`;

    if (this.logToFile) {
      PerformanceLogger.addLog(message);
      // Write to file immediately for real-time logging
      PerformanceLogger.writeLogToFileImmediate(message);
    } else if (process.env.NODE_ENV === 'development') {
      console.log(message);
    }
  }

  static endMeasure(name: string): number {
    if (!this.enabled) return 0;

    const startTime = this.markers.get(name);
    if (!startTime) {
      const message = `Performance: No start marker found for "${name}"`;
      if (this.logToFile) {
        PerformanceLogger.addLog(message);
        PerformanceLogger.writeLogToFileImmediate(message);
      } else {
        console.warn(message);
      }
      return 0;
    }

    const duration = performance.now() - startTime;
    this.markers.delete(name);

    const message = `⏱️ Performance: "${name}" took ${duration.toFixed(2)}ms`;
    if (this.logToFile) {
      PerformanceLogger.addLog(message);
      // Write to file immediately for real-time logging
      PerformanceLogger.writeLogToFileImmediate(message);
    } else if (process.env.NODE_ENV === 'development') {
      console.log(message);
    }

    return duration;
  }

  static async measureAsync<T>(name: string, fn: () => Promise<T>): Promise<T> {
    if (!this.enabled) return fn();

    this.startMeasure(name);
    try {
      return await fn();
    } finally {
      this.endMeasure(name);
    }
  }

  static measureSync<T>(name: string, fn: () => T): T {
    if (!this.enabled) return fn();

    this.startMeasure(name);
    try {
      return fn();
    } finally {
      this.endMeasure(name);
    }
  }

  static logMemoryUsage(): void {
    if (!this.enabled) return;

    if ('memory' in performance) {
      const memory = (
        performance as unknown as {
          memory: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number };
        }
      ).memory;
      const message = `📊 Memory Usage: Used: ${(memory.usedJSHeapSize / 1024 / 1024).toFixed(2)} MB, Total: ${(memory.totalJSHeapSize / 1024 / 1024).toFixed(2)} MB, Limit: ${(memory.jsHeapSizeLimit / 1024 / 1024).toFixed(2)} MB`;

      if (this.logToFile) {
        PerformanceLogger.addLog(message);
        // Write to file immediately for real-time logging
        PerformanceLogger.writeLogToFileImmediate(message);
      } else if (process.env.NODE_ENV === 'development') {
        console.log(message);
      }
    }
  }

  static async downloadLogs() {
    if (this.logToFile) {
      await PerformanceLogger.writeLogsToFile();
    }
  }
}

export const PerformanceTrackerWrapper: React.FC<PerformanceTrackerProps> = ({
  children,
  enableTracking = true,
  enableMemoryLogging = true,
  memoryLogInterval = 30000, // 30 seconds default
  logToFile = false,
}) => {
  const memoryIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Configure the enhanced performance tracker
    EnhancedPerformanceTracker.setEnabled(enableTracking);
    EnhancedPerformanceTracker.setLogToFile(logToFile);

    // Set up memory logging if enabled
    if (enableTracking && enableMemoryLogging && process.env.NODE_ENV === 'development') {
      memoryIntervalRef.current = setInterval(() => {
        EnhancedPerformanceTracker.logMemoryUsage();
      }, memoryLogInterval);
    }

    // Cleanup function
    return () => {
      if (memoryIntervalRef.current) {
        clearInterval(memoryIntervalRef.current);
        memoryIntervalRef.current = null;
      }
    };
  }, [enableTracking, enableMemoryLogging, memoryLogInterval, logToFile]);

  // Add global method to download logs
  useEffect(() => {
    if (logToFile) {
      (window as unknown as { downloadPerformanceLogs?: () => void }).downloadPerformanceLogs =
        () => {
          EnhancedPerformanceTracker.downloadLogs();
        };
    }
  }, [logToFile]);

  return <>{children}</>;
};

// Export the enhanced tracker for use in other components
export { EnhancedPerformanceTracker };
