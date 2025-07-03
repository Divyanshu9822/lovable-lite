/**
 * Performance tracking utilities for measuring execution time and memory usage.
 * Provides methods for timing operations and monitoring application performance.
 */
export class PerformanceTracker {
  private static markers: Map<string, number> = new Map();

  /**
   * Starts measuring performance for a named operation.
   * @param name - The name of the operation to measure
   */
  static startMeasure(name: string): void {
    this.markers.set(name, performance.now());
    if (process.env.NODE_ENV === 'development') {
      console.log(`🚀 Performance: Started measuring "${name}"`);
    }
  }

  /**
   * Ends measuring performance for a named operation and returns the duration.
   * @param name - The name of the operation to stop measuring
   * @returns The duration in milliseconds
   */
  static endMeasure(name: string): number {
    const startTime = this.markers.get(name);
    if (!startTime) {
      console.warn(`Performance: No start marker found for "${name}"`);
      return 0;
    }

    const duration = performance.now() - startTime;
    this.markers.delete(name);

    if (process.env.NODE_ENV === 'development') {
      console.log(`⏱️ Performance: "${name}" took ${duration.toFixed(2)}ms`);
    }

    return duration;
  }

  /**
   * Measures the execution time of an async function.
   * @param name - The name for the measurement
   * @param fn - The async function to measure
   * @returns Promise resolving to the function's result
   */
  static measureAsync<T>(name: string, fn: () => Promise<T>): Promise<T> {
    this.startMeasure(name);
    return fn().finally(() => {
      this.endMeasure(name);
    });
  }

  /**
   * Measures the execution time of a synchronous function.
   * @param name - The name for the measurement
   * @param fn - The synchronous function to measure
   * @returns The function's result
   */
  static measureSync<T>(name: string, fn: () => T): T {
    this.startMeasure(name);
    try {
      return fn();
    } finally {
      this.endMeasure(name);
    }
  }

  /**
   * Logs current memory usage information to the console.
   * Only works in development mode and when memory API is available.
   */
  static logMemoryUsage(): void {
    if (process.env.NODE_ENV === 'development' && 'memory' in performance) {
      const memory = (
        performance as unknown as {
          memory: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number };
        }
      ).memory;
      console.log('📊 Memory Usage:', {
        used: `${(memory.usedJSHeapSize / 1024 / 1024).toFixed(2)} MB`,
        total: `${(memory.totalJSHeapSize / 1024 / 1024).toFixed(2)} MB`,
        limit: `${(memory.jsHeapSizeLimit / 1024 / 1024).toFixed(2)} MB`,
      });
    }
  }
}

/**
 * Creates a debounced version of a function that delays execution until after wait milliseconds.
 * Useful for performance optimization by limiting function calls.
 * @param func - The function to debounce
 * @param wait - The number of milliseconds to delay
 * @returns The debounced function
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Creates a throttled version of a function that only executes at most once per limit milliseconds.
 * Useful for performance optimization by limiting function execution frequency.
 * @param func - The function to throttle
 * @param limit - The number of milliseconds to limit execution
 * @returns The throttled function
 */
export function throttle<T extends (...args: unknown[]) => unknown>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

/**
 * Creates an Intersection Observer for lazy loading and viewport detection.
 * Provides default options optimized for performance.
 * @param callback - The callback function to execute when intersection changes
 * @param options - Optional configuration for the observer
 * @returns The configured IntersectionObserver instance
 */
export function createIntersectionObserver(
  callback: (entries: IntersectionObserverEntry[]) => void,
  options?: IntersectionObserverInit
): IntersectionObserver {
  return new IntersectionObserver(callback, {
    rootMargin: '50px',
    threshold: 0.1,
    ...options,
  });
}
